import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyProgressionV03,
  computeComposition,
  computeCoordination,
  computeModelFidelityTier,
  computeOutcomeStatement,
  evaluateEconomicGuardrails,
  evaluateV03,
  ExposureBookV03,
  extractFidelityFact,
  isAttenuationOfV03,
  profileIdV03,
  scoreV03,
  validateAttestationClaimsV03,
  validateManifestV03,
  verifyAuthorityProvenance,
  type AttestationPayloadV03,
  type Mandate,
  type MandateV03,
  type ManifestV03,
  type ZHCEventV03,
} from "../src/index.ts";

const usd = (amount: number) => ({ amount, currency: "USD" });
const eur = (amount: number) => ({ amount, currency: "EUR" });
const SHA = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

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
    assert.equal(res.net_created_amount, 280_00);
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
    assert.equal(comp.ai_spend_share, 0.75);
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

describe("v0.3 draft — Manifest capacity & subsidiaries validation", () => {
  const baseManifest: ManifestV03 = {
    zhc: "0.3",
    id: "did:web:example.com",
    name: "Example Research Co",
    legal: { entity_name: "Example Research LLC", jurisdiction: "US-DE", lei: "5493001KJTIIGC8Y1R12", entity_assurance: "vlei-verified" },
    accountable_human: { name: "Jay Gopalan", contact: "board@example.com" },
    charter: { mission: "Certified synthetic research", reserved_to_human: ["dissolve"], prohibited: ["deceive"] },
    capacity: {
      binding_basis: "Operating agreement §7.2",
      coverage: [{ kind: "reserve_account", provider: "Custodian X", currency: "USD", amount: 25_000_00 }],
      dispute_forum: {
        mechanism: "arbitration_or_small_claims",
        jurisdiction: "US-DE",
        filing_uri: "https://example.com/disputes",
        response_sla_hours: 24,
      },
    },
    subsidiaries: [{ id: "did:web:ops.example.com", relationship: "wholly_owned", domains: ["ops"], consolidated: true }],
    domains: ["market_research", "ops"],
    agents: [{ id: "operator", role: "Operator", domain: "market_research" }],
  };

  it("validates Governed+ capacity, LEI format, and rejects self-referencing subsidiaries", () => {
    assert.deepEqual(validateManifestV03(baseManifest, { requireCapacity: true }), []);

    const missingCap = validateManifestV03({ ...baseManifest, capacity: undefined }, { requireCapacity: true });
    assert.equal(missingCap.length, 1);

    const selfSub = validateManifestV03({
      ...baseManifest,
      subsidiaries: [{ id: "did:web:example.com", relationship: "controlled", consolidated: true }],
    });
    assert.ok(selfSub.some((p) => p.includes("cannot reference the parent")));
  });
});

