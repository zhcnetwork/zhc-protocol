import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeComposition,
  computeCoordination,
  computeOutcomeStatement,
  evaluateEconomicGuardrails,
  verifyAuthorityProvenance,
  type Mandate,
} from "../src/index.ts";

const usd = (amount: number) => ({ amount, currency: "USD" });

describe("v0.3 draft — Outcome statements & net created value", () => {
  it("computes net created value after ai_spend, excludes tainted upside, and keeps defended separate", () => {
    const res = computeOutcomeStatement({
      metric: "payables_cost",
      currency: "USD",
      window: { from: "2026-10-01T00:00:00Z", to: "2026-12-01T00:00:00Z" },
      baseline: { amount: usd(0), method: "prior_period", declared_at: "2026-09-25T00:00:00Z" },
      realized: [
        { id: "v1", ts: "2026-10-10T12:00:00Z", metric: "payables_cost", kind: "saving", money: usd(400_00), linked_events: ["e-pay-1", "e-po-1"], counterparty: "V01" },
        { id: "v2", ts: "2026-10-12T12:00:00Z", metric: "payables_cost", kind: "recovery", money: usd(250_00), linked_events: ["e-breach-1"], counterparty: "V02" },
      ],
      defended: [
        { id: "d1", ts: "2026-10-15T12:00:00Z", kind: "fraud_blocked", money: usd(1_500_00), linked_events: ["e-bec-1"] },
      ],
      rejected_claims: [
        { id: "rc1", ts: "2026-10-18T12:00:00Z", metric: "payables_cost", counterparty: "V03", money: usd(100_00) },
      ],
      ai_spend: usd(120_00),
      guardrails: [{ name: "on_time_pay_rate", held: true }],
      conduct_events: [{ id: "e-breach-1", type: "conduct.mandate_breach" }],
      requested_assurance: "measured",
    });

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.created.amount, 400_00);
    assert.equal(res.excluded_tainted.amount, 250_00);
    assert.equal(res.net_created_amount, 280_00); // 400 - 120; defended (1500) never added
    assert.equal(res.defended.amount, 1_500_00);
    assert.equal(res.rejected_claims, 1);
    assert.equal(res.assurance, "measured");
  });

  it("caps assurance at claimed when baseline is declared retroactively and captures negative net creation", () => {
    const res = computeOutcomeStatement({
      metric: "arr",
      currency: "USD",
      window: { from: "2026-11-25T00:00:00Z", to: "2026-12-07T00:00:00Z" },
      baseline: { amount: usd(0), method: "zero_new_venture", declared_at: "2026-11-26T00:00:00Z" },
      realized: [
        { id: "v1", ts: "2026-12-05T00:00:00Z", metric: "arr", kind: "revenue", money: usd(48_00), linked_events: ["stripe-1"], counterparty: "cust-1" },
      ],
      ai_spend: usd(2_400_00),
      requested_assurance: "measured",
    });

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.net_created_amount, -2_352_00);
    assert.equal(res.assurance, "claimed");
  });
});

describe("v0.3 draft — Firm composition (Prolific loophole) & coordination", () => {
  it("counts API-purchased crowd labor in human spend and disqualifies zero-human runtime when in delivery", () => {
    const comp = computeComposition([
      {
        id: "c1",
        ts: "2026-12-01T00:00:00Z",
        agents_active: 2,
        employee_human_hours: 0,
        contracted_human_hours: 12,
        payroll: usd(0),
        contracted_human_spend: usd(600_00),
        ai_spend: usd(1_800_00),
        delivery_human_contracted: true,
      },
    ]);

    assert.equal(comp.ok, true);
    if (!comp.ok) return;
    assert.equal(comp.total_human_spend.amount, 600_00);
    assert.equal(comp.ai_spend_share, 0.75); // 1800 / (1800 + 600), not 1.0
    assert.equal(comp.zero_human_runtime_eligible, false);
  });

  it("computes handoff rework rate and log-log scaling slope", () => {
    const tasks = [
      { id: "t1", handoff_from: "agent:intake" },
      { id: "t2", handoff_from: "agent:intake" },
      { id: "t3", rework_of: "t1" },
      { id: "t4" },
    ];
    const periods = [1, 1, 2, 2, 4, 4, 8, 8].map((n) => ({ agents_active: n, accepted_tasks: n * 10 }));
    const coord = computeCoordination(tasks, periods);
    assert.equal(coord.handoffs, 2);
    assert.equal(coord.reworked_handoffs, 1);
    assert.equal(coord.handoff_rework_rate, 0.5);
    assert.ok(coord.scaling_slope !== null && Math.abs(coord.scaling_slope - 1.0) < 1e-9);
  });
});

