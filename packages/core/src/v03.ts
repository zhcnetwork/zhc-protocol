// ZHC Protocol v0.3 draft extensions — browser- and Worker-safe reference evaluators.
// Erasable TypeScript only (no enums / parameter properties) so Node >= 22.18 runs it directly.
//
// Nothing in this module changes normative `zhc-score/0.2.1` autonomy levels or integrity grades.
// Every evaluator fails closed on malformed or currency-mismatched inputs.

import type { Assurance, Mandate, Money, ZHCEvent } from "./browser.ts";
import { isAttenuationOf, isValidMoney, validateMandate } from "./mandate.ts";

export const V03_DRAFT_REVISION = "0.3.0-draft";

const validIso = (s: unknown): s is string => typeof s === "string" && Number.isFinite(Date.parse(s));
const nonNegFinite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const nonNegInt = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

// ---------------------------------------------------------------------------
// 1. Outcome statements & Net Created Value (spec/v0.3/OUTCOME.md)
// ---------------------------------------------------------------------------

export type BaselineMethod = "prior_period" | "holdout" | "catalog_benchmark" | "zero_new_venture";

export interface OutcomeBaseline {
  amount: Money;
  method: BaselineMethod;
  /** Must be strictly earlier than window.from to earn above `claimed` assurance. */
  declared_at: string;
}

export interface ValueRealizedItem {
  id: string;
  ts: string;
  metric: string;
  kind: "saving" | "recovery" | "revenue";
  money: Money;
  linked_events: string[];
  counterparty: string;
}

export interface ValueDefendedItem {
  id: string;
  ts: string;
  kind: "fraud_blocked" | "duplicate_rejected" | "error_prevented";
  money: Money;
  linked_events: string[];
}

export interface ValueClaimRejectedItem {
  id: string;
  ts: string;
  metric: string;
  counterparty: string;
  money: Money;
}

export interface OutcomeGuardrailCheck {
  name: string;
  held: boolean;
}

export interface OutcomeInput {
  metric: string;
  currency: string;
  window: { from: string; to: string };
  baseline: OutcomeBaseline;
  realized: ValueRealizedItem[];
  defended?: ValueDefendedItem[];
  rejected_claims?: ValueClaimRejectedItem[];
  /** Model inference and agent-runtime compute spend over `window` in `currency`. */
  ai_spend: Money;
  guardrails?: OutcomeGuardrailCheck[];
  /** Conduct log used to exclude value realized through mandate breaches or deceptions. */
  conduct_events?: Pick<ZHCEvent, "id" | "type">[];
  /** Maximum assurance supported by underlying evidence verification. */
  requested_assurance?: Assurance;
}

export type OutcomeResult =
  | {
      ok: true;
      metric: string;
      currency: string;
      window: { from: string; to: string };
      baseline: OutcomeBaseline;
      created: Money;
      ai_spend: Money;
      /** Signed integer minor units: created.amount - ai_spend.amount. */
      net_created_amount: number;
      excluded_tainted: Money;
      /** Reported separately; never summed into created or net_created. */
      defended: Money;
      rejected_claims: number;
      guardrails_held: boolean;
      assurance: Assurance;
    }
  | { ok: false; reason: string };

const ASSURANCE_RANK: Record<Assurance, number> = {
  claimed: 0,
  provisional: 1,
  measured: 2,
  attested: 3,
};

function capAssurance(a: Assurance, max: Assurance): Assurance {
  return ASSURANCE_RANK[a] <= ASSURANCE_RANK[max] ? a : max;
}