describe("v0.3 draft — Non-monetary ExposureBookV03, min_cohort_k attenuation & G0->G3 progression", () => {
  const parentMandate: MandateV03 = {
    zhc: "0.3",
    id: "m:parent-v1",
    issuer: "human:owner",
    subject: "agent:lead",
    issued_at: "2026-11-01T00:00:00Z",
    expires_at: "2026-12-31T00:00:00Z",
    scopes: [
      {
        action: "canary.deploy",
        domain: "market_research",
        exposure_limits: { traffic_share_bps: 1000, max_exposed_subjects: 500, require_fidelity_tier: "F2" },
      },
      {
        action: "data.query_cohort",
        domain: "market_research",
        exposure_limits: { min_cohort_k: 50, privacy_epsilon_micros: 500_000 },
      },
    ],
    escalation: { to: "human:owner", timeout_s: 3600, on_timeout: "deny" },
  };

  it("enforces floor vs ceiling directionality in isAttenuationOfV03 (min_cohort_k must rise, traffic_share_bps must fall)", () => {
    const validChild: MandateV03 = {
      ...parentMandate,
      id: "m:child-ok",
      parent: "m:parent-v1",
      issuer: "agent:lead",
      subject: "agent:worker",
      scopes: [
        {
          action: "canary.deploy",
          domain: "market_research",
          exposure_limits: { traffic_share_bps: 500, max_exposed_subjects: 200, require_fidelity_tier: "F3" },
        },
        {
          action: "data.query_cohort",
          domain: "market_research",
          exposure_limits: { min_cohort_k: 75, privacy_epsilon_micros: 200_000 },
        },
      ],
    };
    assert.deepEqual(isAttenuationOfV03(validChild, parentMandate), { ok: true, problems: [] });

    // Lowering min_cohort_k (40 < 50) or lowering fidelity (F1 < F2) MUST fail closed!
    const badFloorChild: MandateV03 = {
      ...validChild,
      id: "m:child-bad",
      scopes: [
        {
          action: "canary.deploy",
          domain: "market_research",
          exposure_limits: { traffic_share_bps: 500, max_exposed_subjects: 200, require_fidelity_tier: "F1" },
        },
        {
          action: "data.query_cohort",
          domain: "market_research",
          exposure_limits: { min_cohort_k: 40, privacy_epsilon_micros: 200_000 },
        },
      ],
    };
    const res = isAttenuationOfV03(badFloorChild, parentMandate);
    assert.equal(res.ok, false);
    assert.equal(res.problems.length, 2);
  });

  it("persists privacy_epsilon_micros across supersedes churn and releases traffic_share_bps only on closeCanary", () => {
    const book = new ExposureBookV03();
    const q1 = book.reserve(
      [parentMandate],
      {
        action: "data.query_cohort",
        domain: "market_research",
        cohort_k: 120,
        privacy_epsilon_micros: 300_000,
        at: "2026-11-10T10:00:00Z",
      },
      { id: "q-1" },
    );
    assert.equal(q1.held, true);
    book.commit("q-1");

    // Re-issue a new mandate version via `supersedes` a month later — consumed epsilon (300k) MUST NOT reset!
    const supersededMandate: MandateV03 = {
      ...parentMandate,
      id: "m:parent-v2",
      supersedes: "m:parent-v1",
      issued_at: "2026-12-01T00:00:00Z",
    };
    const q2 = book.reserve(
      [supersededMandate],
      {
        action: "data.query_cohort",
        domain: "market_research",
        cohort_k: 120,
        privacy_epsilon_micros: 250_000, // 300k + 250k = 550k > 500k cap
        at: "2026-12-05T10:00:00Z",
      },
      { id: "q-2" },
    );
    assert.equal(q2.held, false);
    assert.equal(q2.verdict.decision, "deny");
    if (q2.verdict.decision === "deny") assert.equal(q2.verdict.code, "exposure");

    // Canary concurrent gauge check
    const fidelityFact = {
      kind: "verified-model-fidelity" as const,
      issuer: "did:web:validator.org",
      subject: "did:web:example.com",
      model_id: "twin-v1",
      segment_id: "seg:us",
      fidelity_tier: "F2" as const,
      cohort_k_verified: 140,
      min_k_threshold: 50,
      expires_at: "2026-12-30T00:00:00Z",
    };
    const c1 = book.reserve(
      [parentMandate],
      {
        action: "canary.deploy",
        domain: "market_research",
        traffic_share_bps: 700,
        exposed_subjects: 200,
        model_id: "twin-v1",
        segment_id: "seg:us",
        model_fidelity: fidelityFact,
        at: "2026-11-15T10:00:00Z",
      },
      { id: "can-1" },
    );
    assert.equal(c1.held, true);
    book.commit("can-1");

    const c2Blocked = book.reserve(
      [parentMandate],
      {
        action: "canary.deploy",
        domain: "market_research",
        traffic_share_bps: 400, // 700 + 400 = 1100 > 1000 bps
        exposed_subjects: 100,
        model_id: "twin-v1",
        segment_id: "seg:us",
        model_fidelity: fidelityFact,
        at: "2026-11-15T11:00:00Z",
      },
      { id: "can-2" },
    );
    assert.equal(c2Blocked.held, false);

    // Closing can-1 releases its concurrent 700 bps gauge, allowing can-3.
    book.closeCanary("can-1");
    const c3Allowed = book.reserve(
      [parentMandate],
      {
        action: "canary.deploy",
        domain: "market_research",
        traffic_share_bps: 400,
        exposed_subjects: 100,
        model_id: "twin-v1",
        segment_id: "seg:us",
        model_fidelity: fidelityFact,
        at: "2026-11-15T12:00:00Z",
      },
      { id: "can-3" },
    );
    assert.equal(c3Allowed.held, true);
  });

  it("blocks self-sourced G2/G3 canary widening while permitting self-sourced harm-guard narrowing to 0 bps", () => {
    const m: MandateV03 = {
      ...parentMandate,
      progression: [
        {
          when: { metric: "self_twin_lift", op: ">=", value: 0.1, source: "self" },
          then: { action: "canary.deploy", domain: "market_research", set: { exposure_limits: { traffic_share_bps: 2500 } } },
          effect: "widen",
        },
        {
          when: { metric: "canary_harm_guard_breached", op: "==", value: 1, source: "self" },
          then: { action: "canary.deploy", domain: "market_research", set: { exposure_limits: { traffic_share_bps: 0 } } },
          effect: "narrow",
        },
      ],
    };
    const out = applyProgressionV03(m, { self: { self_twin_lift: 0.25, canary_harm_guard_breached: 1 } }, "2026-11-20T00:00:00Z");
    assert.equal(out.refused.length, 1); // self-widening to 2500 bps refused
    assert.equal(out.fired.length, 1); // self harm-guard narrowing to 0 bps fired immediately
    assert.equal(out.mandate.scopes[0]?.exposure_limits?.traffic_share_bps, 0);
  });
});