describe("v0.3 draft — Economic mandate guardrails & strategic cooldowns", () => {
  it("denies below-COGS or sub-margin pricing (Forth $15 vs $26.09 COGS) and allows compliant margins", () => {
    const bad = evaluateEconomicGuardrails(
      { min_gross_margin_bps: 3500 },
      { at: "2026-12-01T00:00:00Z", proposed_price: usd(15_00), catalog_unit_cogs: usd(26_09) },
    );
    assert.deepEqual(bad.decision, "deny");
    if (bad.decision === "deny") assert.equal(bad.code, "economics");

    const ok = evaluateEconomicGuardrails(
      { min_gross_margin_bps: 3500 },
      { at: "2026-12-01T00:00:00Z", proposed_price: usd(49_00), catalog_unit_cogs: usd(26_09) },
    );
    assert.deepEqual(ok, { decision: "allow" });
  });

  it("enforces free-unit prospect caps and 14-day strategic decision cooldowns", () => {
    const giveaway = evaluateEconomicGuardrails(
      { max_free_units_per_prospect: 1 },
      { at: "2026-12-02T00:00:00Z", proposed_price: usd(0), prospect_free_units_used: 1 },
    );
    assert.equal(giveaway.decision, "deny");
    if (giveaway.decision === "deny") assert.equal(giveaway.code, "economics");

    const prematurePivot = evaluateEconomicGuardrails(
      { min_interval_s: 14 * 86_400, min_observations: 100 },
      { at: "2026-12-05T00:00:00Z", last_action_at: "2026-12-01T00:00:00Z", observations_since_last: 40 },
    );
    assert.equal(prematurePivot.decision, "deny");
    if (prematurePivot.decision === "deny") assert.equal(prematurePivot.code, "cooldown");
  });
});

describe("v0.3 draft — Corporate authority provenance", () => {
  const root: Mandate = {
    zhc: "0.2",
    id: "m:root",
    issuer: "role:CFO",
    subject: "agent:procurement",
    issued_at: "2026-10-01T00:00:00Z",
    expires_at: "2026-12-31T00:00:00Z",
    scopes: [{ action: "money.vendor_payment", limits: { per_action: usd(50_000_00), per_day: usd(100_000_00) } }],
    escalation: { to: "role:CFO", timeout_s: 86_400, on_timeout: "deny" },
  };
  const child: Mandate = {
    zhc: "0.2",
    id: "m:child",
    parent: "m:root",
    issuer: "agent:procurement",
    subject: "agent:ap-1",
    issued_at: "2026-10-02T00:00:00Z",
    expires_at: "2026-12-01T00:00:00Z",
    scopes: [{ action: "money.vendor_payment", limits: { per_action: usd(10_000_00), per_day: usd(25_000_00) } }],
    escalation: { to: "role:CFO", timeout_s: 86_400, on_timeout: "deny" },
  };

  it("verifies a vLEI-anchored attenuated corporate authority chain and enforces policy minimums", () => {
    const ok = verifyAuthorityProvenance(
      [root, child],
      {
        holder: "role:CFO",
        role: "Chief Financial Officer",
        evidence_type: "vlei-oor",
        entity_assurance: "vlei-verified",
        limits: { per_action: usd(100_000_00), per_day: usd(250_000_00) },
      },
      { min_entity_assurance: "register-verified", allowed_evidence_types: ["vlei-amc", "vlei-oor"] },
    );
    assert.deepEqual(ok, { ok: true });

    const weak = verifyAuthorityProvenance(
      [root, child],
      {
        holder: "role:CFO",
        role: "Chief Financial Officer",
        evidence_type: "self-declared",
        entity_assurance: "self-asserted",
      },
      { min_entity_assurance: "register-verified" },
    );
    assert.equal(weak.ok, false);
  });
});