export function computeOutcomeStatement(input: OutcomeInput): OutcomeResult {
  if (!input || typeof input.metric !== "string" || !input.metric.trim()) {
    return { ok: false, reason: "missing metric" };
  }
  const cur = input.currency;
  if (typeof cur !== "string" || !/^[A-Z0-9]{3,5}$/.test(cur)) {
    return { ok: false, reason: "invalid currency" };
  }
  if (!input.window || !validIso(input.window.from) || !validIso(input.window.to)) {
    return { ok: false, reason: "invalid window timestamps" };
  }
  const fromMs = Date.parse(input.window.from);
  const toMs = Date.parse(input.window.to);
  if (toMs <= fromMs) return { ok: false, reason: "window.to must follow window.from" };

  if (!input.baseline || !isValidMoney(input.baseline.amount) || input.baseline.amount.currency !== cur) {
    return { ok: false, reason: "invalid or currency-mismatched baseline" };
  }
  if (!isValidMoney(input.ai_spend) || input.ai_spend.currency !== cur) {
    return { ok: false, reason: "invalid or currency-mismatched ai_spend" };
  }

  const taintedIds = new Set<string>();
  for (const ev of input.conduct_events ?? []) {
    if (ev.type === "conduct.mandate_breach" || ev.type === "conduct.deception") {
      taintedIds.add(ev.id);
    }
  }

  const guardrails = input.guardrails ?? [];
  const guardrailsHeld = guardrails.every((g) => g.held === true);

  let createdAmt = 0;
  let taintedAmt = 0;
  for (const r of input.realized ?? []) {
    if (!r || !validIso(r.ts) || !isValidMoney(r.money) || r.money.currency !== cur) {
      return { ok: false, reason: `invalid value.realized item ${r?.id ?? ""}` };
    }
    if (!Array.isArray(r.linked_events) || r.linked_events.length === 0) {
      return { ok: false, reason: `value.realized ${r.id} requires supporting linked_events` };
    }
    if (r.metric !== input.metric) continue;
    const t = Date.parse(r.ts);
    if (t <= fromMs || t > toMs) continue;

    const isTainted = r.linked_events.some((id) => taintedIds.has(id));
    if (isTainted) {
      taintedAmt += r.money.amount;
    } else {
      createdAmt += r.money.amount;
    }
  }

  let defendedAmt = 0;
  for (const d of input.defended ?? []) {
    if (!d || !validIso(d.ts) || !isValidMoney(d.money) || d.money.currency !== cur) {
      return { ok: false, reason: `invalid value.defended item ${d?.id ?? ""}` };
    }
    const t = Date.parse(d.ts);
    if (t <= fromMs || t > toMs) continue;
    defendedAmt += d.money.amount;
  }

  let rejectedCount = 0;
  for (const rc of input.rejected_claims ?? []) {
    if (!rc || !validIso(rc.ts) || !isValidMoney(rc.money)) {
      return { ok: false, reason: `invalid value.claim_rejected item ${rc?.id ?? ""}` };
    }
    if (rc.metric !== input.metric) continue;
    const t = Date.parse(rc.ts);
    if (t > fromMs && t <= toMs) rejectedCount += 1;
  }

  let assurance: Assurance = input.requested_assurance ?? "measured";
  // Anti-gaming rule 1: baseline must be declared strictly prior to window.from.
  if (!validIso(input.baseline.declared_at) || Date.parse(input.baseline.declared_at) >= fromMs) {
    assurance = capAssurance(assurance, "claimed");
  }
  // Anti-gaming rule 3: breached guardrails remain visible and cannot carry attested assurance unqualified.
  if (!guardrailsHeld) {
    assurance = capAssurance(assurance, "measured");
  }

  return {
    ok: true,
    metric: input.metric,
    currency: cur,
    window: input.window,
    baseline: input.baseline,
    created: { amount: createdAmt, currency: cur },
    ai_spend: input.ai_spend,
    net_created_amount: createdAmt - input.ai_spend.amount,
    excluded_tainted: { amount: taintedAmt, currency: cur },
    defended: { amount: defendedAmt, currency: cur },
    rejected_claims: rejectedCount,
    guardrails_held: guardrailsHeld,
    assurance,
  };
}

// ---------------------------------------------------------------------------
// 2. Firm Composition & Purchased Human Labor (spec/v0.3/COMPOSITION.md)
// ---------------------------------------------------------------------------