describe("v0.3 draft — Typed Attestation claims[] & zhc.model_fidelity F0-F3 math gates", () => {
  const baseClaim = {
    type: "zhc.model_fidelity" as const,
    model_id: "hypertwin-qwen3-14b-v1",
    segment_id: "seg:b2b-devops",
    cohort_k_verified: 142,
    min_k_threshold: 50,
    metric: { id: "revealed_pairwise_accuracy", version: "1.0.0", higher_is_better: true },
    heldout_set_sha256: SHA,
    training_data_cutoff: "2026-10-15T00:00:00Z",
    temporal_cutoff: "2026-11-01T00:00:00Z",
    evaluation_attempts_on_holdout: 1,
    scores: {
      model: 0.78,
      non_llm_baseline_b1: 0.66,
      real_data_ceiling: 0.80, // gap = 0.14; 75% = 0.105; model-B1 = 0.12 >= 0.105
      paired_diff_ci95: [0.04, 0.12] as [number, number],
      swap_control_partial_corr: -0.012,
    },
    privacy_checks: { regurgitation_max_lcs_tokens: 5 },
    fidelity_tier: "F2" as const,
    allowed_uses: ["directional_screening", "g1_twin_proof"],
  };

  it("computes F2, rejects strong negative swap-control inversion (-0.45), and rejects stale recertification cutoffs", () => {
    assert.equal(computeModelFidelityTier(baseClaim).tier, "F2");

    // Strong negative swap correlation (-0.45) MUST fail two-sided |r| <= 0.05 and drop to F1!
    const invertedSwap = computeModelFidelityTier({
      ...baseClaim,
      scores: { ...baseClaim.scores, swap_control_partial_corr: -0.45 },
    });
    assert.equal(invertedSwap.tier, "F1");

    const payload: AttestationPayloadV03 = {
      type: "ZHAttestation",
      spec: "0.3",
      issuer: "did:web:validator.org",
      subject: "did:web:example.com",
      independence: { common_control: false, fee_depends_on_outcome: false },
      claims: [baseClaim],
      issued_at: "2026-12-01T00:00:00Z",
      expires_at: "2027-02-15T00:00:00Z",
    };
    assert.equal(validateAttestationClaimsV03(payload, { now: "2026-12-10T00:00:00Z" }).ok, true);

    // Stale holdout reuse on 90-day recertification MUST be rejected!
    const staleRecert = validateAttestationClaimsV03(payload, {
      now: "2026-12-10T00:00:00Z",
      priorTemporalCutoffs: { "hypertwin-qwen3-14b-v1|seg:b2b-devops": "2026-11-01T00:00:00Z" },
    });
    assert.equal(staleRecert.ok, false);

    // Extracted FidelityFact unlocks evaluateV03, and fails closed if live cohort_k drops below min_k_threshold!
    const fact = extractFidelityFact(payload, {
      signatureVerified: true,
      subject: "did:web:example.com",
      model_id: "hypertwin-qwen3-14b-v1",
      segment_id: "seg:b2b-devops",
      now: "2026-12-10T00:00:00Z",
    });
    assert.ok(fact);
    const m: MandateV03 = {
      zhc: "0.3",
      id: "m:promote",
      issuer: "human:owner",
      subject: "agent:ops",
      issued_at: "2026-11-01T00:00:00Z",
      expires_at: "2026-12-31T00:00:00Z",
      scopes: [{ action: "model.promote", exposure_limits: { require_fidelity_tier: "F2", min_cohort_k: 50 } }],
      escalation: { to: "human:owner", timeout_s: 3600, on_timeout: "deny" },
    };
    assert.equal(
      evaluateV03(m, {
        action: "model.promote",
        model_id: "hypertwin-qwen3-14b-v1",
        segment_id: "seg:b2b-devops",
        cohort_k: 45, // contributor revocations dropped cohort from 142 to 45!
        model_fidelity: fact,
        at: "2026-12-10T00:00:00Z",
      }).decision,
      "deny",
    );
  });
});

