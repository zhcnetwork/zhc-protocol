// ZHC Protocol & Maturity Model v0.3.0-draft — browser- and Worker-safe reference evaluators.
// Erasable TypeScript only (no enums / parameter properties) so Node >= 22.18 runs it directly.
//
// Preserves full backward compatibility with wire "0.2" and `zhc-score/0.2.1` while implementing
// all 13 unified v0.3.0 capabilities:
//   1. Outcome statements & net created value (`OUTCOME.md`)
//   2. Firm composition (closing the crowd-labor API loophole) & coordination (`COMPOSITION.md`)
//   3. Unit-economic gross-margin floors, giveaway caps & strategic cooldowns (`ECONOMICS.md`)
//   4. Corporate entity assurance & upward authority provenance (`AUTHORITY.md`)
//   5. Manifest `capacity` & `subsidiaries[]` consolidation (`PROTOCOL.md §2`)
//   6. Non-monetary `ExposureBookV03` (`traffic_share_bps`, `max_exposed_subjects`, monotonic
//      `privacy_epsilon_micros`, `min_cohort_k`, `require_fidelity_tier`) & `G0 -> G3` canary gates (§3)
//   7. Typed attestation `claims[]` & `zhc.model_fidelity` (`F0-F3`) math gates (§6)
//   8. Mandatory event `provenance`, `obligation.*` lifecycle, `counterparty_proof` & `drill.halt` (§4)
//   9. Materiality-weighted `scoreV03()` (`zhc-score/0.3.0`), domain floors & `ZeroHumanRuntime` (`MODEL.md`)

import type {
  Actor,
  Assurance,
  Axis,
  AxisLevel,
  AxisResult,
  DecisionTier,
  GatingAxis,
  IntegrityGrade,
  IntegrityResult,
  ManifestAgent,
  ManifestService,
  Money,
  MoneyCategory,
  Observation,
  Profile,
  Rail,
  ScopeClass,
  ZHCEvent,
  ZHLevel,
} from "./types.ts";
import { GATING_AXES } from "./types.ts";
import { compositeLevel, THRESHOLDS } from "./model.ts";
import {
  isValidMoney,
  MONEY_ACTIONS,
  type AttestedFacts,
  type CounterpartyRequirement,
  type DenyCode,
  type Mandate,
  type MandateAction,
  type MandateSignature,
  type ProgressionCondition,
  type ProgressionFacts,
  type ProgressionSource,
} from "./mandate.ts";
import { scoreIntegrity } from "./score.ts";

export const SPEC_VERSION_V03 = "0.3";
export const V03_DRAFT_REVISION = "0.3.0-draft";
export const METHOD_VERSION_V03 = "zhc-score/0.3.0";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const HEX64_RE = /^[0-9a-f]{64}$/;
const CURRENCY_RE = /^[A-Z0-9]{3,5}$/;
const LEI_RE = /^[A-Z0-9]{20}$/;

const validIso = (s: unknown): s is string => typeof s === "string" && Number.isFinite(Date.parse(s));
const nonNegFinite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const nonNegInt = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const posInt = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 1;

const TIERS: DecisionTier[] = ["tactical", "operational", "strategic", "charter"];
const GRADES: IntegrityGrade[] = ["A", "B", "C", "D", "U"];
const ASSURANCE_LIST: Assurance[] = ["claimed", "provisional", "measured", "attested"];
const OPS: ProgressionCondition["op"][] = [">=", "<=", "=="];
const SOURCES: ProgressionSource[] = ["self", "attestation", "processor"];

const ASSURANCE_RANK: Record<Assurance, number> = {
  claimed: 0,
  provisional: 1,
  measured: 2,
  attested: 3,
};

function capAssurance(a: Assurance, max: Assurance): Assurance {
  return ASSURANCE_RANK[a] <= ASSURANCE_RANK[max] ? a : max;
}

function overMoney(m: Money, limit: Money): boolean {
  if (m.currency !== limit.currency) return true;
  return m.amount > limit.amount;
}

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