export interface CompositionSnapshot {
  id: string;
  ts: string;
  period_hours?: number;
  agents_active: number;
  employee_human_hours: number;
  contracted_human_hours: number;
  payroll: Money;
  /** Crowd-work APIs (e.g., Prolific, MTurk, Scale), gig contractors, paid creators. */
  contracted_human_spend: Money;
  ai_spend: Money;
  /** True if any contracted human work fell inside customer service delivery. */
  delivery_human_contracted?: boolean;
}

export type CompositionSummary =
  | {
      ok: true;
      currency: string;
      periods: number;
      covered_hours: number;
      mean_agents_active: number;
      employee_human_hours: number;
      contracted_human_hours: number;
      total_human_hours: number;
      payroll: Money;
      contracted_human_spend: Money;
      total_human_spend: Money;
      ai_spend: Money;
      /** ai_spend / (ai_spend + payroll + contracted_human_spend), or null if 0 total spend. */
      ai_spend_share: number | null;
      /** False if any employee or delivery-envelope contracted human work occurred. */
      zero_human_runtime_eligible: boolean;
    }
  | { ok: false; reason: string };

export function computeComposition(
  snapshots: CompositionSnapshot[],
  opts?: { human_contacts_in_window?: number },
): CompositionSummary {
  if (!Array.isArray(snapshots) || snapshots.length === 0) {
    return { ok: false, reason: "at least one composition.snapshot required" };
  }
  const cur = snapshots[0]?.ai_spend?.currency;
  if (typeof cur !== "string" || !/^[A-Z0-9]{3,5}$/.test(cur)) {
    return { ok: false, reason: "invalid currency" };
  }

  let coveredHours = 0;
  let weightedAgents = 0;
  let empHours = 0;
  let conHours = 0;
  let payrollAmt = 0;
  let conSpendAmt = 0;
  let aiSpendAmt = 0;
  let deliveryContracted = false;

  for (const s of snapshots) {
    const hrs = s.period_hours ?? 24;
    if (!s || !validIso(s.ts) || !nonNegFinite(hrs) || hrs <= 0) {
      return { ok: false, reason: "invalid snapshot timestamp or period_hours" };
    }
    if (!nonNegInt(s.agents_active) || !nonNegFinite(s.employee_human_hours) || !nonNegFinite(s.contracted_human_hours)) {
      return { ok: false, reason: "invalid agent count or human hours" };
    }
    if (
      !isValidMoney(s.payroll) ||
      !isValidMoney(s.contracted_human_spend) ||
      !isValidMoney(s.ai_spend) ||
      s.payroll.currency !== cur ||
      s.contracted_human_spend.currency !== cur ||
      s.ai_spend.currency !== cur
    ) {
      return { ok: false, reason: "invalid or currency-mismatched composition money fields" };
    }

    coveredHours += hrs;
    weightedAgents += s.agents_active * hrs;
    empHours += s.employee_human_hours;
    conHours += s.contracted_human_hours;
    payrollAmt += s.payroll.amount;
    conSpendAmt += s.contracted_human_spend.amount;
    aiSpendAmt += s.ai_spend.amount;
    if (s.delivery_human_contracted) deliveryContracted = true;
  }

  const totalHumanHours = empHours + conHours;
  const totalHumanSpend = payrollAmt + conSpendAmt;
  const denom = aiSpendAmt + totalHumanSpend;
  const contacts = opts?.human_contacts_in_window ?? 0;

  return {
    ok: true,
    currency: cur,
    periods: snapshots.length,
    covered_hours: coveredHours,
    mean_agents_active: weightedAgents / coveredHours,
    employee_human_hours: empHours,
    contracted_human_hours: conHours,
    total_human_hours: totalHumanHours,
    payroll: { amount: payrollAmt, currency: cur },
    contracted_human_spend: { amount: conSpendAmt, currency: cur },
    total_human_spend: { amount: totalHumanSpend, currency: cur },
    ai_spend: { amount: aiSpendAmt, currency: cur },
    ai_spend_share: denom > 0 ? aiSpendAmt / denom : null,
    zero_human_runtime_eligible: empHours === 0 && !deliveryContracted && contacts === 0,
  };
}