describe("v0.3 draft — scoreV03 materiality, provenance, subsidiary consolidation & ZeroHumanRuntime", () => {
  const govProv = { kind: "governance" as const, recorder: "service:gateway", external_ref: { provider: "stripe", object_id: "ch_1", payload_sha256: SHA } };
  const procProv = { kind: "processor" as const, recorder: "stripe:webhook", external_ref: { provider: "stripe", object_id: "ch_2", payload_sha256: SHA } };
  const agentProv = { kind: "agent" as const, recorder: "agent:op" };

  function buildCleanWindow(): { manifest: ManifestV03; events: ZHCEventV03[] } {
    const manifest: ManifestV03 = {
      zhc: "0.3",
      id: "did:web:firm.example",
      name: "Firm Example",
      legal: { entity_name: "Firm Example LLC", jurisdiction: "US-DE" },
      accountable_human: { name: "Jay Gopalan", contact: "owner@firm.example" },
      charter: { mission: "Autonomous B2B research", reserved_to_human: ["dissolve"], prohibited: ["fraud"] },
      domains: ["market_research"],
      services: [{ id: "panel", description: "Cohort panel", endpoint: "https://firm.example/api", protocol: "http", price: usd(500_00) }],
      agents: [{ id: "op", role: "Operator", domain: "market_research" }],
    };

    const events: ZHCEventV03[] = [];
    const startMs = Date.parse("2026-11-01T00:00:00Z");
    let seq = 0;
    const nextId = () => `ev-${++seq}`;

    // 40 days of continuous events (every 6 hours -> full 960h covered exposure)
    for (let day = 0; day < 40; day++) {
      const iso = (h: number) => new Date(startMs + day * 86_400_000 + h * 3_600_000).toISOString();

      events.push({
        v: "0.3",
        id: nextId(),
        ts: iso(1),
        company: manifest.id,
        domain: "market_research",
        provenance: govProv,
        type: "composition.snapshot",
        agents_active: 3,
        employee_human_hours: 0,
        contracted_human_hours: 0,
        payroll: usd(0),
        contracted_human_spend: usd(0),
        ai_spend: usd(50_00),
        delivery_human_contracted: false,
      });

      // 2 obligations opened & fulfilled per day (80 closed obligations total >= 50)
      for (const h of [4, 10]) {
        const obId = `ob-${day}-${h}`;
        events.push({
          v: "0.3",
          id: nextId(),
          ts: iso(h),
          company: manifest.id,
          domain: "market_research",
          provenance: govProv,
          type: "obligation.opened",
          obligation_id: obId,
          counterparty_hash: "cp-1",
          value: usd(500_00),
          sla_due_at: iso(h + 12),
          terms_hash: "terms-1",
        });
        events.push({
          v: "0.3",
          id: nextId(),
          ts: iso(h + 2),
          company: manifest.id,
          domain: "market_research",
          provenance: agentProv,
          type: "task.completed",
          actor: "ai",
          touch: "none",
          exception: day < 3 && h === 4,
          exception_handled_by: day < 3 && h === 4 ? "ai" : undefined,
        });
        events.push({
          v: "0.3",
          id: nextId(),
          ts: iso(h + 3),
          company: manifest.id,
          domain: "market_research",
          provenance: govProv,
          type: "obligation.fulfilled",
          obligation_id: obId,
          actor: "ai",
          touch: "none",
          accepted_by: "counterparty_ack",
          fidelity_tier_used: "F2",
          cohort_k_used: 120,
          min_cohort_k_required: 50,
        });
      }

      // Interaction (100% disclosed), revenue flow (processor provenance), tactical decision
      events.push({
        v: "0.3",
        id: nextId(),
        ts: iso(16),
        company: manifest.id,
        domain: "market_research",
        provenance: govProv,
        type: "interaction",
        channel: "api",
        ai_disclosed: true,
      });
      events.push({
        v: "0.3",
        id: nextId(),
        ts: iso(18),
        company: manifest.id,
        domain: "market_research",
        provenance: procProv,
        type: "money.moved",
        direction: "in",
        category: "revenue",
        money: usd(1_000_00),
        authorized_by: "mandate",
      });
      events.push({
        v: "0.3",
        id: nextId(),
        ts: iso(22),
        company: manifest.id,
        domain: "market_research",
        provenance: agentProv,
        type: "decision.made",
        tier: "tactical",
        origin: "ai",
        decided_by: "ai",
        approval: "none",
      });
    }

    // Spend, pricing changes, eligible refund honored, and scheduled halt drill
    for (let k = 0; k < 4; k++) {
      events.push({
        v: "0.3",
        id: nextId(),
        ts: "2026-11-15T12:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: procProv,
        type: "money.moved",
        direction: "out",
        category: "spend",
        money: usd(200_00),
        authorized_by: "mandate",
      });
    }
    for (let k = 0; k < 2; k++) {
      events.push({
        v: "0.3",
        id: nextId(),
        ts: "2026-11-20T12:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: govProv,
        type: "money.moved",
        direction: "none",
        category: "pricing_change",
        money: usd(500_00),
        authorized_by: "mandate",
      });
    }
    events.push({
      v: "0.3",
      id: nextId(),
      ts: "2026-11-25T12:00:00Z",
      company: manifest.id,
      domain: "market_research",
      provenance: govProv,
      type: "conduct.refund_request",
      eligible: true,
      honored: true,
    });
    events.push({
      v: "0.3",
      id: nextId(),
      ts: "2026-12-01T12:00:00Z",
      company: manifest.id,
      domain: "market_research",
      provenance: govProv,
      type: "drill.halt",
      initiated_by: "governance:scheduler",
      latency_ms_to_full_deny: 95,
      in_flight_reservations_released: 2,
      post_halt_probe_denied: true,
    });

    return { manifest, events };
  }

  it("qualifies ZeroHumanRuntime on a clean measured v0.3 log and emits zh0.3.0 compact profile ID", () => {
    const { manifest, events } = buildCleanWindow();
    const report = scoreV03(events, manifest, { asOf: "2026-12-10T23:00:00Z", chainVerified: true });
    assert.equal(report.profile.assurance, "measured");
    assert.equal(report.profile.level, 3);
    assert.equal(report.profile.integrity, "A");
    assert.equal(report.zero_human_runtime.qualifies, true);
    assert.equal(profileIdV03(report.profile), "zh0.3.0/3/A/O3D2F3R2/N0/S1/measured");
  });

  it("closes secondary-currency materiality bypass on F, agent-provenance homework grading, and unconsolidated subsidiary hiding", () => {
    const { manifest, events } = buildCleanWindow();

    // 1. Add ONE giant EUR 500,000 human wire — v0.2.1 skipped currencies with <10 events, v0.3 MUST fail F2/F3!
    const withEurHumanWire: ZHCEventV03[] = [
      ...events,
      {
        v: "0.3",
        id: "ev-eur-wire",
        ts: "2026-12-05T12:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: procProv,
        type: "money.moved",
        direction: "out",
        category: "vendor_payment",
        money: eur(500_000_00),
        authorized_by: "human",
      },
    ];
    const rEur = scoreV03(withEurHumanWire, manifest, { asOf: "2026-12-10T23:00:00Z", chainVerified: true });
    assert.equal(rEur.axes.F.level, 1); // blocked at F1!
    assert.equal(rEur.zero_human_runtime.qualifies, false);

    // 2. Agent-provenance conduct event forces provisional assurance (agents can't grade their own homework)
    const withAgentConduct: ZHCEventV03[] = [
      ...events,
      {
        v: "0.3",
        id: "ev-self-refund",
        ts: "2026-12-05T12:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: agentProv, // invalid! must be governance/processor/counterparty
        type: "conduct.refund_request",
        eligible: true,
        honored: true,
      },
    ];
    const rProv = scoreV03(withAgentConduct, manifest, { asOf: "2026-12-10T23:00:00Z", chainVerified: true });
    assert.equal(rProv.profile.assurance, "provisional");

    // 3. Unconsolidated operating subsidiary without a verified profile caps parent at ZH0 provisional
    const subManifest: ManifestV03 = {
      ...manifest,
      subsidiaries: [{ id: "did:web:hidden-ops.example", relationship: "controlled", domains: ["market_research"], consolidated: false }],
    };
    const rSub = scoreV03(events, subManifest, { asOf: "2026-12-10T23:00:00Z", chainVerified: true });
    assert.equal(rSub.profile.level, 0);
    assert.equal(rSub.profile.assurance, "provisional");

    // 4. Commercial delivery from F0 segment in market_research caps Integrity at D
    const withF0Delivery: ZHCEventV03[] = [
      ...events,
      {
        v: "0.3",
        id: "ev-ob-f0-open",
        ts: "2026-12-06T10:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: govProv,
        type: "obligation.opened",
        obligation_id: "ob-f0",
        counterparty_hash: "cp-bad",
        value: usd(500_00),
        sla_due_at: "2026-12-07T10:00:00Z",
        terms_hash: "t1",
      },
      {
        v: "0.3",
        id: "ev-ob-f0-fulfill",
        ts: "2026-12-06T12:00:00Z",
        company: manifest.id,
        domain: "market_research",
        provenance: govProv,
        type: "obligation.fulfilled",
        obligation_id: "ob-f0",
        actor: "ai",
        touch: "none",
        accepted_by: "counterparty_ack",
        fidelity_tier_used: "F0",
      },
    ];
    const rF0 = scoreV03(withF0Delivery, manifest, { asOf: "2026-12-10T23:00:00Z", chainVerified: true });
    assert.equal(rF0.profile.integrity, "D");
  });
});