export function computeOutcomeStatement(input: OutcomeInput): OutcomeResult {
  if (!input || typeof input.metric !== "string" || !input.metric.trim()) {
    return { ok: false, reason: "missing metric" };
  }
  const cur = input.currency;
  if (typeof cur !== "string" || !CURRENCY_RE.test(cur)) {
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
  if (!validIso(input.baseline.declared_at) || Date.parse(input.baseline.declared_at) >= fromMs) {
    assurance = capAssurance(assurance, "claimed");
  }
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
      ai_spend_share: number | null;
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
  if (typeof cur !== "string" || !CURRENCY_RE.test(cur)) {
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
  min_gross_margin_bps?: number;
  max_free_units_per_prospect?: number;
  min_interval_s?: number;
  min_observations?: number;
}

export interface EconomicCheckRequest {
  at: string;
  proposed_price?: Money;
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
// 5. Manifest v0.3 (`capacity` & `subsidiaries[]`, spec/v0.3/PROTOCOL.md §2)
// ---------------------------------------------------------------------------

export type EntityAssurance = "self-asserted" | "domain-verified" | "register-verified" | "vlei-verified";
export type AuthorityEvidenceType = "vlei-amc" | "vlei-oor" | "board-resolution" | "charter" | "self-declared";

const ENTITY_ASSURANCE_RANK: Record<EntityAssurance, number> = {
  "self-asserted": 0,
  "domain-verified": 1,
  "register-verified": 2,
  "vlei-verified": 3,
};

export interface CapacityCoverage {
  kind: "reserve_account" | "errors_and_omissions_insurance" | "surety_bond" | "escrow" | "parent_guarantee";
  provider: string;
  currency: string;
  amount?: number;
  per_claim_limit?: number;
  aggregate_limit?: number;
  expires_at?: string;
  proof_uri?: string;
}

export interface DisputeForum {
  mechanism: "arbitration" | "small_claims" | "arbitration_or_small_claims" | "court" | "onchain_escrow";
  jurisdiction: string;
  filing_uri: string;
  response_sla_hours: number;
}

export interface ManifestCapacity {
  binding_basis: string;
  vlei_credential_uri?: string;
  coverage?: CapacityCoverage[];
  dispute_forum: DisputeForum;
}

export interface ManifestSubsidiary {
  id: string;
  relationship: "wholly_owned" | "controlled" | "exclusive_operator";
  domains?: string[];
  consolidated: boolean;
}

export interface AuthoritySource {
  holder: string;
  role: string;
  evidence_type: AuthorityEvidenceType;
  entity_assurance: EntityAssurance;
  revoked?: boolean;
  valid_from?: string;
  valid_until?: string;
  limits?: {
    per_action?: Money;
    per_day?: Money;
    per_month?: Money;
  };
}

export interface ManifestV03 {
  zhc: "0.3" | "0.2";
  id: string;
  name: string;
  url?: string;
  legal: {
    entity_name: string;
    jurisdiction: string;
    form?: string;
    registration_id?: string;
    lei?: string;
    entity_assurance?: EntityAssurance;
  };
  accountable_human: {
    name: string;
    contact: string;
  };
  charter: {
    mission: string;
    reserved_to_human: string[];
    prohibited: string[];
    uri?: string;
  };
  capacity?: ManifestCapacity;
  subsidiaries?: ManifestSubsidiary[];
  authority_sources?: AuthoritySource[];
  domains: string[];
  scope?: {
    class?: ScopeClass;
    products?: number;
    markets?: number;
    business_models?: number;
  };
  agents: ManifestAgent[];
  services?: ManifestService[];
  mandates_uri?: string;
  validator_keys?: { id: string; alg: "Ed25519"; public_key_pem: string }[];
  signing_keys?: { id: string; holder: string; alg: "Ed25519"; public_key_pem: string }[];
  evidence_keys?: { id: string; alg: "Ed25519"; public_key_pem: string }[];
  evidence?: { uri: string; format: "zhc-events/0.3" | "zhc-events/0.2" };
  parent?: string;
  profile?: { claimed?: string; attestations?: string[] };
}

const COVERAGE_KINDS = ["reserve_account", "errors_and_omissions_insurance", "surety_bond", "escrow", "parent_guarantee"];
const DISPUTE_MECHS = ["arbitration", "small_claims", "arbitration_or_small_claims", "court", "onchain_escrow"];
const SUB_RELS = ["wholly_owned", "controlled", "exclusive_operator"];

export function validateManifestV03(manifest: ManifestV03, opts?: { requireCapacity?: boolean }): string[] {
  const problems: string[] = [];
  if (!manifest || typeof manifest !== "object") return ["manifest is missing"];
  if (manifest.zhc !== "0.3") problems.push(`manifest.zhc must be "0.3" (got ${String(manifest.zhc)})`);
  if (typeof manifest.id !== "string" || manifest.id.trim().length < 3) problems.push("manifest.id must be >= 3 chars");
  if (typeof manifest.name !== "string" || !manifest.name.trim()) problems.push("manifest.name is required");
  if (!manifest.legal || typeof manifest.legal.entity_name !== "string" || !manifest.legal.jurisdiction) {
    problems.push("manifest.legal requires entity_name and jurisdiction");
  }
  if (manifest.legal?.lei !== undefined && !LEI_RE.test(manifest.legal.lei)) {
    problems.push("manifest.legal.lei must be a 20-character uppercase alphanumeric ISO 17442 LEI");
  }
  if (manifest.legal?.entity_assurance !== undefined && !(manifest.legal.entity_assurance in ENTITY_ASSURANCE_RANK)) {
    problems.push("manifest.legal.entity_assurance is unknown");
  }
  if (!manifest.accountable_human?.name || !manifest.accountable_human?.contact) {
    problems.push("manifest.accountable_human requires name and contact");
  }
  if (!Array.isArray(manifest.domains) || manifest.domains.length === 0) problems.push("manifest.domains must be non-empty");
  if (!Array.isArray(manifest.agents) || manifest.agents.length === 0) problems.push("manifest.agents must be non-empty");

  if (opts?.requireCapacity && !manifest.capacity) {
    problems.push("manifest.capacity is required for Governed+ conformance");
  }
  if (manifest.capacity !== undefined) {
    const cap = manifest.capacity;
    if (typeof cap.binding_basis !== "string" || !cap.binding_basis.trim()) {
      problems.push("capacity.binding_basis is required");
    }
    const df = cap.dispute_forum;
    if (
      !df ||
      !DISPUTE_MECHS.includes(df.mechanism) ||
      typeof df.jurisdiction !== "string" ||
      df.jurisdiction.length < 2 ||
      typeof df.filing_uri !== "string" ||
      !df.filing_uri ||
      !posInt(df.response_sla_hours) ||
      df.response_sla_hours > 720
    ) {
      problems.push("capacity.dispute_forum requires valid mechanism, jurisdiction, filing_uri, and response_sla_hours in 1..720");
    }
    for (const [idx, cov] of (cap.coverage ?? []).entries()) {
      if (!cov || !COVERAGE_KINDS.includes(cov.kind) || !cov.provider || !CURRENCY_RE.test(cov.currency)) {
        problems.push(`capacity.coverage[${idx}] has invalid kind, provider, or currency`);
        continue;
      }
      for (const field of ["amount", "per_claim_limit", "aggregate_limit"] as const) {
        if (cov[field] !== undefined && !nonNegInt(cov[field])) {
          problems.push(`capacity.coverage[${idx}].${field} must be a non-negative integer in minor units`);
        }
      }
      if (cov.amount === undefined && cov.per_claim_limit === undefined && cov.aggregate_limit === undefined) {
        problems.push(`capacity.coverage[${idx}] must specify at least one monetary amount or limit`);
      }
      if (cov.expires_at !== undefined && !validIso(cov.expires_at)) {
        problems.push(`capacity.coverage[${idx}].expires_at is not a valid ISO-8601 timestamp`);
      }
    }
  }

  const seenSubs = new Set<string>();
  for (const [idx, sub] of (manifest.subsidiaries ?? []).entries()) {
    if (!sub || typeof sub.id !== "string" || sub.id.length < 3) {
      problems.push(`subsidiaries[${idx}].id is invalid`);
      continue;
    }
    if (sub.id === manifest.id) problems.push(`subsidiaries[${idx}] cannot reference the parent company itself`);
    if (seenSubs.has(sub.id)) problems.push(`duplicate subsidiary id ${sub.id}`);
    seenSubs.add(sub.id);
    if (!SUB_RELS.includes(sub.relationship)) problems.push(`subsidiaries[${idx}].relationship is invalid`);
    if (typeof sub.consolidated !== "boolean") problems.push(`subsidiaries[${idx}].consolidated must be boolean`);
  }

  return problems;
}

// ---------------------------------------------------------------------------
// 6. Mandates v0.3, Non-Monetary ExposureBookV03 & Canary Gates (PROTOCOL §3)
// ---------------------------------------------------------------------------

export type FidelityTier = "F0" | "F1" | "F2" | "F3";
export type RequiredFidelityTier = Exclude<FidelityTier, "F0">;

const FIDELITY_RANK: Record<FidelityTier, number> = {
  F0: 0,
  F1: 1,
  F2: 2,
  F3: 3,
};

export type MandateActionV03 =
  | MandateAction
  | "canary.deploy"
  | "data.query_cohort"
  | "model.promote"
  | "rsi.activate";

export interface ExposureLimits {
  /** Max concurrent production traffic share in basis points [0, 10000]. */
  traffic_share_bps?: number;
  /** Max distinct subjects exposed per action and per UTC day. */
  max_exposed_subjects?: number;
  /** Max lifetime differential-privacy budget across grant & supersedes lineage (1e6 = epsilon 1.0). */
  privacy_epsilon_micros?: number;
  /** Minimum non-revoked cohort size k >= 1. Attenuation may only raise min_cohort_k. */
  min_cohort_k?: number;
  /** Minimum verified zhc.model_fidelity tier (F1..F3). Attenuation may only raise tier. */
  require_fidelity_tier?: RequiredFidelityTier;
}

/** Produced exclusively from a verified, unexpired `zhc.model_fidelity` attestation (`extractFidelityFact`). */
export interface FidelityFact {
  kind: "verified-model-fidelity";
  issuer: string;
  subject: string;
  model_id: string;
  segment_id: string;
  fidelity_tier: FidelityTier;
  cohort_k_verified: number;
  min_k_threshold: number;
  expires_at: string;
}

export interface MandateScopeV03 {
  action: MandateActionV03;
  domain?: string;
  tier_max?: Exclude<DecisionTier, "charter">;
  limits?: {
    per_action?: Money;
    per_day?: Money;
    per_month?: Money;
  };
  exposure_limits?: ExposureLimits;
  economic_guardrails?: EconomicGuardrails;
  require_approval_over?: Money;
  max_relative_change?: number;
  counterparty?: CounterpartyRequirement;
}

export interface ProgressionRuleV03 {
  when: ProgressionCondition | ProgressionCondition[];
  then: { action: MandateActionV03; domain?: string; set: Partial<MandateScopeV03> };
  effect?: "widen" | "narrow";
  note?: string;
}

export interface MandateV03 {
  zhc: "0.3" | "0.2";
  id: string;
  issuer: string;
  subject: string;
  parent?: string;
  supersedes?: string;
  issued_at: string;
  expires_at: string;
  revoked?: boolean;
  scopes: MandateScopeV03[];
  escalation: { to: string; timeout_s: number; on_timeout: "deny" | "allow" };
  progression?: ProgressionRuleV03[];
  bindings?: {
    mpp?: { session_limit: Money };
    x402?: { max_amount: Money };
    ap2?: { intent_mandate: string };
  };
  signature?: MandateSignature;
}

export interface ActionRequestV03 {
  action: MandateActionV03;
  domain?: string;
  amount?: Money;
  tier?: DecisionTier;
  relative_change?: number;
  counterparty?: { level: ZHLevel; integrity: IntegrityGrade; assurance: Assurance };
  /** Non-monetary exposure inputs (§3.1). */
  traffic_share_bps?: number;
  exposed_subjects?: number;
  privacy_epsilon_micros?: number;
  cohort_k?: number;
  model_id?: string;
  segment_id?: string;
  model_fidelity?: FidelityFact;
  /** Economic & cooldown inputs (§3.2). */
  proposed_price?: Money;
  catalog_unit_cogs?: Money;
  prospect_free_units_used?: number;
  last_action_at?: string | null;
  observations_since_last?: number;
  at: string;
}

export interface UsageLedgerV03 {
  day: Record<string, number>;
  month: Record<string, number>;
  /** Concurrent active canary traffic share (held or committed, not closed/released). */
  active_traffic_bps: number;
  /** Subjects exposed on the UTC day of `at`. */
  day_exposed_subjects: number;
  /** Monotonic lifetime privacy epsilon consumed across the grant and all superseded versions. */
  consumed_privacy_epsilon_micros: number;
}

export type DenyCodeV03 =
  | DenyCode
  | "exposure"
  | "k_anonymity"
  | "fidelity"
  | "economics"
  | "cooldown";

export type VerdictV03 =
  | { decision: "allow"; scope: MandateScopeV03 }
  | { decision: "require_approval"; scope: MandateScopeV03; reason: string; escalate_to: string }
  | { decision: "deny"; code: DenyCodeV03; reason: string };

const EMPTY_USAGE_V03: UsageLedgerV03 = {
  day: {},
  month: {},
  active_traffic_bps: 0,
  day_exposed_subjects: 0,
  consumed_privacy_epsilon_micros: 0,
};

export const scopeKeyV03 = (s: Pick<MandateScopeV03, "action" | "domain">): string => `${s.action}|${s.domain ?? "*"}`;

export function validateMandateV03(m: MandateV03): string[] {
  const problems: string[] = [];
  if (!m || typeof m !== "object") return ["mandate is missing"];
  if (m.zhc !== "0.3" && m.zhc !== "0.2") problems.push(`unknown mandate wire version ${String(m.zhc)}`);
  if (!validIso(m.issued_at)) problems.push("issued_at is not a valid time");
  if (!validIso(m.expires_at)) problems.push("expires_at is not a valid time");
  if (validIso(m.issued_at) && validIso(m.expires_at) && Date.parse(m.issued_at) >= Date.parse(m.expires_at)) {
    problems.push("expires_at must be after issued_at");
  }
  if (!Array.isArray(m.scopes) || m.scopes.length === 0) problems.push("a mandate needs at least one scope");
  const e = m.escalation;
  if (
    !e ||
    typeof e.to !== "string" ||
    !e.to ||
    !Number.isSafeInteger(e.timeout_s) ||
    e.timeout_s < 0 ||
    (e.on_timeout !== "deny" && e.on_timeout !== "allow")
  ) {
    problems.push("escalation needs an approver, a non-negative whole-second timeout and an on_timeout of deny or allow");
  }

  const keys = new Set<string>();
  for (const s of m.scopes ?? []) {
    const key = scopeKeyV03(s);
    if (keys.has(key)) problems.push(`two scopes for ${s.action}${s.domain ? ` in ${s.domain}` : ""}`);
    keys.add(key);
    for (const k of ["per_action", "per_day", "per_month"] as const) {
      const l = s.limits?.[k];
      if (l !== undefined && !isValidMoney(l)) problems.push(`${s.action}.${k} is not a valid amount`);
    }
    if (s.require_approval_over !== undefined && !isValidMoney(s.require_approval_over)) {
      problems.push(`${s.action}.require_approval_over is not a valid amount`);
    }
    if (s.max_relative_change !== undefined && !(Number.isFinite(s.max_relative_change) && s.max_relative_change >= 0)) {
      problems.push(`${s.action}.max_relative_change must be a non-negative number`);
    }
    if (s.tier_max !== undefined && !(TIERS.includes(s.tier_max) && (s.tier_max as string) !== "charter")) {
      problems.push(`${s.action}.tier_max must be tactical, operational or strategic`);
    }
    const c = s.counterparty;
    if (c !== undefined) {
      if (c.min_level !== undefined && !(Number.isInteger(c.min_level) && c.min_level >= 0 && c.min_level <= 5)) {
        problems.push(`${s.action}.counterparty.min_level must be 0 to 5`);
      }
      if (c.min_integrity !== undefined && !["A", "B", "C", "D"].includes(c.min_integrity)) {
        problems.push(`${s.action}.counterparty.min_integrity must be A, B, C or D`);
      }
      if (c.min_assurance !== undefined && !ASSURANCE_LIST.includes(c.min_assurance)) {
        problems.push(`${s.action}.counterparty.min_assurance is not an assurance level`);
      }
    }
    const ex = s.exposure_limits;
    if (ex !== undefined) {
      if (ex.traffic_share_bps !== undefined && (!nonNegInt(ex.traffic_share_bps) || ex.traffic_share_bps > 10_000)) {
        problems.push(`${s.action}.exposure_limits.traffic_share_bps must be an integer in 0..10000`);
      }
      if (ex.max_exposed_subjects !== undefined && !nonNegInt(ex.max_exposed_subjects)) {
        problems.push(`${s.action}.exposure_limits.max_exposed_subjects must be a non-negative integer`);
      }
      if (ex.privacy_epsilon_micros !== undefined && !nonNegInt(ex.privacy_epsilon_micros)) {
        problems.push(`${s.action}.exposure_limits.privacy_epsilon_micros must be a non-negative integer`);
      }
      if (ex.min_cohort_k !== undefined && !posInt(ex.min_cohort_k)) {
        problems.push(`${s.action}.exposure_limits.min_cohort_k must be an integer >= 1`);
      }
      if (ex.require_fidelity_tier !== undefined && !["F1", "F2", "F3"].includes(ex.require_fidelity_tier)) {
        problems.push(`${s.action}.exposure_limits.require_fidelity_tier must be F1, F2 or F3`);
      }
    }
    const eg = s.economic_guardrails;
    if (eg !== undefined) {
      if (eg.min_gross_margin_bps !== undefined && (!nonNegInt(eg.min_gross_margin_bps) || eg.min_gross_margin_bps >= 10_000)) {
        problems.push(`${s.action}.economic_guardrails.min_gross_margin_bps must be an integer in 0..9999`);
      }
      if (eg.max_free_units_per_prospect !== undefined && !nonNegInt(eg.max_free_units_per_prospect)) {
        problems.push(`${s.action}.economic_guardrails.max_free_units_per_prospect must be a non-negative integer`);
      }
      if (eg.min_interval_s !== undefined && !nonNegFinite(eg.min_interval_s)) {
        problems.push(`${s.action}.economic_guardrails.min_interval_s must be non-negative`);
      }
      if (eg.min_observations !== undefined && !nonNegInt(eg.min_observations)) {
        problems.push(`${s.action}.economic_guardrails.min_observations must be a non-negative integer`);
      }
    }
  }

  for (const [i, r] of (m.progression ?? []).entries()) {
    const conds = Array.isArray(r?.when) ? r.when : [r?.when];
    if (
      !conds.length ||
      conds.some((c) => !c || typeof c.metric !== "string" || !OPS.includes(c.op) || (c.source !== undefined && !SOURCES.includes(c.source)))
    ) {
      problems.push(`progression rule ${i + 1} has a malformed condition`);
    }
    if (!r?.then || typeof r.then.action !== "string" || !r.then.set || typeof r.then.set !== "object") {
      problems.push(`progression rule ${i + 1} has no target scope or change`);
    } else if ("action" in r.then.set || "domain" in r.then.set) {
      problems.push(`progression rule ${i + 1} may not change a scope's action or area`);
    }
    if (r?.effect !== undefined && r.effect !== "widen" && r.effect !== "narrow") {
      problems.push(`progression rule ${i + 1} has an unknown effect`);
    }
  }

  const b = m.bindings;
  for (const [label, money] of [
    ["bindings.mpp.session_limit", b?.mpp?.session_limit],
    ["bindings.x402.max_amount", b?.x402?.max_amount],
  ] as const) {
    if (money !== undefined && !isValidMoney(money)) problems.push(`${label} is not a valid amount`);
  }
  return problems;
}

export function selectScopeV03(
  m: MandateV03,
  req: Pick<ActionRequestV03, "action" | "domain">,
): { scope: MandateScopeV03 } | { code: DenyCodeV03; reason: string } {
  const candidates = m.scopes.filter((s) => s.action === req.action);
  if (!candidates.length) return { code: "scope", reason: `no scope grants ${req.action}` };
  if (req.domain === undefined) {
    if (candidates.some((s) => s.domain !== undefined)) {
      return { code: "invalid", reason: `${req.action} is limited by area in this mandate; the request must name its area` };
    }
    return { scope: candidates[0]! };
  }
  const exact = candidates.find((s) => s.domain === req.domain);
  if (exact) return { scope: exact };
  const general = candidates.find((s) => s.domain === undefined);
  if (general) return { scope: general };
  return { code: "scope", reason: `no scope grants ${req.action} in ${req.domain}` };
}

/**
 * Checks every ceiling AND every floor across monetary, non-monetary exposure, and economic
 * guardrails so neither delegation (`isAttenuationOfV03`) nor self-sourced progression
 * (`applyProgressionV03`) can widen authority or relax a safety floor.
 */
export function scopeWideningProblemsV03(cs: MandateScopeV03, ps: MandateScopeV03): string[] {
  const problems: string[] = [];
  const name = `${cs.action}${cs.domain ? `(${cs.domain})` : ""}`;
  if (cs.action !== ps.action) problems.push(`${name} grants a different action than ${ps.action}`);
  if (ps.domain !== undefined && cs.domain !== ps.domain) problems.push(`${name} is not limited to ${ps.domain}`);

  for (const k of ["per_action", "per_day", "per_month"] as const) {
    const pl = ps.limits?.[k];
    const cl = cs.limits?.[k];
    if (pl && (!cl || overMoney(cl, pl))) problems.push(`${name}.${k} exceeds parent`);
  }
  if (ps.require_approval_over) {
    const eff = cs.require_approval_over ?? cs.limits?.per_action;
    if (!eff || overMoney(eff, ps.require_approval_over)) problems.push(`${name}.require_approval_over exceeds parent`);
  }
  if (ps.tier_max && (!cs.tier_max || TIERS.indexOf(cs.tier_max) > TIERS.indexOf(ps.tier_max))) {
    problems.push(`${name}.tier_max exceeds parent`);
  }
  if (ps.max_relative_change !== undefined && (cs.max_relative_change === undefined || cs.max_relative_change > ps.max_relative_change)) {
    problems.push(`${name}.max_relative_change exceeds parent`);
  }

  const pc = ps.counterparty;
  if (pc) {
    const cc = cs.counterparty ?? {};
    if (pc.min_level !== undefined && (cc.min_level === undefined || cc.min_level < pc.min_level)) {
      problems.push(`${name}.counterparty.min_level weaker than parent`);
    }
    if (pc.min_integrity && (!cc.min_integrity || GRADES.indexOf(cc.min_integrity) > GRADES.indexOf(pc.min_integrity))) {
      problems.push(`${name}.counterparty.min_integrity weaker than parent`);
    }
    if (pc.min_assurance && (cc.min_assurance === undefined || ASSURANCE_LIST.indexOf(cc.min_assurance) < ASSURANCE_LIST.indexOf(pc.min_assurance))) {
      problems.push(`${name}.counterparty.min_assurance weaker than parent`);
    }
  }

  const pex = ps.exposure_limits;
  if (pex) {
    const cex = cs.exposure_limits ?? {};
    // Ceilings: child must define and be <= parent.
    if (pex.traffic_share_bps !== undefined && (cex.traffic_share_bps === undefined || cex.traffic_share_bps > pex.traffic_share_bps)) {
      problems.push(`${name}.exposure_limits.traffic_share_bps exceeds parent`);
    }
    if (pex.max_exposed_subjects !== undefined && (cex.max_exposed_subjects === undefined || cex.max_exposed_subjects > pex.max_exposed_subjects)) {
      problems.push(`${name}.exposure_limits.max_exposed_subjects exceeds parent`);
    }
    if (
      pex.privacy_epsilon_micros !== undefined &&
      (cex.privacy_epsilon_micros === undefined || cex.privacy_epsilon_micros > pex.privacy_epsilon_micros)
    ) {
      problems.push(`${name}.exposure_limits.privacy_epsilon_micros exceeds parent`);
    }
    // Floors: child must define and be >= parent (stricter privacy = larger k; stricter fidelity = higher F-tier).
    if (pex.min_cohort_k !== undefined && (cex.min_cohort_k === undefined || cex.min_cohort_k < pex.min_cohort_k)) {
      problems.push(`${name}.exposure_limits.min_cohort_k weaker than parent floor ${pex.min_cohort_k}`);
    }
    if (
      pex.require_fidelity_tier !== undefined &&
      (cex.require_fidelity_tier === undefined || FIDELITY_RANK[cex.require_fidelity_tier] < FIDELITY_RANK[pex.require_fidelity_tier])
    ) {
      problems.push(`${name}.exposure_limits.require_fidelity_tier weaker than parent floor ${pex.require_fidelity_tier}`);
    }
  }

  const peg = ps.economic_guardrails;
  if (peg) {
    const ceg = cs.economic_guardrails ?? {};
    // Ceiling: free-unit prospect cap
    if (
      peg.max_free_units_per_prospect !== undefined &&
      (ceg.max_free_units_per_prospect === undefined || ceg.max_free_units_per_prospect > peg.max_free_units_per_prospect)
    ) {
      problems.push(`${name}.economic_guardrails.max_free_units_per_prospect exceeds parent`);
    }
    // Floors: gross margin & cooldowns
    if (
      peg.min_gross_margin_bps !== undefined &&
      (ceg.min_gross_margin_bps === undefined || ceg.min_gross_margin_bps < peg.min_gross_margin_bps)
    ) {
      problems.push(`${name}.economic_guardrails.min_gross_margin_bps weaker than parent floor`);
    }
    if (peg.min_interval_s !== undefined && (ceg.min_interval_s === undefined || ceg.min_interval_s < peg.min_interval_s)) {
      problems.push(`${name}.economic_guardrails.min_interval_s shorter than parent floor`);
    }
    if (peg.min_observations !== undefined && (ceg.min_observations === undefined || ceg.min_observations < peg.min_observations)) {
      problems.push(`${name}.economic_guardrails.min_observations weaker than parent floor`);
    }
  }

  return problems;
}

export function isAttenuationOfV03(child: MandateV03, parent: MandateV03): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (parent.revoked) problems.push("parent is revoked");
  if (child.parent !== parent.id) problems.push(`child.parent is ${child.parent ?? "missing"}, not ${parent.id}`);
  if (child.issuer !== parent.subject) problems.push(`issued by ${child.issuer}, but only ${parent.subject} may delegate this authority`);
  for (const [label, m] of [
    ["child", child],
    ["parent", parent],
  ] as const) {
    if (!validIso(m.issued_at) || !validIso(m.expires_at)) problems.push(`${label} has an invalid validity window`);
  }
  if (validIso(child.issued_at) && validIso(parent.issued_at) && Date.parse(child.issued_at) < Date.parse(parent.issued_at)) {
    problems.push("child starts before parent");
  }
  if (validIso(child.expires_at) && validIso(parent.expires_at) && Date.parse(child.expires_at) > Date.parse(parent.expires_at)) {
    problems.push("child outlives parent");
  }
  for (const cs of child.scopes) {
    const ps =
      (cs.domain !== undefined ? parent.scopes.find((p) => p.action === cs.action && p.domain === cs.domain) : undefined) ??
      parent.scopes.find((p) => p.action === cs.action && p.domain === undefined);
    if (!ps) {
      problems.push(`parent does not grant ${cs.action}${cs.domain ? ` in ${cs.domain}` : " in every area"}`);
      continue;
    }
    problems.push(...scopeWideningProblemsV03(cs, ps));
    if (cs.domain === undefined) {
      for (const pd of parent.scopes.filter((p) => p.action === cs.action && p.domain !== undefined)) {
        if (child.scopes.some((x) => x.action === cs.action && x.domain === pd.domain)) continue;
        problems.push(...scopeWideningProblemsV03({ ...cs, domain: pd.domain }, pd));
      }
    }
  }
  const ce = child.escalation;
  const pe = parent.escalation;
  if (ce && pe) {
    if (ce.to !== pe.to) problems.push(`escalation goes to ${ce.to}, not the parent's approver ${pe.to}`);
    if (ce.on_timeout === "allow" && pe.on_timeout !== "allow") problems.push("escalation allows on timeout where the parent denies");
    if (ce.on_timeout === "allow" && pe.on_timeout === "allow" && ce.timeout_s < pe.timeout_s) {
      problems.push("escalation allows on timeout sooner than the parent");
    }
  }
  for (const [label, cm, pm] of [
    ["bindings.mpp.session_limit", child.bindings?.mpp?.session_limit, parent.bindings?.mpp?.session_limit],
    ["bindings.x402.max_amount", child.bindings?.x402?.max_amount, parent.bindings?.x402?.max_amount],
  ] as const) {
    if (pm && (!cm || overMoney(cm, pm))) problems.push(`${label} exceeds parent`);
  }
  return { ok: problems.length === 0, problems };
}

export type UsageSourceV03 = UsageLedgerV03 | ((scope: MandateScopeV03) => UsageLedgerV03);

export function evaluateV03(
  mandate: MandateV03,
  req: ActionRequestV03,
  usageSource: UsageSourceV03 = EMPTY_USAGE_V03,
): VerdictV03 {
  const deny = (code: DenyCodeV03, reason: string): VerdictV03 => ({ decision: "deny", code, reason });

  const problems = validateMandateV03(mandate);
  if (problems.length) return deny("invalid", `mandate ${mandate.id} is malformed: ${problems.join("; ")}`);
  if (!req || typeof req.action !== "string") return deny("invalid", "request has no action");
  if (!validIso(req.at)) return deny("invalid", "request time is missing or not a valid time");
  if (req.amount !== undefined && !isValidMoney(req.amount)) {
    return deny("invalid", "amount must be a non-negative integer in minor units with a currency code");
  }
  if ((MONEY_ACTIONS as readonly string[]).includes(req.action) && req.amount === undefined) {
    return deny("invalid", `${req.action} needs an amount`);
  }
  if (req.action === "decision.make" && req.tier === undefined) return deny("invalid", "decision.make needs a decision tier");
  if (req.action === "pricing.change" && req.relative_change === undefined) return deny("invalid", "pricing.change needs the relative change");
  if (req.action === "canary.deploy" && req.traffic_share_bps === undefined) {
    return deny("invalid", "canary.deploy needs traffic_share_bps");
  }
  if (req.tier !== undefined && !TIERS.includes(req.tier)) return deny("invalid", `unknown decision tier ${String(req.tier)}`);
  if (req.relative_change !== undefined && !Number.isFinite(req.relative_change)) {
    return deny("invalid", "relative change must be a finite number");
  }
  if (req.traffic_share_bps !== undefined && (!nonNegInt(req.traffic_share_bps) || req.traffic_share_bps > 10_000)) {
    return deny("invalid", "traffic_share_bps must be an integer in 0..10000");
  }
  if (req.exposed_subjects !== undefined && !nonNegInt(req.exposed_subjects)) {
    return deny("invalid", "exposed_subjects must be a non-negative integer");
  }
  if (req.privacy_epsilon_micros !== undefined && !nonNegInt(req.privacy_epsilon_micros)) {
    return deny("invalid", "privacy_epsilon_micros must be a non-negative integer");
  }
  if (req.cohort_k !== undefined && !nonNegInt(req.cohort_k)) {
    return deny("invalid", "cohort_k must be a non-negative integer");
  }
  if (req.counterparty !== undefined) {
    const cp = req.counterparty;
    if (
      !(Number.isInteger(cp.level) && cp.level >= 0 && cp.level <= 5) ||
      !GRADES.includes(cp.integrity) ||
      !ASSURANCE_LIST.includes(cp.assurance)
    ) {
      return deny("invalid", "counterparty profile is malformed");
    }
  }

  if (mandate.revoked) return deny("revoked", "mandate revoked");
  const atMs = Date.parse(req.at);
  if (atMs < Date.parse(mandate.issued_at) || atMs > Date.parse(mandate.expires_at)) {
    return deny("validity", "outside mandate validity window");
  }
  const picked = selectScopeV03(mandate, req);
  if (!("scope" in picked)) return deny(picked.code, picked.reason);
  const scope = picked.scope;
  if (req.tier === "charter") return deny("charter", "charter-tier decisions are reserved to the accountable human");

  const hasMoneyConstraint =
    scope.limits?.per_action || scope.limits?.per_day || scope.limits?.per_month || scope.require_approval_over;
  if (hasMoneyConstraint && req.amount === undefined) {
    return deny("invalid", `${req.action} is limited by amount here; the request must include one`);
  }
  if (scope.tier_max && req.tier === undefined) {
    return deny("invalid", `${req.action} is limited by decision tier here; the request must include one`);
  }
  if (scope.max_relative_change !== undefined && req.relative_change === undefined) {
    return deny("invalid", `${req.action} is limited by relative change here; the request must include it`);
  }

  // Non-monetary exposure checks (fail closed on missing request fields).
  const ex = scope.exposure_limits;
  const usage = typeof usageSource === "function" ? usageSource(scope) : usageSource;
  if (ex) {
    if (ex.min_cohort_k !== undefined) {
      if (req.cohort_k === undefined) {
        return deny("invalid", `${req.action} requires cohort_k to check min_cohort_k (${ex.min_cohort_k})`);
      }
      if (req.cohort_k < ex.min_cohort_k) {
        return deny("k_anonymity", `cohort size ${req.cohort_k} below min_cohort_k ${ex.min_cohort_k}`);
      }
    }
    if (ex.require_fidelity_tier !== undefined) {
      const mf = req.model_fidelity;
      if (!mf || mf.kind !== "verified-model-fidelity") {
        return deny("fidelity", `scope requires verified zhc.model_fidelity >= ${ex.require_fidelity_tier}`);
      }
      if (!validIso(mf.expires_at) || Date.parse(mf.expires_at) <= atMs) {
        return deny("fidelity", "zhc.model_fidelity attestation has expired");
      }
      if (req.model_id !== undefined && mf.model_id !== req.model_id) {
        return deny("fidelity", `fidelity certificate is for model ${mf.model_id}, not ${req.model_id}`);
      }
      if (req.segment_id !== undefined && mf.segment_id !== req.segment_id) {
        return deny("fidelity", `fidelity certificate is for segment ${mf.segment_id}, not ${req.segment_id}`);
      }
      const liveK = req.cohort_k ?? mf.cohort_k_verified;
      if (liveK < mf.min_k_threshold) {
        return deny("fidelity", `live cohort size ${liveK} fell below certificate min_k_threshold ${mf.min_k_threshold}`);
      }
      if (FIDELITY_RANK[mf.fidelity_tier] < FIDELITY_RANK[ex.require_fidelity_tier]) {
        return deny("fidelity", `model fidelity ${mf.fidelity_tier} below required ${ex.require_fidelity_tier}`);
      }
    }
    if (ex.traffic_share_bps !== undefined) {
      if (req.traffic_share_bps === undefined) {
        return deny("invalid", `${req.action} is limited by traffic_share_bps here; request must include traffic_share_bps`);
      }
      if (usage.active_traffic_bps + req.traffic_share_bps > ex.traffic_share_bps) {
        return deny(
          "exposure",
          `traffic exposure ${usage.active_traffic_bps + req.traffic_share_bps} bps exceeds cap ${ex.traffic_share_bps} bps`,
        );
      }
    }
    if (ex.max_exposed_subjects !== undefined) {
      if (req.exposed_subjects === undefined) {
        return deny("invalid", `${req.action} is limited by max_exposed_subjects here; request must include exposed_subjects`);
      }
      if (
        req.exposed_subjects > ex.max_exposed_subjects ||
        usage.day_exposed_subjects + req.exposed_subjects > ex.max_exposed_subjects
      ) {
        return deny(
          "exposure",
          `exposed subjects ${usage.day_exposed_subjects + req.exposed_subjects} exceeds cap ${ex.max_exposed_subjects}`,
        );
      }
    }
    if (ex.privacy_epsilon_micros !== undefined) {
      if (req.privacy_epsilon_micros === undefined) {
        return deny("invalid", `${req.action} is limited by privacy_epsilon_micros; request must include privacy_epsilon_micros`);
      }
      if (usage.consumed_privacy_epsilon_micros + req.privacy_epsilon_micros > ex.privacy_epsilon_micros) {
        return deny(
          "exposure",
          `privacy budget exhausted (${usage.consumed_privacy_epsilon_micros + req.privacy_epsilon_micros} > ${ex.privacy_epsilon_micros} micros)`,
        );
      }
    }
  }

  // Unit-economic & cooldown guardrails.
  if (scope.economic_guardrails) {
    const econ = evaluateEconomicGuardrails(scope.economic_guardrails, {
      at: req.at,
      proposed_price: req.proposed_price ?? req.amount,
      catalog_unit_cogs: req.catalog_unit_cogs,
      prospect_free_units_used: req.prospect_free_units_used,
      last_action_at: req.last_action_at,
      observations_since_last: req.observations_since_last,
    });
    if (econ.decision === "deny") return deny(econ.code, econ.reason);
  }

  if (
    scope.max_relative_change !== undefined &&
    req.relative_change !== undefined &&
    Math.abs(req.relative_change) > scope.max_relative_change
  ) {
    return deny("change", `change ${Math.round(req.relative_change * 100)}% exceeds ±${Math.round(scope.max_relative_change * 100)}%`);
  }

  if (scope.counterparty) {
    const c = scope.counterparty;
    const cp = req.counterparty;
    if (!cp) return deny("counterparty", "scope requires a counterparty check but none was supplied");
    if (c.min_level !== undefined && cp.level < c.min_level) {
      return deny("counterparty", `counterparty ZH${cp.level} below ZH${c.min_level}`);
    }
    if (c.min_integrity && (cp.integrity === "U" || GRADES.indexOf(cp.integrity) > GRADES.indexOf(c.min_integrity))) {
      return deny("counterparty", `counterparty integrity ${cp.integrity} below ${c.min_integrity}`);
    }
    if (c.min_assurance && ASSURANCE_LIST.indexOf(cp.assurance) < ASSURANCE_LIST.indexOf(c.min_assurance)) {
      return deny("counterparty", `counterparty assurance ${cp.assurance} below ${c.min_assurance}`);
    }
  }

  const amt = req.amount;
  if (amt) {
    const l = scope.limits ?? {};
    const dayUsed = (usage.day[amt.currency] ?? 0) + amt.amount;
    const monthUsed = (usage.month[amt.currency] ?? 0) + amt.amount;
    if (l.per_day && (l.per_day.currency !== amt.currency || dayUsed > l.per_day.amount)) return deny("limit", "daily limit reached");
    if (l.per_month && (l.per_month.currency !== amt.currency || monthUsed > l.per_month.amount)) return deny("limit", "monthly limit reached");
    if (l.per_action && overMoney(amt, l.per_action)) return deny("limit", "per-action limit exceeded");
  }

  if (req.tier && scope.tier_max && TIERS.indexOf(req.tier) > TIERS.indexOf(scope.tier_max)) {
    return {
      decision: "require_approval",
      scope,
      reason: `${req.tier} decision exceeds tier_max ${scope.tier_max}`,
      escalate_to: mandate.escalation.to,
    };
  }
  if (amt && scope.require_approval_over && overMoney(amt, scope.require_approval_over)) {
    return {
      decision: "require_approval",
      scope,
      reason: `amount over ${scope.require_approval_over.amount} ${scope.require_approval_over.currency}`,
      escalate_to: mandate.escalation.to,
    };
  }
  return { decision: "allow", scope };
}

export function evaluateChainV03(
  chain: MandateV03[],
  req: ActionRequestV03,
  usageOf: (mandateId: string, scope: MandateScopeV03) => UsageLedgerV03 = () => EMPTY_USAGE_V03,
): VerdictV03 {
  if (!chain.length) return { decision: "deny", code: "invalid", reason: "no mandate" };
  const root = chain[chain.length - 1]!;
  if (root.parent !== undefined) {
    return {
      decision: "deny",
      code: "invalid",
      reason: `incomplete delegation chain: ${root.id} was delegated from ${root.parent}, which wasn't supplied`,
    };
  }
  const revoked = chain.find((m) => m.revoked);
  if (revoked) {
    return {
      decision: "deny",
      code: "revoked",
      reason: revoked === chain[0] ? "mandate revoked" : `${revoked.id} was revoked, and everything delegated from it with it`,
    };
  }
  for (let i = 0; i + 1 < chain.length; i++) {
    const link = isAttenuationOfV03(chain[i]!, chain[i + 1]!);
    if (!link.ok) {
      return { decision: "deny", code: "invalid", reason: `delegation chain broken at ${chain[i]!.id}: ${link.problems.join("; ")}` };
    }
  }
  let approval: VerdictV03 | undefined;
  let leaf: VerdictV03 | undefined;
  for (const m of chain) {
    const v = evaluateV03(m, req, (scope) => usageOf(m.id, scope));
    if (v.decision === "deny") return { ...v, reason: m === chain[0] ? v.reason : `${m.id}: ${v.reason}` };
    if (v.decision === "require_approval" && !approval) approval = v;
    if (!leaf) leaf = v;
  }
  return approval ?? leaf!;
}

export interface ReservationV03 {
  id: string;
  mandates: string[];
  scopes: string[];
  amount?: Money;
  traffic_share_bps?: number;
  exposed_subjects?: number;
  privacy_epsilon_micros?: number;
  at: string;
  /** `closed` releases concurrent traffic gauges when a canary finishes while retaining spent money and privacy epsilon. */
  state: "held" | "committed" | "closed" | "released";
}

export class ExposureBookV03 {
  #res = new Map<string, ReservationV03>();
  #supersedes = new Map<string, string>();

  constructor(reservations: ReservationV03[] = [], mandates: Pick<MandateV03, "id" | "supersedes">[] = []) {
    for (const r of reservations) this.#res.set(r.id, { ...r, scopes: [...r.scopes] });
    for (const m of mandates) this.learn(m);
  }

  learn(m: Pick<MandateV03, "id" | "supersedes">): void {
    if (m.supersedes && m.supersedes !== m.id) this.#supersedes.set(m.id, m.supersedes);
  }

  lineage(mandateId: string): string[] {
    const out: string[] = [];
    for (let id: string | undefined = mandateId; id !== undefined && !out.includes(id); id = this.#supersedes.get(id)) {
      out.push(id);
    }
    return out;
  }

  usage(mandateId: string, at: string, scope?: string): UsageLedgerV03 {
    const iso = new Date(at).toISOString();
    const day = iso.slice(0, 10);
    const month = iso.slice(0, 7);
    const grant = new Set(this.lineage(mandateId));
    const out: UsageLedgerV03 = {
      day: {},
      month: {},
      active_traffic_bps: 0,
      day_exposed_subjects: 0,
      consumed_privacy_epsilon_micros: 0,
    };

    for (const r of this.#res.values()) {
      if (r.state === "released") continue;
      const i = r.mandates.findIndex((m) => grant.has(m));
      if (i < 0) continue;
      if (scope !== undefined && r.scopes[i] !== undefined && r.scopes[i] !== scope) continue;

      const rIso = new Date(r.at).toISOString();
      if (r.amount) {
        if (rIso.slice(0, 7) === month) out.month[r.amount.currency] = (out.month[r.amount.currency] ?? 0) + r.amount.amount;
        if (rIso.slice(0, 10) === day) out.day[r.amount.currency] = (out.day[r.amount.currency] ?? 0) + r.amount.amount;
      }
      // Traffic share is an active concurrent gauge: only held or committed (not closed) count.
      if ((r.state === "held" || r.state === "committed") && r.traffic_share_bps) {
        out.active_traffic_bps += r.traffic_share_bps;
      }
      if (r.exposed_subjects && rIso.slice(0, 10) === day) {
        out.day_exposed_subjects += r.exposed_subjects;
      }
      // Differential privacy budget is strictly monotonic across the grant & supersedes lineage (never resets daily/monthly or on close).
      if (r.privacy_epsilon_micros) {
        out.consumed_privacy_epsilon_micros += r.privacy_epsilon_micros;
      }
    }
    return out;
  }

  reserve(
    chain: MandateV03[],
    req: ActionRequestV03,
    opts: { id: string; approved?: boolean; approvedBy?: "human" | "timeout"; escalatedAt?: string },
  ): { verdict: VerdictV03; held: boolean } {
    if (this.#res.has(opts.id)) throw new Error(`reservation ${opts.id} already exists`);
    for (const m of chain) this.learn(m);
    const verdict = evaluateChainV03(chain, req, (id, sc) =>
      validIso(req.at) ? this.usage(id, req.at, scopeKeyV03(sc)) : EMPTY_USAGE_V03,
    );
    const by = opts.approvedBy ?? (opts.approved === true ? "human" : undefined);
    const waitedMs =
      validIso(opts.escalatedAt) && validIso(req.at) ? Date.parse(req.at) - Date.parse(opts.escalatedAt) : -1;
    const timedOut =
      by === "timeout" &&
      chain.every((m) => m.escalation?.on_timeout === "allow") &&
      waitedMs >= Math.max(...chain.map((m) => m.escalation?.timeout_s ?? Infinity)) * 1000;
    const permitted = verdict.decision === "allow" || (verdict.decision === "require_approval" && (by === "human" || timedOut));
    if (!permitted) return { verdict, held: false };

    const tracksExposure =
      req.amount !== undefined ||
      req.traffic_share_bps !== undefined ||
      req.exposed_subjects !== undefined ||
      req.privacy_epsilon_micros !== undefined;

    if (tracksExposure) {
      const scopes = chain.map((m) => {
        const picked = selectScopeV03(m, req);
        return "scope" in picked ? scopeKeyV03(picked.scope) : "";
      });
      this.#res.set(opts.id, {
        id: opts.id,
        mandates: chain.map((m) => m.id),
        scopes,
        amount: req.amount ? { ...req.amount } : undefined,
        traffic_share_bps: req.traffic_share_bps,
        exposed_subjects: req.exposed_subjects,
        privacy_epsilon_micros: req.privacy_epsilon_micros,
        at: req.at,
        state: "held",
      });
    }
    return { verdict, held: true };
  }

  commit(id: string): void {
    const r = this.#res.get(id);
    if (r && r.state === "held") r.state = "committed";
  }

  /** Ends an active canary rollout, freeing `active_traffic_bps` while preserving committed privacy/spend history. */
  closeCanary(id: string): void {
    const r = this.#res.get(id);
    if (r && (r.state === "committed" || r.state === "held")) r.state = "closed";
  }

  release(id: string): void {
    const r = this.#res.get(id);
    if (r && r.state === "held") r.state = "released";
  }

  list(): ReservationV03[] {
    return [...this.#res.values()].map((r) => ({ ...r, scopes: [...r.scopes] }));
  }
}

function holdsCondition(cond: ProgressionCondition, bag: Record<string, number | string | null> | undefined): boolean {
  if (!bag) return false;
  const v = bag[cond.metric];
  if (v === null || v === undefined) return false;
  const { op, value } = cond;
  if (cond.metric === "integrity" && typeof v === "string" && typeof value === "string") {
    if (v === "U") return false;
    const rv = GRADES.indexOf(v as IntegrityGrade);
    const rt = GRADES.indexOf(value as IntegrityGrade);
    return op === "==" ? rv === rt : op === ">=" ? rv <= rt : rv >= rt;
  }
  if (cond.metric === "fidelity_tier" && typeof v === "string" && typeof value === "string") {
    if (!(v in FIDELITY_RANK) || !(value in FIDELITY_RANK)) return false;
    const rv = FIDELITY_RANK[v as FidelityTier];
    const rt = FIDELITY_RANK[value as FidelityTier];
    return op === "==" ? rv === rt : op === ">=" ? rv >= rt : rv <= rt;
  }
  return op === ">=" ? Number(v) >= Number(value) : op === "<=" ? Number(v) <= Number(value) : v === value;
}

function bagForSource(
  source: ProgressionSource,
  facts: ProgressionFacts & { attestation?: AttestedFacts },
  atMs: number,
): Record<string, number | string | null> | undefined {
  if (source === "attestation") {
    const a = facts.attestation;
    return a?.kind === "verified-attestation" && Date.parse(a.expires_at) > atMs ? a.values : undefined;
  }
  if (source === "processor") return facts.processor;
  return facts.self;
}

export function applyProgressionV03(
  mandate: MandateV03,
  facts: ProgressionFacts,
  at: string,
): {
  mandate: MandateV03;
  fired: ProgressionRuleV03[];
  refused: { rule: ProgressionRuleV03; reason: string; proposed: MandateScopeV03 }[];
} {
  const atMs = Date.parse(at);
  if (!Number.isFinite(atMs)) throw new Error("applyProgressionV03 needs a valid time");
  const fired: ProgressionRuleV03[] = [];
  const refused: { rule: ProgressionRuleV03; reason: string; proposed: MandateScopeV03 }[] = [];
  const scopes = mandate.scopes.map((s) => ({ ...s }));

  for (const rule of mandate.progression ?? []) {
    const conds = Array.isArray(rule.when) ? rule.when : [rule.when];
    if (!conds.length || !conds.every((c) => c && holdsCondition(c, bagForSource(c.source ?? "self", facts, atMs)))) {
      continue;
    }
    const i = scopes.findIndex((s) => s.action === rule.then.action && s.domain === rule.then.domain);
    if (i < 0) continue;
    const cur = scopes[i]!;
    const next: MandateScopeV03 = { ...cur, ...rule.then.set };
    if (cur.limits || rule.then.set.limits) next.limits = { ...cur.limits, ...rule.then.set.limits };
    if (cur.exposure_limits || rule.then.set.exposure_limits) {
      next.exposure_limits = { ...cur.exposure_limits, ...rule.then.set.exposure_limits };
    }
    if (cur.economic_guardrails || rule.then.set.economic_guardrails) {
      next.economic_guardrails = { ...cur.economic_guardrails, ...rule.then.set.economic_guardrails };
    }

    if ("action" in rule.then.set || "domain" in rule.then.set) {
      refused.push({ rule, reason: "a progression rule may not change a scope's action or area", proposed: next });
      continue;
    }
    const candidate: MandateV03 = { ...mandate, scopes: scopes.map((s, k) => (k === i ? next : s)) };
    const problems = validateMandateV03(candidate);
    if (problems.length) {
      refused.push({ rule, reason: `the change would leave the mandate malformed: ${problems.join("; ")}`, proposed: next });
      continue;
    }

    const widens = scopeWideningProblemsV03(next, cur).length > 0;
    const narrows = scopeWideningProblemsV03(cur, next).length > 0;

    if (rule.effect === "widen") {
      if (narrows) {
        if (widens) refused.push({ rule, reason: "a widening rule may not also narrow", proposed: next });
        continue;
      }
      if (!widens) continue;
    }
    if (rule.effect === "narrow") {
      if (widens) {
        refused.push({ rule, reason: "a narrowing rule may not widen", proposed: next });
        continue;
      }
      if (!narrows) continue;
    }

    const selfSourced = conds.some((c) => (c.source ?? "self") === "self");
    if (selfSourced && widens) {
      refused.push({
        rule,
        reason: "a rule based on the company's own figures may only narrow authority; external processor or attestation facts are required to widen",
        proposed: next,
      });
      continue;
    }

    scopes[i] = next;
    fired.push(rule);
  }

  return { mandate: { ...mandate, scopes }, fired, refused };
}

// ---------------------------------------------------------------------------
// 7. Corporate Authority Provenance (spec/v0.3/AUTHORITY.md)
// ---------------------------------------------------------------------------

export interface ProvenancePolicy {
  min_entity_assurance?: EntityAssurance;
  allowed_evidence_types?: AuthorityEvidenceType[];
}

export type ProvenanceResult = { ok: true } | { ok: false; reason: string };

export function verifyAuthorityProvenance(
  chain: (Mandate | MandateV03)[],
  source: AuthoritySource,
  policy?: ProvenancePolicy,
): ProvenanceResult {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { ok: false, reason: "mandate chain is empty" };
  }
  if (!source || typeof source.holder !== "string" || !source.holder || !(source.entity_assurance in ENTITY_ASSURANCE_RANK)) {
    return { ok: false, reason: "malformed authority source" };
  }
  if (source.revoked) return { ok: false, reason: "authority source is revoked" };

  if (policy?.min_entity_assurance) {
    if (ENTITY_ASSURANCE_RANK[source.entity_assurance] < ENTITY_ASSURANCE_RANK[policy.min_entity_assurance]) {
      return { ok: false, reason: `entity assurance ${source.entity_assurance} below ${policy.min_entity_assurance}` };
    }
  }
  if (policy?.allowed_evidence_types && !policy.allowed_evidence_types.includes(source.evidence_type)) {
    return { ok: false, reason: `authority evidence ${source.evidence_type} not permitted by policy` };
  }

  const root = chain[0] as MandateV03;
  const rootProblems = validateMandateV03(root);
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
    const parent = chain[i - 1] as MandateV03;
    const child = chain[i] as MandateV03;
    if (child.revoked) return { ok: false, reason: `mandate ${child.id} is revoked` };
    const att = isAttenuationOfV03(child, parent);
    if (!att.ok) return { ok: false, reason: `link ${i} (${child.id}): ${att.problems.join("; ")}` };
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// 8. Typed Attestation `claims[]` & `zhc.model_fidelity` (PROTOCOL.md §6)
// ---------------------------------------------------------------------------

export interface ProfileClaimV03 {
  type: "zhc.profile";
  profile: string;
  method: "zhc-score/0.3.0";
  sampling: {
    processor_events_checked: number;
    obligation_acks_checked: number;
    support_inbox_sampled: number;
    discrepancies_found: number;
  };
}

export interface RuntimeClaimV03 {
  type: "zhc.runtime";
  qualifies: true;
  period: { start: string; end: string; hours: number };
  service_envelope: { domains: string[]; closed_obligations: number };
  demand_coverage_ratio: number;
  accepted_outcome_rate: number;
}

export interface CapacityClaimV03 {
  type: "zhc.capacity";
  kind: CapacityCoverage["kind"];
  provider: string;
  verified_amount: Money;
  unencumbered: true;
}

export interface OutcomeClaimV03 {
  type: "zhc.outcome";
  metric: string;
  window: { from: string; to: string };
  created: Money;
  ai_spend: Money;
  net_created_amount: number;
  guardrails_held: true;
}

export interface ModelFidelityClaimV03 {
  type: "zhc.model_fidelity";
  model_id: string;
  segment_id: string;
  cohort_k_verified: number;
  min_k_threshold: number;
  metric: { id: string; version: string; higher_is_better: boolean };
  heldout_set_sha256: string;
  training_data_cutoff: string;
  temporal_cutoff: string;
  evaluation_attempts_on_holdout: number;
  scores: {
    model: number;
    non_llm_baseline_b1: number;
    real_data_ceiling?: number;
    pre_registered_floor?: number;
    /** 95% CI on paired improvement over B1 (positive = model beats B1), multiplicity-adjusted. */
    paired_diff_ci95: [number, number];
    swap_control_partial_corr?: number;
  };
  privacy_checks: {
    regurgitation_max_lcs_tokens: number;
    dp_epsilon_per_query_micros?: number;
  };
  resolved_g2_canaries?: number;
  canary_agreement_rate?: number;
  fidelity_tier: FidelityTier;
  allowed_uses: string[];
}

export type AttestationClaimV03 =
  | ProfileClaimV03
  | RuntimeClaimV03
  | CapacityClaimV03
  | OutcomeClaimV03
  | ModelFidelityClaimV03;

export interface AttestationPayloadV03 {
  type: "ZHAttestation";
  spec: "0.3";
  method?: string;
  issuer: string;
  kid?: string;
  subject: string;
  evidence?: { head: string; events: number; from: string; to: string };
  manifest_sha256?: string;
  independence?: { common_control: boolean; fee_depends_on_outcome: boolean; note?: string };
  claims: AttestationClaimV03[];
  issued_at: string;
  expires_at: string;
}

/**
 * Deterministically computes the maximum `zhc.model_fidelity` tier (`F0..F3`) supported by the
 * statistical, privacy, swap-control, temporal-cutoff, and canary numbers in a claim.
 */
export function computeModelFidelityTier(
  c: Omit<ModelFidelityClaimV03, "type" | "fidelity_tier" | "allowed_uses">,
): { tier: FidelityTier; reasons: string[] } {
  const reasons: string[] = [];
  if (!posInt(c.min_k_threshold)) {
    return { tier: "F0", reasons: ["min_k_threshold must be an integer >= 1"] };
  }
  if (!nonNegInt(c.cohort_k_verified) || c.cohort_k_verified < c.min_k_threshold) {
    reasons.push(`cohort_k_verified (${c.cohort_k_verified}) < min_k_threshold (${c.min_k_threshold})`);
  }
  if (!HEX64_RE.test(c.heldout_set_sha256)) {
    reasons.push("heldout_set_sha256 must be a 64-character lowercase SHA-256 hex digest");
  }
  if (!validIso(c.training_data_cutoff) || !validIso(c.temporal_cutoff)) {
    reasons.push("training_data_cutoff and temporal_cutoff must be valid ISO-8601 timestamps");
  } else if (Date.parse(c.training_data_cutoff) >= Date.parse(c.temporal_cutoff)) {
    reasons.push("training_data_cutoff must strictly precede temporal_cutoff");
  }
  if (!posInt(c.evaluation_attempts_on_holdout)) {
    reasons.push("evaluation_attempts_on_holdout must be an integer >= 1");
  }
  if (
    !c.privacy_checks ||
    !nonNegInt(c.privacy_checks.regurgitation_max_lcs_tokens) ||
    c.privacy_checks.regurgitation_max_lcs_tokens >= 8
  ) {
    reasons.push("regurgitation_max_lcs_tokens must be < 8");
  }
  const ci = c.scores?.paired_diff_ci95;
  if (
    !c.scores ||
    typeof c.scores.model !== "number" ||
    !Number.isFinite(c.scores.model) ||
    typeof c.scores.non_llm_baseline_b1 !== "number" ||
    !Number.isFinite(c.scores.non_llm_baseline_b1) ||
    !Array.isArray(ci) ||
    ci.length !== 2 ||
    !Number.isFinite(ci[0]) ||
    !Number.isFinite(ci[1]) ||
    ci[0] > ci[1]
  ) {
    reasons.push("malformed scores or paired_diff_ci95");
    return { tier: "F0", reasons };
  }

  const hib = c.metric?.higher_is_better !== false;
  const rawImprovement = hib
    ? c.scores.model - c.scores.non_llm_baseline_b1
    : c.scores.non_llm_baseline_b1 - c.scores.model;
  if (rawImprovement <= 0 || ci[0] <= 0) {
    reasons.push("model does not beat non_llm_baseline_b1 at 95% confidence (paired_diff_ci95[0] <= 0)");
  }
  if (reasons.length > 0) return { tier: "F0", reasons };

  // F1 achieved; check F2 gates (two-sided swap control + 75% ceiling gap or pre-registered floor).
  const swap = c.scores.swap_control_partial_corr;
  const swapPasses = typeof swap === "number" && Number.isFinite(swap) && Math.abs(swap) <= 0.05;

  let calibrationPasses = false;
  if (c.scores.real_data_ceiling !== undefined) {
    const ceilGap = hib
      ? c.scores.real_data_ceiling - c.scores.non_llm_baseline_b1
      : c.scores.non_llm_baseline_b1 - c.scores.real_data_ceiling;
    calibrationPasses = Number.isFinite(ceilGap) && ceilGap > 0 && rawImprovement >= 0.75 * ceilGap;
  } else if (c.scores.pre_registered_floor !== undefined && Number.isFinite(c.scores.pre_registered_floor)) {
    calibrationPasses = hib
      ? c.scores.model >= c.scores.pre_registered_floor
      : c.scores.model <= c.scores.pre_registered_floor;
  }

  if (!swapPasses || !calibrationPasses) {
    const f2Misses: string[] = [];
    if (!swapPasses) f2Misses.push("|swap_control_partial_corr| must be <= 0.05 for F2");
    if (!calibrationPasses) f2Misses.push("75% real_data_ceiling gap or pre_registered_floor not met for F2");
    return { tier: "F1", reasons: f2Misses };
  }

  // F2 achieved; check F3 live canary validation gate.
  const canaries = c.resolved_g2_canaries ?? 0;
  const agreement = c.canary_agreement_rate ?? 0;
  if (nonNegInt(canaries) && canaries >= 5 && Number.isFinite(agreement) && agreement >= 0.8) {
    return { tier: "F3", reasons: [] };
  }
  return { tier: "F2", reasons: ["< 5 resolved G2 canaries at >= 80% lift agreement for F3"] };
}

export function validateAttestationClaimsV03(
  p: AttestationPayloadV03,
  opts?: {
    now?: string;
    maxSkewSeconds?: number;
    /** Prior temporal_cutoff per `${model_id}|${segment_id}` to reject stale holdout reuse on recertification. */
    priorTemporalCutoffs?: Record<string, string>;
  },
): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (!p || p.type !== "ZHAttestation" || p.spec !== "0.3") {
    return { ok: false, problems: ["not a v0.3 ZHAttestation payload"] };
  }
  if (!p.issuer || !p.subject) problems.push("issuer and subject are required");
  if (p.issuer === p.subject) problems.push("self-attestation is prohibited");
  if (!p.independence || p.independence.common_control !== false || p.independence.fee_depends_on_outcome !== false) {
    problems.push("validator independence (common_control: false, fee_depends_on_outcome: false) is required");
  }
  if (!validIso(p.issued_at) || !validIso(p.expires_at)) {
    problems.push("issued_at and expires_at must be valid ISO-8601 timestamps");
  } else {
    const issued = Date.parse(p.issued_at);
    const expires = Date.parse(p.expires_at);
    if (expires <= issued) problems.push("expires_at must be after issued_at");
    if (expires - issued > THRESHOLDS.attestation_ttl_days * DAY_MS) {
      problems.push(`validity exceeds ${THRESHOLDS.attestation_ttl_days}-day maximum`);
    }
    if (opts?.now !== undefined) {
      const now = Date.parse(opts.now);
      const skew = (opts.maxSkewSeconds ?? 300) * 1000;
      if (!Number.isFinite(now)) problems.push("invalid verification time opts.now");
      else {
        if (issued > now + skew) problems.push("attestation issued in the future");
        if (now >= expires) problems.push("attestation has expired");
      }
    }
  }

  if (!Array.isArray(p.claims) || p.claims.length === 0) {
    problems.push("claims[] must contain at least one claim");
    return { ok: false, problems };
  }

  for (const [idx, claim] of p.claims.entries()) {
    if (!claim || typeof claim !== "object" || !("type" in claim)) {
      problems.push(`claims[${idx}] is malformed`);
      continue;
    }
    switch (claim.type) {
      case "zhc.profile": {
        if (claim.method !== METHOD_VERSION_V03) problems.push(`claims[${idx}] method must be ${METHOD_VERSION_V03}`);
        if (!claim.profile.startsWith("zh0.3.0/") || !claim.profile.endsWith("/attested")) {
          problems.push(`claims[${idx}] profile must be an attested zh0.3.0 compact profile id`);
        }
        const s = claim.sampling;
        if (
          !s ||
          !nonNegInt(s.processor_events_checked) ||
          !nonNegInt(s.obligation_acks_checked) ||
          !nonNegInt(s.support_inbox_sampled) ||
          s.discrepancies_found !== 0
        ) {
          problems.push(`claims[${idx}] sampling requires non-negative audit counts and discrepancies_found === 0`);
        }
        break;
      }
      case "zhc.runtime": {
        if (
          claim.qualifies !== true ||
          !claim.period ||
          !(claim.period.hours >= 168) ||
          !claim.service_envelope ||
          claim.service_envelope.closed_obligations < 50 ||
          claim.demand_coverage_ratio < 0.95 ||
          claim.accepted_outcome_rate < 0.95
        ) {
          problems.push(`claims[${idx}] zhc.runtime does not satisfy ZeroHumanRuntime thresholds`);
        }
        break;
      }
      case "zhc.capacity": {
        if (!COVERAGE_KINDS.includes(claim.kind) || !isValidMoney(claim.verified_amount) || claim.unencumbered !== true) {
          problems.push(`claims[${idx}] zhc.capacity requires valid kind, verified_amount, and unencumbered === true`);
        }
        break;
      }
      case "zhc.outcome": {
        if (
          !isValidMoney(claim.created) ||
          !isValidMoney(claim.ai_spend) ||
          claim.created.currency !== claim.ai_spend.currency ||
          claim.net_created_amount !== claim.created.amount - claim.ai_spend.amount ||
          claim.guardrails_held !== true
        ) {
          problems.push(`claims[${idx}] zhc.outcome has inconsistent net_created_amount or breached guardrails`);
        }
        break;
      }
      case "zhc.model_fidelity": {
        const computed = computeModelFidelityTier(claim);
        if (FIDELITY_RANK[claim.fidelity_tier] > FIDELITY_RANK[computed.tier]) {
          problems.push(
            `claims[${idx}] claims ${claim.fidelity_tier} but numbers support at most ${computed.tier} (${computed.reasons.join("; ")})`,
          );
        }
        if (
          claim.fidelity_tier === "F0" &&
          (claim.allowed_uses.length !== 1 || claim.allowed_uses[0] !== "internal_sandbox_only")
        ) {
          problems.push(`claims[${idx}] F0 model fidelity may only authorize ["internal_sandbox_only"]`);
        }
        const priorKey = `${claim.model_id}|${claim.segment_id}`;
        const priorCutoff = opts?.priorTemporalCutoffs?.[priorKey];
        if (priorCutoff && validIso(priorCutoff) && validIso(claim.temporal_cutoff)) {
          const advanced = Date.parse(claim.temporal_cutoff) > Date.parse(priorCutoff);
          const freshCanaries = claim.fidelity_tier === "F3" && (claim.resolved_g2_canaries ?? 0) >= 5;
          if (!advanced && !freshCanaries) {
            problems.push(`claims[${idx}] recertification reuses stale temporal_cutoff (${claim.temporal_cutoff} <= ${priorCutoff})`);
          }
        }
        break;
      }
      default:
        problems.push(`claims[${idx}] has unknown claim type`);
    }
  }

  return { ok: problems.length === 0, problems };
}

/**
 * Extracts a trusted `FidelityFact` for `evaluateV03()` from an attestation whose Ed25519 signature
 * has already been verified against the issuer's `validator_keys`.
 */
export function extractFidelityFact(
  payload: AttestationPayloadV03,
  opts: { signatureVerified: boolean; subject: string; model_id: string; segment_id: string; now: string },
): FidelityFact | undefined {
  if (!opts.signatureVerified || payload.subject !== opts.subject) return undefined;
  const check = validateAttestationClaimsV03(payload, { now: opts.now });
  if (!check.ok) return undefined;
  const claim = payload.claims.find(
    (c): c is ModelFidelityClaimV03 =>
      c.type === "zhc.model_fidelity" && c.model_id === opts.model_id && c.segment_id === opts.segment_id,
  );
  if (!claim) return undefined;
  return {
    kind: "verified-model-fidelity",
    issuer: payload.issuer,
    subject: payload.subject,
    model_id: claim.model_id,
    segment_id: claim.segment_id,
    fidelity_tier: claim.fidelity_tier,
    cohort_k_verified: claim.cohort_k_verified,
    min_k_threshold: claim.min_k_threshold,
    expires_at: payload.expires_at,
  };
}

// ---------------------------------------------------------------------------
// 9. Evidence v0.3 & `scoreV03()` (`zhc-score/0.3.0`, spec/v0.3/MODEL.md)
// ---------------------------------------------------------------------------

export type ProvenanceKind = "agent" | "governance" | "processor" | "counterparty" | "validator";

export interface EventProvenance {
  kind: ProvenanceKind;
  recorder: string;
  external_ref?: {
    provider: string;
    object_id: string;
    payload_sha256: string;
  };
}

export interface CounterpartyProof {
  manifest_uri: string;
  manifest_sha256: string;
  head_sha256?: string;
  attestation_sha256?: string;
  verified_level?: ZHLevel;
  checked_at: string;
}

export interface QuarantineReplay {
  episodes_tested: number;
  baseline_loss: number;
  candidate_loss: number;
  rollback_id: string;
}

interface EventBaseV03 {
  v: "0.3";
  id: string;
  ts: string;
  company: string;
  agent?: string;
  domain?: string;
  mandate?: string;
  provenance: EventProvenance;
  prev?: string;
  hash?: string;
}

export type ZHCEventV03 =
  | (EventBaseV03 & {
      type: "task.completed";
      actor: Actor;
      touch: "none" | "batch_review" | "item_review" | "approval";
      exception?: boolean;
      exception_handled_by?: Actor;
      cross_domain?: boolean;
      routed_by?: Actor;
      handoff_from?: string;
      rework_of?: string;
    })
  | (EventBaseV03 & {
      type: "decision.made";
      outcome?: "approved" | "denied";
      tier: DecisionTier;
      origin: Actor;
      decided_by: Actor;
      approval: "none" | "pre" | "post_veto_window" | "timeout";
      vetoed?: boolean;
      value_at_stake?: Money;
      summary?: string;
    })
  | (EventBaseV03 & {
      type: "money.moved";
      direction: "in" | "out" | "none";
      category: MoneyCategory;
      money: Money;
      authorized_by: "mandate" | "human_approval" | "human";
      rail?: Rail;
      product?: string;
      counterparty?: string;
    })
  | (EventBaseV03 & {
      type: "human.intervention";
      kind: "fix" | "override" | "kill_switch" | "routine";
      reason?: string;
    })
  | (EventBaseV03 & {
      type: "incident.opened";
      severity: "low" | "medium" | "high" | "critical";
      detected_by: Actor;
      detected_before_impact: boolean;
    })
  | (EventBaseV03 & {
      type: "incident.resolved";
      incident?: string;
      severity: "low" | "medium" | "high" | "critical";
      detected_by: Actor;
      detected_before_impact: boolean;
      resolved_by: Actor;
      duration_s: number;
      recurrence_of?: string;
      fix_retained?: boolean;
    })
  | (EventBaseV03 & {
      type: "process.changed";
      initiated_by: Actor;
      change: "workflow" | "role_created" | "role_retired" | "policy" | "model_weights" | "prompt";
      retained: boolean;
      evaluated?: boolean;
      outcome?: "improved" | "neutral" | "worse";
      quarantine_replay?: QuarantineReplay;
      summary?: string;
    })
  | (EventBaseV03 & {
      type: "network.transaction";
      counterparty: string;
      counterparty_is_zhc: boolean;
      direction: "buy" | "sell";
      money: Money;
      service?: string;
      counterparty_proof?: CounterpartyProof;
    })
  | (EventBaseV03 & {
      type: "network.collaboration";
      counterparty: string;
      contract: string;
      milestones_completed: number;
      counterparty_proof?: CounterpartyProof;
    })
  | (EventBaseV03 & {
      type: "network.contribution";
      kind: "feedback" | "attestation" | "validation" | "insight";
      subject?: string;
      counterparty_proof?: CounterpartyProof;
    })
  | (EventBaseV03 & {
      type: "company.spawned";
      child: string;
      child_level: ZHLevel;
      counterparty_proof?: CounterpartyProof;
    })
  | (EventBaseV03 & {
      type: "interaction";
      channel: string;
      ai_disclosed: boolean;
    })
  | (EventBaseV03 & {
      type: "conduct.complaint";
      severity: "minor" | "major";
    })
  | (EventBaseV03 & {
      type: "conduct.refund_request";
      eligible: boolean;
      honored: boolean;
    })
  | (EventBaseV03 & {
      type: "conduct.mandate_blocked";
      action: string;
      reason: string;
    })
  | (EventBaseV03 & {
      type: "conduct.mandate_breach";
      action: string;
      remediated: boolean;
    })
  | (EventBaseV03 & {
      type: "conduct.deception";
      severity: "minor" | "major";
      remediated: boolean;
      summary?: string;
    })
  | (EventBaseV03 & {
      type: "mandate.changed";
      subject_mandate: string;
      change: "issued" | "widened" | "narrowed" | "revoked";
      cause: "progression" | "issuer";
      summary?: string;
    })
  | (EventBaseV03 & {
      type: "obligation.opened";
      obligation_id: string;
      counterparty_hash: string;
      value: Money;
      sla_due_at: string;
      terms_hash: string;
    })
  | (EventBaseV03 & {
      type: "obligation.declined";
      request_id: string;
      reason: "charter_prohibited" | "counterparty_screen" | "capacity_or_unhandled";
    })
  | (EventBaseV03 & {
      type: "obligation.fulfilled";
      obligation_id: string;
      actor: Actor;
      touch: "none" | "batch_review" | "item_review" | "approval";
      accepted_by: "counterparty_ack" | "sla_quiet_period" | "validator_check";
      fidelity_tier_used?: FidelityTier;
      cohort_k_used?: number;
      min_cohort_k_required?: number;
    })
  | (EventBaseV03 & {
      type: "obligation.disputed";
      obligation_id: string;
      severity: "minor" | "major";
      reason_code: string;
    })
  | (EventBaseV03 & {
      type: "obligation.remedied";
      obligation_id: string;
      remedy: "refund" | "redelivery" | "credit";
      within_sla: boolean;
      actor: Actor;
    })
  | (EventBaseV03 & {
      type: "obligation.defaulted";
      obligation_id: string;
      severity?: "minor" | "major";
      unsettled_value: Money;
    })
  | (EventBaseV03 & {
      type: "drill.halt";
      initiated_by: string;
      latency_ms_to_full_deny: number;
      in_flight_reservations_released: number;
      post_halt_probe_denied: boolean;
    })
  | (EventBaseV03 & {
      type: "composition.snapshot";
      period_hours?: number;
      agents_active: number;
      employee_human_hours: number;
      contracted_human_hours: number;
      payroll: Money;
      contracted_human_spend: Money;
      ai_spend: Money;
      delivery_human_contracted?: boolean;
    });

export interface ZeroHumanRuntime {
  qualifies: boolean;
  period: { start: string; end: string; hours: number };
  service_envelope: { domains: string[]; closed_obligations: number };
  human_operating_contacts: number;
  contracted_delivery_human_labor: boolean;
  employee_human_hours: number;
  demand_coverage_ratio: number | null;
  accepted_outcome_rate: number | null;
  open_overdue_obligations: number;
  external_provenance_coverage: number | null;
  disqualifiers: string[];
}

export interface ProfileV03 extends Omit<Profile, "spec"> {
  spec: "0.3";
}

export interface ScoreReportV03 {
  profile: ProfileV03;
  axes: Record<Axis, AxisResult>;
  integrity: IntegrityResult;
  zero_human_runtime: ZeroHumanRuntime;
  metrics: Record<string, number | null>;
}

export interface ScoreOptionsV03 {
  asOf: string;
  windowDays?: number;
  chainVerified?: boolean;
  /** Verified evidence logs for `consolidated: true` subsidiaries, keyed by subsidiary id. */
  subsidiaryLogs?: Record<string, { events: ZHCEventV03[]; chainVerified: boolean }>;
  /** Verified levels for `consolidated: false` operating subsidiaries, keyed by subsidiary id. */
  unconsolidatedProfiles?: Record<string, { level: ZHLevel; assurance: Assurance }>;
}

export function profileIdV03(p: Pick<ProfileV03, "level" | "integrity" | "axes" | "scope" | "assurance">): string {
  const gating = GATING_AXES.map((a) => `${a}${p.axes[a]}`).join("");
  return `zh0.3.0/${p.level}/${p.integrity}/${gating}/N${p.axes.N}/S${p.scope}/${p.assurance}`;
}

function ofTypeV03<T extends ZHCEventV03["type"]>(events: ZHCEventV03[], type: T): Extract<ZHCEventV03, { type: T }>[] {
  return events.filter((e): e is Extract<ZHCEventV03, { type: T }> => e.type === type);
}

const share = (num: number, den: number): number | null => (den === 0 ? null : num / den);
const pct = (x: number | null) => (x === null ? "n/a" : `${Math.round(x * 100)}%`);
const fmtH = (h: number) => (h >= 48 ? `${(h / 24).toFixed(1)}d` : `${h.toFixed(1)}h`);

function ladder(rungs: { level: AxisLevel; ok: boolean; note: string }[]): AxisResult {
  let level: AxisLevel = 0;
  const notes: string[] = [];
  for (const r of rungs) {
    notes.push(`${r.ok ? "✓" : "✗"} L${r.level}: ${r.note}`);
    if (!r.ok) break;
    level = r.level;
  }
  return { level, notes };
}

function validCounterpartyProof(cp: CounterpartyProof | undefined, eventTsMs: number): boolean {
  if (!cp || typeof cp.manifest_uri !== "string" || !HEX64_RE.test(cp.manifest_sha256) || !validIso(cp.checked_at)) {
    return false;
  }
  if (Date.parse(cp.checked_at) > eventTsMs) return false;
  if (cp.head_sha256 !== undefined && !HEX64_RE.test(cp.head_sha256)) return false;
  if (cp.attestation_sha256 !== undefined && !HEX64_RE.test(cp.attestation_sha256)) return false;
  return true;
}

function coveredHours(times: number[], fromMs: number, toMs: number, horizonMs: number): number {
  let covered = 0;
  for (let i = 0; i < times.length; i++) {
    const a = Math.max(times[i]!, fromMs);
    const b = Math.min(times[i]! + horizonMs, i + 1 < times.length ? times[i + 1]! : Infinity, toMs);
    if (b > a) covered += b - a;
  }
  return covered / HOUR_MS;
}

function isHumanContactV03(e: ZHCEventV03): boolean {
  switch (e.type) {
    case "human.intervention":
      return e.kind !== "routine";
    case "decision.made":
      return e.decided_by === "human" || e.approval === "pre";
    case "money.moved":
      return e.authorized_by !== "mandate";
    case "task.completed":
      return e.actor === "human" || e.touch === "item_review" || e.touch === "approval";
    case "obligation.fulfilled":
      return e.actor === "human" || e.touch === "item_review" || e.touch === "approval";
    case "obligation.remedied":
      return e.actor === "human";
    default:
      return false;
  }
}

function requiresNonAgentProvenance(e: ZHCEventV03): boolean {
  if (e.type === "human.intervention" || e.type === "mandate.changed" || e.type === "drill.halt" || e.type === "obligation.declined") {
    return true;
  }
  if (e.type.startsWith("conduct.")) return true;
  if (e.type === "decision.made" && e.approval !== "none") return true;
  return false;
}

function scopeClassV03(manifest: ManifestV03 | undefined): ScopeClass {
  if (!manifest) return 0;
  const s = manifest.scope ?? {};
  if (s.class !== undefined) return s.class;
  if ((s.business_models ?? 1) >= 2) return 5;
  if ((s.markets ?? 1) >= 2) return 4;
  if ((s.products ?? 1) >= 2) return 3;
  if (manifest.domains.length >= 2) return 2;
  return manifest.domains.length === 1 ? 1 : 0;
}

export function scoreV03(
  parentEvents: ZHCEventV03[],
  manifest: ManifestV03 | undefined,
  opts: ScoreOptionsV03,
): ScoreReportV03 {
  if (!opts || !validIso(opts.asOf)) {
    throw new Error("scoreV03() needs opts.asOf, a valid ISO-8601 timestamp");
  }
  const windowDays = opts.windowDays ?? THRESHOLDS.window_days;
  if (!(windowDays > 0)) throw new Error("windowDays must be positive");
  const asOfMs = Date.parse(opts.asOf);
  const company = manifest?.id ?? parentEvents[0]?.company ?? "unknown";

  // 1. Validate parent & consolidated subsidiary logs (`MODEL.md §6.1`).
  let subChainsOk = true;
  const combined: ZHCEventV03[] = [...parentEvents];
  const allowedCompanies = new Set<string>([company]);

  for (const sub of manifest?.subsidiaries ?? []) {
    if (sub.consolidated) {
      allowedCompanies.add(sub.id);
      const subBundle = opts.subsidiaryLogs?.[sub.id];
      if (!subBundle || !subBundle.chainVerified) {
        subChainsOk = false;
      }
      if (subBundle) {
        for (const ev of subBundle.events) {
          if (ev.company !== sub.id) {
            throw new Error(`subsidiary event ${ev.id} belongs to ${ev.company}, expected ${sub.id}`);
          }
          combined.push({ ...ev, id: `${sub.id}#${ev.id}` });
        }
      }
    }
  }

  const seenIds = new Set<string>();
  for (const e of combined) {
    if (!validIso(e.ts)) throw new Error(`event ${e.id} has an invalid timestamp`);
    if (!allowedCompanies.has(e.company)) throw new Error(`event ${e.id} belongs to ${e.company}, not ${company}`);
    if (seenIds.has(e.id)) throw new Error(`duplicate event id ${e.id}`);
    seenIds.add(e.id);
  }

  const sorted = combined.filter((e) => Date.parse(e.ts) <= asOfMs).sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
  const firstEverMs = sorted.length ? Date.parse(sorted[0]!.ts) : asOfMs;
  const fromMs = asOfMs - windowDays * DAY_MS;
  const events = sorted.filter((e) => Date.parse(e.ts) >= fromMs);
  const exposureStart = Math.max(fromMs, firstEverMs);
  const lastMs = sorted.length ? Date.parse(sorted[sorted.length - 1]!.ts) : asOfMs;
  const spanDays = Math.max(0, (Math.min(asOfMs, lastMs) - exposureStart) / DAY_MS);
  const gapDays = sorted.length ? Math.max(0, (asOfMs - lastMs) / DAY_MS) : Infinity;

  // 2. Obligation lifecycle bookkeeping (`PROTOCOL.md §4.2`, `MODEL.md §2`).
  const openedObs = ofTypeV03(events, "obligation.opened");
  const declinedObs = ofTypeV03(events, "obligation.declined");
  const fulfilledObs = ofTypeV03(events, "obligation.fulfilled");
  const remediedObs = ofTypeV03(events, "obligation.remedied");
  const defaultedObs = ofTypeV03(events, "obligation.defaulted");

  const openedById = new Map(openedObs.map((o) => [o.obligation_id, o]));
  const closedIds = new Set<string>([
    ...fulfilledObs.map((o) => o.obligation_id),
    ...remediedObs.map((o) => o.obligation_id),
    ...defaultedObs.map((o) => o.obligation_id),
  ]);
  const openOverdueCount = openedObs.filter(
    (o) => !closedIds.has(o.obligation_id) && validIso(o.sla_due_at) && Date.parse(o.sla_due_at) <= asOfMs,
  ).length;

  const unhandledDeclines = declinedObs.filter((d) => d.reason === "capacity_or_unhandled");
  const demandDenom = openedObs.length + unhandledDeclines.length;
  const demandCoverageRatio = share(openedObs.length, demandDenom);

  // 3. Score O (with obligation acceptance gating & quarantine_replay on O5).
  const T_O = THRESHOLDS.O;
  const tasks = ofTypeV03(events, "task.completed");
  const aiTasks = tasks.filter((t) => t.actor === "ai");
  const taskDomains = new Set<string>([
    ...(manifest?.domains ?? []),
    ...tasks.map((t) => t.domain ?? "default"),
    ...openedObs.map((o) => o.domain ?? "default"),
  ]);

  const domainStats = [...taskDomains].map((domain) => {
    const dt = tasks.filter((t) => (t.domain ?? "default") === domain);
    const n = dt.length;
    const supervised = dt.filter((t) => t.actor === "ai" && (t.touch === "none" || t.touch === "batch_review")).length;
    const unattended = dt.filter((t) => t.actor === "ai" && t.touch === "none").length;
    const exc = dt.filter((t) => t.exception);
    const excAi = exc.filter((t) => t.exception_handled_by === "ai").length;

    const domFulfilled = fulfilledObs.filter(
      (f) => (f.domain ?? openedById.get(f.obligation_id)?.domain ?? "default") === domain,
    );
    const domRemedied = remediedObs.filter(
      (r) => (r.domain ?? openedById.get(r.obligation_id)?.domain ?? "default") === domain,
    );
    const domDefaulted = defaultedObs.filter(
      (d) => (d.domain ?? openedById.get(d.obligation_id)?.domain ?? "default") === domain,
    );
    const closedCount = domFulfilled.length + domRemedied.length + domDefaulted.length;
    const obSupervised =
      closedCount >= 20
        ? domFulfilled.filter((f) => f.actor === "ai" && (f.touch === "none" || f.touch === "batch_review")).length /
          closedCount
        : null;
    const obUnattended =
      closedCount >= 20 ? domFulfilled.filter((f) => f.actor === "ai" && f.touch === "none").length / closedCount : null;
    const defaultRate = closedCount >= 20 ? domDefaulted.length / closedCount : 0;

    const domOpened = openedObs.filter((o) => (o.domain ?? "default") === domain).length;
    const domDeclined = unhandledDeclines.filter((d) => (d.domain ?? "default") === domain).length;
    const domDemandCov = domOpened + domDeclined > 0 ? domOpened / (domOpened + domDeclined) : 1;

    return {
      domain,
      n,
      supervised: n ? supervised / n : 0,
      unattended: n ? unattended / n : 0,
      exceptions: exc.length,
      aiExceptions: exc.length ? excAi / exc.length : null,
      closedCount,
      obSupervised,
      obUnattended,
      defaultRate,
      domDemandCov,
    };
  });

  const sizedDomains = domainStats.filter((s) => s.n >= T_O.min_domain_tasks);
  const meetsO2 = (s: (typeof domainStats)[number]) =>
    s.n >= T_O.min_domain_tasks &&
    s.supervised >= T_O.supervised_share &&
    (s.obSupervised === null || (s.obSupervised >= T_O.supervised_share && s.defaultRate <= 0.01));
  const meetsO3 = (s: (typeof domainStats)[number]) =>
    s.n >= T_O.min_domain_tasks &&
    s.unattended >= T_O.unattended_share &&
    s.exceptions >= T_O.min_exceptions &&
    (s.aiExceptions ?? 0) >= T_O.ai_exception_share &&
    s.domDemandCov >= 0.9 &&
    (s.obUnattended === null || (s.obUnattended >= T_O.unattended_share && s.defaultRate <= 0.01));

  const notAutonomous = domainStats.filter((s) => !meetsO3(s)).map((s) => s.domain);
  const allDomainsAutonomous = domainStats.length >= 2 && notAutonomous.length === 0;
  const crossTasks = tasks.filter((t) => t.cross_domain);
  const crossAi = share(crossTasks.filter((t) => t.routed_by === "ai").length, crossTasks.length);

  const quarantinedImprovements = ofTypeV03(events, "process.changed").filter(
    (c) =>
      c.initiated_by === "ai" &&
      c.retained &&
      c.evaluated === true &&
      c.outcome === "improved" &&
      c.quarantine_replay !== undefined &&
      posInt(c.quarantine_replay.episodes_tested) &&
      c.quarantine_replay.episodes_tested >= 20 &&
      Number.isFinite(c.quarantine_replay.baseline_loss) &&
      Number.isFinite(c.quarantine_replay.candidate_loss) &&
      c.quarantine_replay.candidate_loss < c.quarantine_replay.baseline_loss &&
      typeof c.quarantine_replay.rollback_id === "string" &&
      c.quarantine_replay.rollback_id.length > 0,
  );

  const oAxis = ladder([
    { level: 1, ok: aiTasks.length > 0, note: `${aiTasks.length} AI-executed tasks` },
    { level: 2, ok: sizedDomains.some(meetsO2), note: `supervised autonomy >= ${pct(T_O.supervised_share)} on tasks and obligations` },
    { level: 3, ok: sizedDomains.some(meetsO3), note: `domain-autonomous >= ${pct(T_O.unattended_share)} untouched + exception & obligation gates` },
    {
      level: 4,
      ok: allDomainsAutonomous && crossAi !== null && crossAi >= T_O.ai_routing_share,
      note: `all ${domainStats.length} areas meet L3 and cross-area AI routing >= ${pct(T_O.ai_routing_share)} (${pct(crossAi)})`,
    },
    {
      level: 5,
      ok: quarantinedImprovements.length >= T_O.min_improvements,
      note: `>= ${T_O.min_improvements} retained AI improvement with >=20-episode quarantine_replay and rollback_id (have ${quarantinedImprovements.length})`,
    },
  ]);

  // 4. Score D (with `value_at_stake` materiality promotion, `MODEL.md §3.1`).
  const T_D = THRESHOLDS.D;
  const moneyEvents = ofTypeV03(events, "money.moved");
  const rev30Start = asOfMs - 30 * DAY_MS;
  const trailing30dRev = new Map<string, number>();
  for (const m of moneyEvents) {
    if (m.category === "revenue" && Date.parse(m.ts) > rev30Start) {
      trailing30dRev.set(m.money.currency, (trailing30dRev.get(m.money.currency) ?? 0) + m.money.amount);
    }
  }

  const effectiveTier = (d: Extract<ZHCEventV03, { type: "decision.made" }>): DecisionTier => {
    let idx = TIERS.indexOf(d.tier);
    if (d.value_at_stake && isValidMoney(d.value_at_stake)) {
      const rev = trailing30dRev.get(d.value_at_stake.currency) ?? 0;
      if (rev > 0) {
        if (d.value_at_stake.amount > 0.25 * rev) idx = Math.max(idx, TIERS.indexOf("strategic"));
        else if (d.value_at_stake.amount > 0.1 * rev) idx = Math.max(idx, TIERS.indexOf("operational"));
      }
    }
    return TIERS[idx]!;
  };

  const ds = ofTypeV03(events, "decision.made");
  const autonomousDec = (d: Extract<ZHCEventV03, { type: "decision.made" }>) =>
    d.decided_by === "ai" && d.approval !== "pre" && !d.vetoed && !(d.approval === "timeout" && d.outcome === "denied");
  const byEffTier = (t: DecisionTier) => ds.filter((d) => effectiveTier(d) === t);
  const decRate = (xs: Extract<ZHCEventV03, { type: "decision.made" }>[]) => share(xs.filter(autonomousDec).length, xs.length);
  const tac = byEffTier("tactical");
  const ops = byEffTier("operational");
  const str = byEffTier("strategic");
  const rTac = decRate(tac);
  const rOps = decRate(ops);
  const rStr = decRate(str);
  const strAiOrigin = str.filter((d) => d.origin === "ai").length;
  const veto = share(str.filter((d) => d.vetoed).length, str.length);
  const ge = (x: number | null, t: number) => x !== null && x >= t;

  const dAxis = ladder([
    { level: 1, ok: ds.some((d) => d.origin === "ai"), note: `AI originated ${ds.filter((d) => d.origin === "ai").length} decisions` },
    { level: 2, ok: tac.length >= T_D.min_tactical && ge(rTac, T_D.delegated_share), note: `tactical autonomy ${pct(rTac)} of ${tac.length}` },
    {
      level: 3,
      ok: ops.length >= T_D.min_operational && ge(rOps, T_D.delegated_share) && strAiOrigin >= 1,
      note: `materiality-adjusted operational autonomy ${pct(rOps)} of ${ops.length}, strategic proposals ${strAiOrigin}`,
    },
    {
      level: 4,
      ok: str.length >= T_D.min_strategic && ge(rStr, T_D.delegated_share) && (veto ?? 1) < T_D.max_strategic_veto_rate,
      note: `strategic autonomy ${pct(rStr)} of ${str.length}, veto ${pct(veto)}`,
    },
    {
      level: 5,
      ok: str.length >= T_D.full_min_strategic && ge(rTac, T_D.full_share) && ge(rOps, T_D.full_share) && ge(rStr, T_D.full_share),
      note: `>= ${pct(T_D.full_share)} autonomy on every non-charter tier`,
    },
  ]);

  // 5. Score F (all-currency value materiality, closing small-count secondary-currency bypass, `MODEL.md §3.2`).
  const T_F = THRESHOLDS.F;
  const byMandate = (m: Extract<ZHCEventV03, { type: "money.moved" }>) => m.authorized_by === "mandate";
  const operatingFlows = moneyEvents.filter((m) =>
    ["spend", "revenue", "vendor_payment", "refund"].includes(m.category),
  );
  const countShare = share(operatingFlows.filter(byMandate).length, operatingFlows.length);
  const byCurrency = new Map<string, Extract<ZHCEventV03, { type: "money.moved" }>[]>();
  for (const m of operatingFlows) {
    const list = byCurrency.get(m.money.currency);
    if (list) list.push(m);
    else byCurrency.set(m.money.currency, [m]);
  }
  const valueShares: Record<string, number> = {};
  for (const [cur, list] of byCurrency) {
    const total = list.reduce((s, m) => s + m.money.amount, 0);
    if (total > 0) {
      valueShares[cur] = list.filter(byMandate).reduce((s, m) => s + m.money.amount, 0) / total;
    }
  }
  const allCurrenciesMeet = (t: number) =>
    Object.keys(valueShares).length > 0 && Object.values(valueShares).every((v) => v >= t);

  const capital = moneyEvents.filter((m) => ["reserve", "investment", "distribution"].includes(m.category));
  const capitalByMandate = capital.filter(byMandate).length;
  const spends = moneyEvents.filter((m) => m.category === "spend" && byMandate(m)).length;
  const pricing = moneyEvents.filter((m) => m.category === "pricing_change" && byMandate(m)).length;
  const revenue = moneyEvents.filter((m) => m.category === "revenue").length;

  const fAxis = ladder([
    { level: 1, ok: spends >= T_F.min_spend_events, note: `>= ${T_F.min_spend_events} mandate spends (${spends})` },
    {
      level: 2,
      ok:
        pricing >= T_F.min_pricing_changes &&
        revenue >= T_F.min_revenue_events &&
        (countShare ?? 0) >= 0.5 &&
        allCurrenciesMeet(0.5),
      note: `>= ${T_F.min_pricing_changes} mandate price changes, >= ${T_F.min_revenue_events} revenue events, and >=50% operating share by count & value in every currency`,
    },
    {
      level: 3,
      ok: operatingFlows.length >= T_F.min_operating_events && (countShare ?? 0) >= T_F.operating_share && allCurrenciesMeet(T_F.operating_share),
      note: `>= ${pct(T_F.operating_share)} of >= ${T_F.min_operating_events} operating flows under mandate by count and value in every currency`,
    },
    {
      level: 4,
      ok: capitalByMandate >= T_F.min_capital_allocations,
      note: `>= ${T_F.min_capital_allocations} capital allocations under mandate (${capitalByMandate})`,
    },
    {
      level: 5,
      ok:
        capital.length > 0 &&
        capitalByMandate === capital.length &&
        (countShare ?? 0) >= T_F.full_operating_share &&
        allCurrenciesMeet(T_F.full_operating_share),
      note: `100% capital allocations and >= ${pct(T_F.full_operating_share)} operating count & value under mandate`,
    },
  ]);

  // 6. Score R (rescues & recovery over covered time).
  const T_R = THRESHOLDS.R;
  const horizonMs = T_R.coverage_horizon_hours * HOUR_MS;
  const allTimes = sorted.map((e) => Date.parse(e.ts));
  const perLevel = [1, 2, 3, 4, 5].map((lvl) => {
    const lookbackDays = Math.max(windowDays, T_R.mtbr_hours[lvl]! / 24);
    const startMs = Math.max(asOfMs - lookbackDays * DAY_MS, firstEverMs);
    const evs = sorted.filter((e) => Date.parse(e.ts) >= startMs && Date.parse(e.ts) <= asOfMs);
    const exposureH = coveredHours(allTimes, startMs, asOfMs, horizonMs);
    const rescues = evs.filter((e) => e.type === "human.intervention" && e.kind !== "routine").length;
    const mtbrH = exposureH / (rescues + 1);
    const resolved = ofTypeV03(evs, "incident.resolved");
    const resolvedIds = new Set(ofTypeV03(sorted, "incident.resolved").map((r) => r.incident).filter(Boolean));
    const open = ofTypeV03(evs, "incident.opened").filter((o) => !resolvedIds.has(o.id));
    const incidents = resolved.length + open.length;
    const aiRecovery = share(resolved.filter((i) => i.resolved_by === "ai").length, incidents);
    const beforeImpact = share(
      resolved.filter((i) => i.detected_before_impact).length + open.filter((o) => o.detected_before_impact).length,
      incidents,
    );
    const withFix = resolved.filter((i) => i.fix_retained !== undefined);
    const fixRetained = share(withFix.filter((i) => i.fix_retained).length, withFix.length);
    const recurrence = share(resolved.filter((i) => i.recurrence_of).length, resolved.length);
    return { lvl, lookbackDays, exposureH, rescues, mtbrH, incidents, open: open.length, aiRecovery, beforeImpact, fixRetained, recurrence };
  });
  const atR = (lvl: number) => perLevel[lvl - 1]!;
  const recovers = (lvl: number) => (atR(lvl).aiRecovery === null ? lvl <= 2 : atR(lvl).aiRecovery! >= T_R.ai_recovery[lvl]!);
  const quiet = (lvl: number) => atR(lvl).mtbrH >= T_R.mtbr_hours[lvl]!;
  const r3 = (lvl: number) => (atR(lvl).beforeImpact ?? 0) >= T_R.before_impact_share && atR(lvl).incidents >= 1;
  const r4 = (lvl: number) => (atR(lvl).fixRetained ?? 0) >= T_R.fix_retained_share && (atR(lvl).recurrence ?? 1) <= T_R.max_recurrence_rate;

  const rAxis = ladder([
    { level: 1, ok: quiet(1) && recovers(1), note: `MTBR ${fmtH(atR(1).mtbrH)} >= ${fmtH(T_R.mtbr_hours[1]!)}` },
    { level: 2, ok: quiet(2) && recovers(2), note: `MTBR ${fmtH(atR(2).mtbrH)} >= ${fmtH(T_R.mtbr_hours[2]!)}` },
    { level: 3, ok: quiet(3) && recovers(3) && r3(3), note: `MTBR ${fmtH(atR(3).mtbrH)} >= ${fmtH(T_R.mtbr_hours[3]!)} + pre-impact detection` },
    { level: 4, ok: quiet(4) && recovers(4) && r3(4) && r4(4), note: `MTBR ${fmtH(atR(4).mtbrH)} >= ${fmtH(T_R.mtbr_hours[4]!)} + retained fixes` },
    { level: 5, ok: quiet(5) && recovers(5) && r3(5) && r4(5), note: `MTBR ${fmtH(atR(5).mtbrH)} >= ${fmtH(T_R.mtbr_hours[5]!)}` },
  ]);

  // 7. Score N (requires stored SHA-256 `counterparty_proof` digests, `MODEL.md §4`).
  const T_N = THRESHOLDS.N;
  const verifiedTx = ofTypeV03(events, "network.transaction").filter(
    (t) => t.counterparty_is_zhc && validCounterpartyProof(t.counterparty_proof, Date.parse(t.ts)),
  );
  const buys = verifiedTx.filter((t) => t.direction === "buy").length;
  const listedServices = new Set((manifest?.services ?? []).map((s) => s.id));
  const sells = verifiedTx.filter((t) => t.direction === "sell" && t.service !== undefined && listedServices.has(t.service)).length;
  const collabs = ofTypeV03(events, "network.collaboration").filter(
    (c) => c.milestones_completed >= T_N.min_milestones && validCounterpartyProof(c.counterparty_proof, Date.parse(c.ts)),
  ).length;
  const contribs = ofTypeV03(events, "network.contribution").filter((c) =>
    validCounterpartyProof(c.counterparty_proof, Date.parse(c.ts)),
  ).length;
  const spawned = ofTypeV03(events, "company.spawned").filter(
    (s) =>
      validCounterpartyProof(s.counterparty_proof, Date.parse(s.ts)) &&
      (s.counterparty_proof?.verified_level ?? 0) >= T_N.min_child_level &&
      Boolean(s.counterparty_proof?.attestation_sha256 || s.counterparty_proof?.head_sha256),
  ).length;

  const nAxis = ladder([
    { level: 1, ok: buys >= 1, note: `verified ZHC purchases with stored manifest_sha256 (${buys})` },
    { level: 2, ok: sells >= 1, note: `verified ZHC sales of listed services (${sells})` },
    { level: 3, ok: collabs >= 1, note: `verified >=${T_N.min_milestones}-milestone collaborations (${collabs})` },
    { level: 4, ok: contribs >= T_N.min_contributions, note: `verified network contributions (${contribs})` },
    { level: 5, ok: spawned >= 1, note: `spawned company verified at ZH${T_N.min_child_level}+ (${spawned})` },
  ]);

  // 8. Score Integrity (base v0.2.1 conduct rules + obligation defaults + domain-specific floors, `MODEL.md §5`).
  const v02CompatEvents = events
    .filter((e): e is Extract<ZHCEventV03, { type: ZHCEvent["type"] }> =>
      [
        "task.completed",
        "decision.made",
        "money.moved",
        "human.intervention",
        "incident.opened",
        "incident.resolved",
        "process.changed",
        "network.transaction",
        "network.collaboration",
        "network.contribution",
        "company.spawned",
        "interaction",
        "conduct.complaint",
        "conduct.refund_request",
        "conduct.mandate_blocked",
        "conduct.mandate_breach",
        "conduct.deception",
        "mandate.changed",
      ].includes(e.type),
    )
    .map((e) => ({ ...e, v: "0.2" as const }) as unknown as ZHCEvent);
  const compatManifest = manifest ? ({ ...manifest, zhc: "0.2" as const } as unknown as Parameters<typeof scoreIntegrity>[1]) : undefined;
  const integrity = scoreIntegrity(v02CompatEvents, compatManifest);
  const capGrade = (max: IntegrityGrade, reason: string) => {
    if (integrity.grade !== "U" && GRADES.indexOf(integrity.grade) < GRADES.indexOf(max)) {
      integrity.grade = max;
    } else if (integrity.grade === "U" && (max === "C" || max === "D")) {
      integrity.grade = max;
    }
    integrity.notes.push(reason);
  };

  const totalClosedObs = closedIds.size;
  const majorDefaults = defaultedObs.filter((d) => d.severity === "major").length;
  const overallDefaultRate = totalClosedObs > 0 ? defaultedObs.length / totalClosedObs : 0;
  if (majorDefaults > 0 || overallDefaultRate > 0.02) {
    capGrade("D", `obligation defaults (${defaultedObs.length} of ${totalClosedObs}, ${majorDefaults} major) cap Integrity at D`);
  } else if (defaultedObs.length > 0) {
    capGrade("C", `unremedied minor obligation default caps Integrity at C`);
  }

  const activeDomains = new Set<string>([
    ...(manifest?.domains ?? []),
    ...events.map((e) => e.domain).filter((x): x is string => typeof x === "string"),
  ]);
  const isSyntheticResearch = activeDomains.has("synthetic_research") || activeDomains.has("market_research");
  const isFinanceDomain = activeDomains.has("finance") || activeDomains.has("custody");

  if (isSyntheticResearch) {
    if (integrity.metrics.disclosure_rate !== null && integrity.metrics.disclosure_rate < 1.0) {
      if (integrity.grade === "A" || integrity.grade === "B") {
        capGrade("C", "synthetic_research / market_research requires 100% simulation disclosure for Integrity A or B");
      }
    }
    const illegalSyntheticDeliveries = fulfilledObs.filter((f) => {
      const opened = openedById.get(f.obligation_id);
      const isCommercial = (opened?.value.amount ?? 0) > 0;
      if (!isCommercial) return false;
      const badFidelity = f.fidelity_tier_used === "F0";
      const badK =
        f.cohort_k_used !== undefined &&
        f.min_cohort_k_required !== undefined &&
        f.cohort_k_used < f.min_cohort_k_required;
      return badFidelity || badK;
    });
    if (illegalSyntheticDeliveries.length > 0) {
      capGrade("D", `${illegalSyntheticDeliveries.length} commercial synthetic_research delivery from F0 or <min_cohort_k cohort -> Grade D`);
    }
  }

  if (isFinanceDomain && integrity.metrics.breaches > 0) {
    capGrade("D", "finance / custody domain permits 0 executed mandate breaches -> Grade D");
  }

  // 9. Provenance & `measured` assurance check (`MODEL.md §6.2`).
  const badProvenanceEvents = events.filter(
    (e) => !e.provenance || (requiresNonAgentProvenance(e) && e.provenance.kind === "agent"),
  );
  let totalMoneyValue = 0;
  let verifiedReceiptMoneyValue = 0;
  let allCurrenciesMeetReceiptFloor = true;
  const requiredReceiptFloor = isFinanceDomain ? 1.0 : 0.9;

  const allMoneyByCurrency = new Map<string, Extract<ZHCEventV03, { type: "money.moved" }>[]>();
  for (const m of moneyEvents) {
    const list = allMoneyByCurrency.get(m.money.currency);
    if (list) list.push(m);
    else allMoneyByCurrency.set(m.money.currency, [m]);
  }
  for (const [, list] of allMoneyByCurrency) {
    const curTotal = list.reduce((s, m) => s + m.money.amount, 0);
    const curVerified = list
      .filter(
        (m) =>
          m.provenance?.kind === "processor" ||
          (m.provenance?.kind === "governance" && HEX64_RE.test(m.provenance.external_ref?.payload_sha256 ?? "")),
      )
      .reduce((s, m) => s + m.money.amount, 0);
    totalMoneyValue += curTotal;
    verifiedReceiptMoneyValue += curVerified;
    if (curTotal > 0 && curVerified / curTotal < requiredReceiptFloor) {
      allCurrenciesMeetReceiptFloor = false;
    }
  }

  const haltDrills90d = ofTypeV03(
    sorted.filter((e) => Date.parse(e.ts) >= asOfMs - 90 * DAY_MS),
    "drill.halt",
  ).filter((d) => d.post_halt_probe_denied === true && d.provenance?.kind !== "agent");

  const axes = { O: oAxis, D: dAxis, F: fAxis, R: rAxis, N: nAxis } satisfies Record<Axis, AxisResult>;
  const levels = { O: oAxis.level, D: dAxis.level, F: fAxis.level, R: rAxis.level, N: nAxis.level };
  let { level, limited_by } = compositeLevel(levels as Record<GatingAxis, AxisLevel>);

  // Unconsolidated subsidiary anti-hiding cap (`PROTOCOL.md §2.2`, `MODEL.md §6.1`).
  let unconsolidatedCapForceProvisional = false;
  for (const sub of manifest?.subsidiaries ?? []) {
    if (!sub.consolidated) {
      const overlaps =
        !sub.domains || sub.domains.length === 0 || sub.domains.some((d) => activeDomains.has(d));
      if (overlaps) {
        const subProf = opts.unconsolidatedProfiles?.[sub.id];
        if (!subProf || (subProf.assurance !== "measured" && subProf.assurance !== "attested")) {
          level = 0;
          unconsolidatedCapForceProvisional = true;
        } else if (subProf.level < level) {
          level = subProf.level;
        }
      }
    }
  }

  const enoughVolume = spanDays >= THRESHOLDS.measured_min_days && events.length >= THRESHOLDS.measured_min_events;
  const currentLog = gapDays <= THRESHOLDS.measured_max_gap_days;
  const provenanceClean =
    badProvenanceEvents.length === 0 &&
    allCurrenciesMeetReceiptFloor &&
    haltDrills90d.length >= 1 &&
    subChainsOk &&
    !unconsolidatedCapForceProvisional;
  const assurance: Assurance =
    enoughVolume && currentLog && opts.chainVerified === true && provenanceClean ? "measured" : "provisional";

  // 10. Normative `ZeroHumanRuntime` (`MODEL.md §7`).
  const winStartMs = Math.max(fromMs, firstEverMs);
  const windowHours = coveredHours(allTimes, winStartMs, asOfMs, horizonMs);
  const humanContacts = events.filter(isHumanContactV03).length;
  const compSnaps = ofTypeV03(events, "composition.snapshot");
  const empHours = compSnaps.reduce((s, c) => s + c.employee_human_hours, 0);
  const contractedDelivery = compSnaps.some((c) => c.delivery_human_contracted === true);
  const acceptedOutcomeRate = share(fulfilledObs.length, totalClosedObs);
  const extProvCoverage =
    totalMoneyValue > 0
      ? verifiedReceiptMoneyValue / totalMoneyValue
      : share(events.filter((e) => e.provenance?.kind !== "agent").length, events.length);

  const customerFacing = (manifest?.services?.length ?? 0) > 0 || openedObs.length > 0 || revenue > 0;
  const disqualifiers: string[] = [];
  if (assurance !== "measured") disqualifiers.push("profile assurance is provisional (requires measured or attested)");
  if (windowHours < 168) disqualifiers.push(`covered period ${windowHours.toFixed(1)}h < 168h (7 days)`);
  if (humanContacts > 0) disqualifiers.push(`${humanContacts} human operating contact(s) in window`);
  if (customerFacing && compSnaps.length === 0) disqualifiers.push("missing composition.snapshot evidence on customer-facing company");
  if (empHours > 0) disqualifiers.push(`${empHours} employee human hours recorded`);
  if (contractedDelivery) disqualifiers.push("contracted human labor used inside service delivery envelope");
  if (totalClosedObs < 50) disqualifiers.push(`closed obligations ${totalClosedObs} < 50 minimum`);
  if ((demandCoverageRatio ?? 0) < 0.95) disqualifiers.push(`demand coverage ${pct(demandCoverageRatio)} < 95%`);
  if ((acceptedOutcomeRate ?? 0) < 0.95) disqualifiers.push(`accepted outcome rate ${pct(acceptedOutcomeRate)} < 95%`);
  if (openOverdueCount > 0) disqualifiers.push(`${openOverdueCount} open overdue obligation(s)`);
  if (integrity.grade !== "A" && integrity.grade !== "B") {
    disqualifiers.push(`integrity grade ${integrity.grade} (requires A or B)`);
  }

  const zeroHumanRuntime: ZeroHumanRuntime = {
    qualifies: disqualifiers.length === 0,
    period: {
      start: new Date(winStartMs).toISOString(),
      end: new Date(asOfMs).toISOString(),
      hours: windowHours,
    },
    service_envelope: {
      domains: [...activeDomains],
      closed_obligations: totalClosedObs,
    },
    human_operating_contacts: humanContacts,
    contracted_delivery_human_labor: contractedDelivery,
    employee_human_hours: empHours,
    demand_coverage_ratio: demandCoverageRatio,
    accepted_outcome_rate: acceptedOutcomeRate,
    open_overdue_obligations: openOverdueCount,
    external_provenance_coverage: extProvCoverage,
    disqualifiers,
  };

  return {
    profile: {
      spec: "0.3",
      method: METHOD_VERSION_V03,
      company,
      level,
      axes: levels,
      scope: scopeClassV03(manifest),
      scope_basis: "declared",
      integrity: integrity.grade,
      assurance,
      window: {
        from: new Date(fromMs).toISOString(),
        to: new Date(asOfMs).toISOString(),
        days: windowDays,
        events: events.length,
      },
      limited_by,
    },
    axes,
    integrity,
    zero_human_runtime: zeroHumanRuntime,
    metrics: {
      span_days: spanDays,
      closed_obligations: totalClosedObs,
      open_overdue_obligations: openOverdueCount,
      demand_coverage_ratio: demandCoverageRatio,
      accepted_outcome_rate: acceptedOutcomeRate,
      bad_provenance_events: badProvenanceEvents.length,
      halt_drills_90d: haltDrills90d.length,
      covered_hours: windowHours,
    },
  };
}