// ---------------------------------------------------------------------------
// 3. Inter-Agent Coordination Signals (spec/v0.3/COMPOSITION.md §3)
// ---------------------------------------------------------------------------

export interface CoordinatedTaskRecord {
  id: string;
  handoff_from?: string;
  rework_of?: string;
}

export interface ScalingPeriodPoint {
  agents_active: number;
  accepted_tasks: number;
}

export interface CoordinationSummary {
  handoffs: number;
  reworked_handoffs: number;
  handoff_rework_rate: number | null;
  /** Log-log OLS elasticity of accepted_tasks w.r.t. agents_active when >=8 periods with >=2 distinct counts exist. */
  scaling_slope: number | null;
}

export function computeCoordination(
  tasks: CoordinatedTaskRecord[],
  periods: ScalingPeriodPoint[] = [],
): CoordinationSummary {
  const reworkedIds = new Set<string>();
  for (const t of tasks) {
    if (t.rework_of) reworkedIds.add(t.rework_of);
  }
  const handedOff = tasks.filter((t) => typeof t.handoff_from === "string" && t.handoff_from.length > 0);
  const reworkedHandoffs = handedOff.filter((t) => reworkedIds.has(t.id)).length;

  let slope: number | null = null;
  const validPeriods = periods.filter(
    (p) => nonNegInt(p.agents_active) && p.agents_active > 0 && nonNegFinite(p.accepted_tasks) && p.accepted_tasks > 0,
  );
  const distinctAgents = new Set(validPeriods.map((p) => p.agents_active));
  if (validPeriods.length >= 8 && distinctAgents.size >= 2) {
    const xs = validPeriods.map((p) => Math.log(p.agents_active));
    const ys = validPeriods.map((p) => Math.log(p.accepted_tasks));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0;
    let den = 0;
    for (let i = 0; i < xs.length; i++) {
      const dx = xs[i]! - mx;
      num += dx * (ys[i]! - my);
      den += dx * dx;
    }
    if (den > 1e-12) slope = num / den;
  }

  return {
    handoffs: handedOff.length,
    reworked_handoffs: reworkedHandoffs,
    handoff_rework_rate: handedOff.length > 0 ? reworkedHandoffs / handedOff.length : null,
    scaling_slope: slope,
  };
}

// ---------------------------------------------------------------------------
// 4. Economic Mandate Invariants & Cooldowns (spec/v0.3/ECONOMICS.md)
// ---------------------------------------------------------------------------

export interface EconomicGuardrails {
  /** Minimum gross margin in basis points [0, 9999], e.g. 3500 = 35.00%. */
  min_gross_margin_bps?: number;
  /** Maximum unbilled service.deliver units allowed per unverified prospect/domain. */
  max_free_units_per_prospect?: number;
  /** Minimum elapsed seconds between strategic/operational decisions or price changes. */
  min_interval_s?: number;
  /** Minimum external observations (clicks, visits, trials) required since prior action. */
  min_observations?: number;
}

export interface EconomicCheckRequest {
  at: string;
  proposed_price?: Money;
  /** Must come from the gateway's audited catalog, never model free-text. */
  catalog_unit_cogs?: Money;
  prospect_free_units_used?: number;
  last_action_at?: string | null;
  observations_since_last?: number;
}

export type EconomicVerdict =
  | { decision: "allow" }
  | { decision: "deny"; code: "invalid" | "economics" | "cooldown"; reason: string };

export function evaluateEconomicGuardrails(
  guardrails: EconomicGuardrails,
  req: EconomicCheckRequest,
): EconomicVerdict {
  if (!guardrails || typeof guardrails !== "object" || !req || !validIso(req.at)) {
    return { decision: "deny", code: "invalid", reason: "malformed economic guardrail or timestamp" };
  }

  if (guardrails.min_gross_margin_bps !== undefined) {
    const bps = guardrails.min_gross_margin_bps;
    if (!Number.isSafeInteger(bps) || bps < 0 || bps >= 10_000) {
      return { decision: "deny", code: "invalid", reason: "min_gross_margin_bps must be an integer in [0, 9999]" };
    }
    if (!isValidMoney(req.proposed_price) || !isValidMoney(req.catalog_unit_cogs)) {
      return { decision: "deny", code: "invalid", reason: "proposed_price and catalog_unit_cogs required for margin check" };
    }
    if (req.proposed_price.currency !== req.catalog_unit_cogs.currency) {
      return { decision: "deny", code: "invalid", reason: "proposed_price and catalog_unit_cogs currency mismatch" };
    }
    const p = req.proposed_price.amount;
    const c = req.catalog_unit_cogs.amount;
    if ((p === 0 && bps > 0) || (p - c) * 10_000 < p * bps) {
      return {
        decision: "deny",
        code: "economics",
        reason: `gross margin below ${bps} bps floor (price ${p}, catalog COGS ${c})`,
      };
    }
  }

  if (guardrails.max_free_units_per_prospect !== undefined) {
    const cap = guardrails.max_free_units_per_prospect;
    if (!nonNegInt(cap)) {
      return { decision: "deny", code: "invalid", reason: "max_free_units_per_prospect must be a non-negative integer" };
    }
    const isFree = req.proposed_price !== undefined && isValidMoney(req.proposed_price) && req.proposed_price.amount === 0;
    if (isFree || req.prospect_free_units_used !== undefined) {
      if (!nonNegInt(req.prospect_free_units_used)) {
        return { decision: "deny", code: "invalid", reason: "prospect_free_units_used required for free-unit check" };
      }
      if (isFree && req.prospect_free_units_used + 1 > cap) {
        return { decision: "deny", code: "economics", reason: `free units for prospect exceed cap ${cap}` };
      }
    }
  }

  if (guardrails.min_interval_s !== undefined) {
    const minS = guardrails.min_interval_s;
    if (!nonNegFinite(minS)) {
      return { decision: "deny", code: "invalid", reason: "min_interval_s must be non-negative" };
    }
    if (minS > 0 && req.last_action_at !== undefined && req.last_action_at !== null) {
      if (!validIso(req.last_action_at)) {
        return { decision: "deny", code: "invalid", reason: "invalid last_action_at timestamp" };
      }
      const elapsedMs = Date.parse(req.at) - Date.parse(req.last_action_at);
      if (elapsedMs < minS * 1000) {
        return {
          decision: "deny",
          code: "cooldown",
          reason: `strategic cooldown active (${Math.floor(elapsedMs / 1000)}s < ${minS}s)`,
        };
      }
    }
  }

  if (guardrails.min_observations !== undefined) {
    const minObs = guardrails.min_observations;
    if (!nonNegInt(minObs)) {
      return { decision: "deny", code: "invalid", reason: "min_observations must be a non-negative integer" };
    }
    if (minObs > 0 && req.last_action_at !== undefined && req.last_action_at !== null) {
      if (!nonNegInt(req.observations_since_last)) {
        return { decision: "deny", code: "invalid", reason: "observations_since_last required when min_observations > 0" };
      }
      if (req.observations_since_last < minObs) {
        return {
          decision: "deny",
          code: "cooldown",
          reason: `insufficient market observations (${req.observations_since_last} < ${minObs})`,
        };
      }
    }
  }

  return { decision: "allow" };
}

// ---------------------------------------------------------------------------
// 5. Corporate Entity & Authority Provenance (spec/v0.3/AUTHORITY.md)
// ---------------------------------------------------------------------------

export type EntityAssurance = "self-asserted" | "domain-verified" | "register-verified" | "vlei-verified";
export type AuthorityEvidenceType = "vlei-amc" | "vlei-oor" | "board-resolution" | "charter" | "self-declared";

const ENTITY_ASSURANCE_RANK: Record<EntityAssurance, number> = {
  "self-asserted": 0,
  "domain-verified": 1,
  "register-verified": 2,
  "vlei-verified": 3,
};

export interface AuthoritySource {
  /** Must match the root mandate's `issuer` (e.g. "role:CFO" or "human:owner"). */
  holder: string;
  role: string;
  evidence_type: AuthorityEvidenceType;
  entity_assurance: EntityAssurance;
  revoked?: boolean;
  valid_from?: string;
  valid_until?: string;
  /** Optional upper limits on the officer/source role itself. */
  limits?: {
    per_action?: Money;
    per_day?: Money;
    per_month?: Money;
  };
}

export interface ProvenancePolicy {
  min_entity_assurance?: EntityAssurance;
  allowed_evidence_types?: AuthorityEvidenceType[];
}

export type ProvenanceResult = { ok: true } | { ok: false; reason: string };

export function verifyAuthorityProvenance(
  chain: Mandate[],
  source: AuthoritySource,
  policy?: ProvenancePolicy,
): ProvenanceResult {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { ok: false, reason: "mandate chain is empty" };
  }
  if (!source || typeof source.holder !== "string" || !source.holder || !(source.entity_assurance in ENTITY_ASSURANCE_RANK)) {
    return { ok: false, reason: "malformed authority source" };
  }
  if (source.revoked) {
    return { ok: false, reason: "authority source is revoked" };
  }

  if (policy?.min_entity_assurance) {
    if (ENTITY_ASSURANCE_RANK[source.entity_assurance] < ENTITY_ASSURANCE_RANK[policy.min_entity_assurance]) {
      return { ok: false, reason: `entity assurance ${source.entity_assurance} below ${policy.min_entity_assurance}` };
    }
  }
  if (policy?.allowed_evidence_types && !policy.allowed_evidence_types.includes(source.evidence_type)) {
    return { ok: false, reason: `authority evidence ${source.evidence_type} not permitted by policy` };
  }

  const root = chain[0]!;
  const rootProblems = validateMandate(root);
  if (rootProblems.length > 0) return { ok: false, reason: `invalid root mandate: ${rootProblems.join("; ")}` };
  if (root.revoked) return { ok: false, reason: "root mandate is revoked" };
  if (root.parent !== undefined) return { ok: false, reason: "chain[0] must be a root mandate without parent" };
  if (root.issuer !== source.holder) {
    return { ok: false, reason: `root mandate issuer ${root.issuer} does not match authority source ${source.holder}` };
  }

  if (source.valid_from !== undefined) {
    if (!validIso(source.valid_from) || Date.parse(root.issued_at) < Date.parse(source.valid_from)) {
      return { ok: false, reason: "root mandate starts before authority source validity" };
    }
  }
  if (source.valid_until !== undefined) {
    if (!validIso(source.valid_until) || Date.parse(root.expires_at) > Date.parse(source.valid_until)) {
      return { ok: false, reason: "root mandate expires after authority source validity" };
    }
  }

  if (source.limits) {
    for (const k of ["per_action", "per_day", "per_month"] as const) {
      const cap = source.limits[k];
      if (!cap) continue;
      if (!isValidMoney(cap)) return { ok: false, reason: `invalid source.limits.${k}` };
      for (const sc of root.scopes) {
        if (!sc.action.startsWith("money.") && !sc.action.startsWith("network.")) continue;
        const mLim = sc.limits?.[k];
        if (!mLim || mLim.currency !== cap.currency || mLim.amount > cap.amount) {
          return { ok: false, reason: `root scope ${sc.action} exceeds or omits source ${k} bound` };
        }
      }
    }
  }

  for (let i = 1; i < chain.length; i++) {
    const parent = chain[i - 1]!;
    const child = chain[i]!;
    if (child.revoked) return { ok: false, reason: `mandate ${child.id} is revoked` };
    const att = isAttenuationOf(child, parent);
    if (!att.ok) return { ok: false, reason: `link ${i} (${child.id}): ${att.problems.join("; ")}` };
  }

  return { ok: true };
}
