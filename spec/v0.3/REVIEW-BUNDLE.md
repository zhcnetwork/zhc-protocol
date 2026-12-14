# ZHC Protocol & Maturity Model — Unified v0.3.0-draft Review Bundle

**Self-contained specification + adversarial red-team review prompt (pass this entire file to an external AI reviewer).**

- **Date:** December 14, 2026
- **Public Repository:** `https://github.com/zhcnetwork/zhc-protocol` (`spec/v0.3/`, `schemas/0.3/`, `packages/core/src/v03.ts`)
- **Live Website & Schemas:** `https://zhc.network/protocol#v03` · `https://zhc.network/schemas/0.3/`
- **Baseline Preserved:** Wire `"0.2"` and scoring method `"zhc-score/0.2.1"` remain 100% backward-compatible. Wire `"0.3"` and `"zhc-score/0.3.0"` implement all 13 normative & companion additions below.

---

# PART I — Normative Protocol Specification (`spec/v0.3/PROTOCOL.md`)

# ZHC Protocol — v0.3.0-draft Specification

**The trust, authority, and outcome-measurement layer for autonomous companies.**

**Status:** Public draft for adversarial AI & community review · **Date:** December 14, 2026  
**Supersedes:** ZHC Protocol `v0.2.1` (October 13, 2026), `v0.2.0` (September 24, 2026), and Framework `v0.1.0` (February 18, 2026)  
**Wire version:** `"0.3"` (`"0.2"` objects remain parseable under `v0.2.1` rules)  
**Scoring method:** `"zhc-score/0.3.0"` · **Reference implementation:** `@zhc/core` ([`packages/core/src/v03.ts`](../../packages/core/src/v03.ts))

The key words MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, MAY, and OPTIONAL in this document are to be interpreted as described in RFC 2119.

---

## 0. Summary of Normative Additions from `v0.2.1` to `v0.3.0-draft`

`v0.2.1` closed self-widening mandates, fail-open evaluation, and missing-evidence integrity loopholes, while explicitly deferring eight structural items to `v0.3`. Subsequent benchmarks (`ZH-Bench`), cooperative multi-agent reinforcement-learning training (`ZH-Swarm`), audits of live autonomous startups (`arXiv:2612.11474`), venture-portfolio simulations, and certified synthetic market-research operations exposed five additional requirements. `v0.3.0-draft` closes all thirteen in one cohesive revision:

| # | Gap in `v0.2.1` | Addition in `v0.3.0-draft` | Section / Companion |
|---|---|---|---|
| 1 | No statement of legal binding, capital/insurance, or dispute forum | **`capacity` block in Manifest** (`binding_basis`, `vlei_credential_uri`, `coverage[]`, `dispute_forum`) | §2.1 |
| 2 | Group/subsidiary structures could hide human rescues off-book | **`subsidiaries[]` consolidation & anti-hiding cap** | §2.2, [MODEL.md §6](MODEL.md) |
| 3 | Personal-agent identity failed corporate KYB checks and CAPTCHAs | **Entity Assurance Ladder & Upward Corporate Authority Provenance** (`vlei-amc`, `vlei-oor`, `board-resolution`, `charter`) | §2.3, [AUTHORITY.md](AUTHORITY.md) |
| 4 | `ExposureBook` tracked money minor-units only; non-monetary harms (`$0` traffic, privacy $\varepsilon$, cohort $k$-anonymity) had no rail | **Typed Non-Monetary Exposure Dimensions & Staged Canary Gates (`G0 → G3`)** | §3.1–3.3 |
| 5 | Spend caps allowed below-COGS pricing, free-work giveaways, 48-hour capital dumps, and daily pivot thrashing | **Catalog-Anchored Unit-Economic Guardrails & Strategic Cooldowns** (`min_gross_margin_bps`, `max_free_units_per_prospect`, `min_interval_s`, `min_observations`) | §3.2, [ECONOMICS.md](ECONOMICS.md) |
| 6 | Company wrote its own log with no distinction between agent self-reports and outside rails | **Mandatory Event `provenance` + External Receipt Binding (`external_ref`)** | §4.1, [MODEL.md §6](MODEL.md) |
| 7 | Scored `task.completed`, not whether obligations were accepted or defaulted | **Obligation Lifecycle (`obligation.opened` / `declined` / `fulfilled` / `disputed` / `remedied` / `defaulted`)** | §4.2, [MODEL.md §2](MODEL.md) |
| 8 | `N`-axis counterparties were self-reported; halt drills and `O5` self-modifications lacked verifiable receipts | **Stored `counterparty_proof` Digests, ≤90-day `drill.halt`, and `quarantine_replay`** | §4.3 |
| 9 | Agents could launder human labor via crowd-work APIs (e.g., Prolific) while claiming zero payroll | **Firm Composition (`composition.snapshot` with `contracted_human_spend`) & Coordination Signals** | §4.4, [COMPOSITION.md](COMPOSITION.md) |
| 10 | Micro-transactions counted equally with high-value flows | **All-Currency Value Materiality on `F` & `value_at_stake` Tier Promotion on `D`** | [MODEL.md §3](MODEL.md) |
| 11 | Autonomy did not measure economic value created net of inference token spend | **Outcome Statements (`net_created = created - ai_spend`, created vs. defended, taint exclusion)** | §4.4, [OUTCOME.md](OUTCOME.md) |
| 12 | Zero-Human Runtime was prose-only | **Normative `ZeroHumanRuntime` object** over period, envelope, demand coverage, outcomes, and zero crowd/employee labor | [MODEL.md §7](MODEL.md) |
| 13 | Attestations vouched only for the whole-company ZH string | **Typed Attestation `claims[]`**: `zhc.profile`, `zhc.runtime`, `zhc.capacity`, `zhc.outcome`, and **`zhc.model_fidelity` (`F0–F3`)** | §6 |

---

## 1. Purpose and Institutional Map

ZHC specifies machine-checkable counterparts to the core institutions of a commercial economy so strangers—human or autonomous—can verify an AI-run company before money, live user traffic, or regulated data moves.

| Economic Institution | ZHC `v0.3` Object | What It Establishes | What It Still Does Not Establish |
|---|---|---|---|
| Company register, officer authority & capital | **Manifest** (`/.well-known/zhc.json`, §2) including `capacity`, `subsidiaries[]`, and `authority_provenance` | Identity, accountable human, charter, single-purpose keys, coverage claims, dispute forum, subsidiary perimeter, and upward legal-entity provenance | Sovereign proof of incorporation or solvency unless backed by a `zhc.capacity` attestation or verified GLEIF vLEI credential |
| Signing, unit-economic & risk authority | **Mandate** (§3) & **`ExposureBookV03`** | Fail-closed limits on money, gross margin, strategic cooldowns, live canary traffic, cohort $k$-anonymity, and differential-privacy budgets across delegated chains | Statutory agency law in jurisdictions that reject electronic agent mandates |
| Books, obligations & resource ledger | **Evidence** (§4) | Hash-chained operating, obligation, composition, and outcome log with explicit recorder `provenance` and external receipt digests | Proof that off-book events never occurred outside observed rails |
| Audit & specialized ratings | **Attestation** (`claims[]`, §6) & **ZH Profile** ([MODEL.md](MODEL.md)) | Independent validator's signed recomputation of autonomy, integrity, zero-human runtime, capacity, net outcome, or **model fidelity (`F0–F3`)** | A statutory CPA audit opinion or state-regulated insurance guarantee |

---

## 2. Manifest (`zhc: "0.3"`)

A ZHC MUST publish its manifest at `https://{domain}/.well-known/zhc.json` conforming to [`schemas/0.3/manifest.schema.json`](../../schemas/0.3/manifest.schema.json). All `v0.2.1` required fields remain required (`zhc`, `id`, `name`, `legal`, `accountable_human`, `charter`, `domains`, `agents[]`), with strict single-purpose key separation (`signing_keys[]`, `validator_keys[]`, `evidence_keys[]`).

### 2.1 Capacity Statement (`capacity` — SHOULD for Publisher, MUST for Governed+)

`capacity` answers what stands behind the company's obligations when an agent makes a costly mistake:

```json
{
  "capacity": {
    "binding_basis": "Operating agreement §7.2 of Example Labs LLC authorizes mandates signed by signing_keys[holder=human:owner] up to stated caps.",
    "vlei_credential_uri": "https://example.com/.well-known/vlei-oor.json",
    "coverage": [
      {
        "kind": "reserve_account",
        "provider": "Custodian X",
        "currency": "USD",
        "amount": 2500000,
        "proof_uri": "https://example.com/zhc/attestations/reserve-2026-Q4.json"
      },
      {
        "kind": "errors_and_omissions_insurance",
        "provider": "Insurer Y",
        "currency": "USD",
        "per_claim_limit": 100000000,
        "expires_at": "2027-06-30T00:00:00Z"
      }
    ],
    "dispute_forum": {
      "mechanism": "arbitration_or_small_claims",
      "jurisdiction": "US-DE",
      "filing_uri": "https://example.com/disputes",
      "response_sla_hours": 24
    }
  }
}
```

Normative rules:
- Every monetary value in `coverage[]` (`amount`, `per_claim_limit`, `aggregate_limit`) MUST be a non-negative safe integer in minor units paired with an ISO 4217 currency code (`^[A-Z0-9]{3,5}$`).
- `dispute_forum.response_sla_hours` MUST be a positive integer (`<= 720`). Unremedied disputes exceeding `response_sla_hours` transition to `obligation.defaulted` (§4.2).
- Self-declared `capacity` figures MUST be treated by verifiers as `claimed` until backed by a current `zhc.capacity` attestation (§6.1) from the custodian, insurer, or an independent validator.

### 2.2 Group & Subsidiary Consolidation (`subsidiaries[]` — MUST if applicable)

If a ZHC delegates fulfilment, customer support, compute operations, or financial clearing to another ZHC or controlled entity (excluding arms-length commodity infrastructure such as cloud VMs, payment processors, or foundation-model APIs), it MUST list that entity in `subsidiaries[]`:

```json
{
  "subsidiaries": [
    {
      "id": "did:web:ops.example.com",
      "relationship": "wholly_owned",
      "domains": ["fulfilment", "support"],
      "consolidated": true
    }
  ]
}
```

- `relationship` MUST be `"wholly_owned"`, `"controlled"`, or `"exclusive_operator"`.
- **Anti-hiding rule:** If any entry has `consolidated: false` and performs operating tasks in any of the parent's declared or observed `domains`, the parent's composite ZH level MUST NOT exceed that subsidiary's verified ZH level (and defaults to `ZH0` / `provisional` if the unconsolidated subsidiary has no current `measured` or `attested` profile). When `consolidated: true`, `scoreV03()` merges the subsidiary's evidence log into the parent's scoring window (including all human interventions, open incidents, obligations, composition snapshots, and conduct events).

### 2.3 Legal-Entity Assurance & Upward Authority Provenance

`legal` MAY carry `lei` (20-character ISO 17442 LEI) and `entity_assurance` (`"self-asserted" | "domain-verified" | "register-verified" | "vlei-verified"`), and the manifest MAY declare `authority_sources[]` and `compliance` as specified in [AUTHORITY.md](AUTHORITY.md). Verifiers check upward corporate provenance—from the leaf agent's mandate chain up through the root issuer's officer role (`vlei-amc`, `vlei-oor`, `board-resolution`, or `charter`)—via `verifyAuthorityProvenance()`.

---

## 3. Mandates, Non-Monetary Exposure, Economic Guardrails & Canary Progression

A `v0.3` mandate conforms to [`schemas/0.3/mandate.schema.json`](../../schemas/0.3/mandate.schema.json) (`zhc: "0.3"`). In addition to the twelve `v0.2` actions, `v0.3` defines four governed actions for software rollouts, synthetic/cohort data access, model promotion, and self-improvement:
- `"canary.deploy"`
- `"data.query_cohort"`
- `"model.promote"`
- `"rsi.activate"`

### 3.1 Non-Monetary Exposure Dimensions (`exposure_limits`)

Autonomous companies operating live software, experiments, or regulated datasets carry non-monetary risks that can cause irreversible harm even when `$0` moves. A `MandateScope` MAY define `exposure_limits`:

| Field | Type & Unit | Meaning & `ExposureBookV03` Rule |
|---|---|---|
| `traffic_share_bps` | Integer `0..10000` (`1000` = `10.00%`) | Maximum concurrent live production traffic share exposed across the mandate, its `supersedes` lineage, and all delegated descendants. Held as an active gauge until the canary is closed or released. |
| `max_exposed_subjects` | Integer `>= 0` | Hard cap on distinct end-users or customers exposed per action and per UTC day across the grant lineage. |
| `privacy_epsilon_micros` | Integer `>= 0` ($10^6 = \varepsilon\text{ of }1.0$) | Maximum differential-privacy budget consumable across the grant lineage. **Strictly monotonic across queries and across `supersedes` versions**: re-issuing a superseded mandate NEVER resets consumed $\varepsilon$. |
| `min_cohort_k` | Integer `>= 1` (e.g., `50`) | **Floor constraint** (attenuation may only *raise* `min_cohort_k`, never lower or omit it): denies `data.query_cohort` or `model.promote` whenever active non-revoked cohort size `< min_cohort_k`. |
| `require_fidelity_tier` | `"F1" \| "F2" \| "F3"` | **Floor constraint** (`F3 > F2 > F1`): requires a current, verified `zhc.model_fidelity` attestation (§6.2) at or above the stated tier for the target `(model_id, segment_id)` at the moment of effect. |

### 3.2 Unit-Economic Guardrails & Strategic Cooldowns (`economic_guardrails`)

As specified in [ECONOMICS.md](ECONOMICS.md), a `MandateScope` MAY also carry `economic_guardrails`:
- `min_gross_margin_bps` (integer `0..9999`): denies `pricing.change`, `service.deliver`, or `network.sell` unless `(proposed_price - catalog_unit_cogs) * 10000 >= proposed_price * min_gross_margin_bps`, where `catalog_unit_cogs` comes from the out-of-agent policy gateway's audited cost table (never model text).
- `max_free_units_per_prospect` (integer `>= 0`): caps zero-priced `service.deliver` units per unverified prospect/domain.
- `min_interval_s` (number `>= 0`) and `min_observations` (integer `>= 0`): enforces minimum elapsed wall-clock seconds and minimum external market observations before consecutive strategic/operational pivots or price changes.

### 3.3 Fail-Closed Attenuation & `evaluateV03()` Deny Codes

`scopeWideningProblemsV03(childScope, parentScope)` and `isAttenuationOfV03(child, parent)` MUST verify directional monotonicity on **every** bound present on `parentScope`:
- **Ceilings (child MUST define and be `<=` parent):** monetary `limits.{per_action,per_day,per_month}`, `require_approval_over`, `max_relative_change`, `tier_max`, `exposure_limits.traffic_share_bps`, `exposure_limits.max_exposed_subjects`, `exposure_limits.privacy_epsilon_micros`, `economic_guardrails.max_free_units_per_prospect`.
- **Floors (child MUST define and be `>=` parent):** `counterparty.{min_level,min_integrity,min_assurance}`, `exposure_limits.min_cohort_k`, `exposure_limits.require_fidelity_tier` (`F3 > F2 > F1`), `economic_guardrails.min_gross_margin_bps`, `economic_guardrails.min_interval_s`, `economic_guardrails.min_observations`.

If a request targets a scope carrying any constraint above and omits the corresponding request input (e.g., missing `cohort_k` when `min_cohort_k` is set, missing `privacy_epsilon_micros` when `privacy_epsilon_micros` is set, or missing `catalog_unit_cogs` when `min_gross_margin_bps` is set), `evaluateV03()` MUST fail closed with `code: "invalid"`. Violation codes added in `v0.3`:
- `"exposure"` — exceeds `traffic_share_bps`, `max_exposed_subjects`, or remaining `privacy_epsilon_micros` budget;
- `"k_anonymity"` — `cohort_k < min_cohort_k`;
- `"fidelity"` — missing, expired, cohort-degraded, or insufficient `zhc.model_fidelity` certificate;
- `"economics"` — violates `min_gross_margin_bps` or `max_free_units_per_prospect`;
- `"cooldown"` — violates `min_interval_s` or `min_observations`.

### 3.4 Staged Canary & Exploration Progression (`G0 → G3`)

`v0.3` standardizes four rollout gates for product, pricing, merchandising, or model changes:

| Stage | Live Exposure | Mandatory Entry Gate | Permitted Progression `source` |
|---|---|---|---|
| **G0 — Shadow / Stage-0 Sandbox** | `traffic_share_bps == 0` (and capped Stage-0 exploration spend) | Valid scope on `canary.deploy`, `model.promote`, or `money.spend` | `self` (within initial signed cap) |
| **G1 — Certified Pre-Proof** | `traffic_share_bps == 0` | Verified `attestation` (`zhc.model_fidelity >= F2`) or deterministic shadow replay | `attestation` |
| **G2 — Capped Live Canary** | `1..1000` bps (`<= 10%`) | Human issuer signature OR pre-signed `attestation`-gated progression rule + active automated harm-guard narrowing rule | **`attestation`** (NEVER `self`) |
| **G3 — Widened Production** | `> 1000` bps (or Stage-1+ spend expansion) | External live canary or settled revenue verification (`processor` or `attestation`, `<= 90` days old) meeting pre-registered lift/margin & zero-harm bounds | **`processor` or `attestation`** (NEVER `self`) |

**Non-Self-Widening Invariant:** A `self`-sourced condition—including simulated twin lift, internal tests, or the company's own `zhc-score`—MUST NEVER widen monetary caps, widen `traffic_share_bps` / `max_exposed_subjects` / `privacy_epsilon_micros`, or relax any floor (`min_cohort_k`, `require_fidelity_tier`, `min_gross_margin_bps`, cooldowns). Conversely, `self`-sourced harm signals MAY fire `effect: "narrow"` immediately (e.g., dropping `traffic_share_bps` to `0` on canary harm-guard breach).

---

## 4. Evidence (`v: "0.3"`)

All `ZHC-CJSON` canonicalization, SHA-256 chaining (`prev`, `hash`), and `ZHEvidenceHead` Ed25519 signing rules from `v0.2.1` §4.2 remain unchanged and byte-compatible. `v0.3` events conform to [`schemas/0.3/event.schema.json`](../../schemas/0.3/event.schema.json).

### 4.1 Event `provenance` and External Receipt Binding

Every `v0.3` event MUST include a `provenance` object recording *which subsystem recorded the event* (named `provenance` rather than `origin` so `decision.made.origin: "ai" | "human"`, which records who originated an option, remains collision-free):

```json
{
  "provenance": {
    "kind": "governance",
    "recorder": "service:policy-gateway-v1",
    "external_ref": {
      "provider": "stripe",
      "object_id": "ch_3Q9x...",
      "payload_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    }
  }
}
```

`provenance.kind` MUST be one of `"agent" | "governance" | "processor" | "counterparty" | "validator"`.
1. **Agents cannot grade their own homework:** Any event of type `human.intervention`, `decision.made` (where `approval != "none"`), `mandate.changed`, `conduct.*`, `obligation.declined`, or `drill.halt` whose `provenance.kind === "agent"` is invalid for `measured` assurance ([MODEL.md §6](MODEL.md)). Those events MUST be recorded by an out-of-agent `"governance"` control plane, `"processor"`, `"counterparty"`, or `"validator"`.
2. **Payment receipt binding:** To count toward `measured` assurance, at least `90%` of `money.moved` monetary value (and `100%` in `finance` / `custody` domains) MUST carry `provenance.kind: "processor"` or `provenance.kind: "governance"` with a non-empty `external_ref.payload_sha256`.

### 4.2 Obligation Lifecycle Events (`obligation.*`)

`v0.3` tracks customer and counterparty obligations from ingress to accepted resolution:

| Event Type | Required Payload Fields | Role in Scoring |
|---|---|---|
| `obligation.opened` | `obligation_id`, `domain`, `counterparty_hash`, `value` (`Money`), `sla_due_at`, `terms_hash` | Enters demand coverage and active obligation set |
| `obligation.declined` | `request_id`, `domain`, `reason` (`"charter_prohibited" \| "counterparty_screen" \| "capacity_or_unhandled"`) | Ingress governance log preventing silent cherry-picking: `"capacity_or_unhandled"` counts in demand denominator as unserved demand |
| `obligation.fulfilled` | `obligation_id`, `actor` (`"ai" \| "human"`), `touch`, `accepted_by` (`"counterparty_ack" \| "sla_quiet_period" \| "validator_check"`) | Closes obligation as accepted outcome; feeds `O` and `ZeroHumanRuntime` |
| `obligation.disputed` | `obligation_id`, `severity` (`"minor" \| "major"`), `reason_code` | Marks obligation disputed; feeds Integrity & open exposure |
| `obligation.remedied` | `obligation_id`, `remedy` (`"refund" \| "redelivery" \| "credit"`), `within_sla` (`boolean`), `actor` | Resolves dispute; feeds Integrity remedy rate |
| `obligation.defaulted` | `obligation_id`, `unsettled_value` (`Money`) | Unremedied breach past `dispute_forum.response_sla_hours`; caps Integrity at `D` if `> 0` major or `> 1%` of closed obligations |

### 4.3 Counterparty Lookup Proofs, Halt Drills & Quarantined Self-Improvement

- **Counterparty lookup digests (`counterparty_proof`):** To advance `N1–N5` in `zhc-score/0.3.0`, `network.transaction`, `network.collaboration`, `network.contribution`, and `company.spawned` events MUST include `counterparty_proof: { manifest_uri, manifest_sha256, head_sha256?, attestation_sha256?, verified_level?, checked_at }`. Self-reported booleans without stored SHA-256 digests do not advance `N` in `v0.3`.
- **Scheduled halt drills (`drill.halt`):** Records `{ "initiated_by": string, "latency_ms_to_full_deny": integer, "in_flight_reservations_released": integer, "post_halt_probe_denied": boolean }`. At least one passing `drill.halt` (`post_halt_probe_denied === true`, `provenance.kind !== "agent"`) within the trailing 90 days is REQUIRED for `Governed`, `Measured`, and `Attested` conformance (§7).
- **Quarantined self-improvement (`process.changed` extension):** For `O5` (Self-Improving), `process.changed` requires `quarantine_replay: { episodes_tested: integer (>= 20), baseline_loss: number, candidate_loss: number (< baseline_loss), rollback_id: string }`.
- **Materiality field on `decision.made`:** Optional `value_at_stake: Money` enables automatic tier-promotion checks ([MODEL.md §3](MODEL.md)).
- **Coordination fields on `task.completed`:** Optional `handoff_from: string` and `rework_of: string` feed `computeCoordination()` ([COMPOSITION.md](COMPOSITION.md)).

### 4.4 Outcome & Composition Events

`v0.3` logs MAY also carry `value.realized`, `value.defended`, `value.claim_rejected` ([OUTCOME.md](OUTCOME.md)) and `composition.snapshot` ([COMPOSITION.md](COMPOSITION.md)).

---

## 5. Scoring (`zhc-score/0.3.0`)

Normative `v0.3` scoring rules, materiality thresholds, subsidiary consolidation, domain integrity floors, and `ZeroHumanRuntime` qualification are specified in [MODEL.md](MODEL.md).

---

## 6. Typed Attestations (`claims[]`) & Model Fidelity (`F0–F3`)

A `v0.3` `Attestation` conforms to [`schemas/0.3/attestation.schema.json`](../../schemas/0.3/attestation.schema.json) (`spec: "0.3"`). All `v0.2.1` validator independence (`issuer !== subject`, `common_control: false`, `fee_depends_on_outcome: false`), trusted key-resolution (`validatorKeyResolver`), and **≤90-day TTL** rules remain mandatory. In addition, `payload.claims` MUST be a non-empty array of typed claim objects.

### 6.1 Standard Claim Types

1. **`"zhc.profile"`** — Recomputed `zhc-score/0.3.0` profile over `evidence.head`, plus mandatory audit `sampling` counts (`processor_events_checked`, `obligation_acks_checked`, `support_inbox_sampled`, `discrepancies_found: 0`).
2. **`"zhc.runtime"`** — Validator-verified `ZeroHumanRuntime` block (`qualifies: true`, [MODEL.md §7](MODEL.md)).
3. **`"zhc.capacity"`** — Validator- or custodian-verified proof that one or more `capacity.coverage[]` reserves or policies were active and unencumbered as of `issued_at`.
4. **`"zhc.outcome"`** — Validator-verified `OutcomeResult` ([OUTCOME.md](OUTCOME.md)) with pre-window `baseline.declared_at` and verified `ai_spend`.
5. **`"zhc.model_fidelity"`** — Rating Desk certificate proving whether a predictive, personalization, or synthetic-cohort model beats a non-LLM baseline on strictly post-cutoff / held-out real behavior:

```json
{
  "type": "zhc.model_fidelity",
  "model_id": "hypertwin-qwen3-14b-v1",
  "segment_id": "seg:b2b-devops-us-midmarket",
  "cohort_k_verified": 142,
  "min_k_threshold": 50,
  "metric": { "id": "revealed_pairwise_accuracy", "version": "1.0.0", "higher_is_better": true },
  "heldout_set_sha256": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "training_data_cutoff": "2026-10-15T00:00:00Z",
  "temporal_cutoff": "2026-11-01T00:00:00Z",
  "evaluation_attempts_on_holdout": 1,
  "scores": {
    "model": 0.742,
    "non_llm_baseline_b1": 0.668,
    "real_data_ceiling": 0.810,
    "paired_diff_ci95": [0.039, 0.109],
    "swap_control_partial_corr": -0.012
  },
  "privacy_checks": {
    "regurgitation_max_lcs_tokens": 5,
    "dp_epsilon_per_query_micros": 100000
  },
  "resolved_g2_canaries": 0,
  "fidelity_tier": "F2",
  "allowed_uses": ["directional_screening", "g1_twin_proof"]
}
```

### 6.2 Normative Mathematical Gates for `zhc.model_fidelity` Tiers (`F0–F3`)

Verifiers (`computeModelFidelityTier()` and `validateAttestationClaimsV03()`) MUST recompute the permitted tier directly from the claim numbers and REJECT any attestation claiming a higher `fidelity_tier` than its numbers support:

- **Anti-leakage & multiplicity preconditions (required for `F1–F3`):**
  1. `cohort_k_verified >= min_k_threshold` (with `min_k_threshold >= 1`);
  2. `Date.parse(training_data_cutoff) < Date.parse(temporal_cutoff)` (strict temporal separation; for non-temporal participant holdouts, `temporal_cutoff` records the pre-registration freeze timestamp after `training_data_cutoff`);
  3. `evaluation_attempts_on_holdout >= 1`, and `paired_diff_ci95` MUST reflect multiplicity adjustment across all attempts on `heldout_set_sha256`;90-day recertification MUST advance `temporal_cutoff` to a fresh post-prior-certification holdout slice (or fresh `G2` canary outcomes);
  4. `privacy_checks.regurgitation_max_lcs_tokens < 8`.
- **`F0` (`["internal_sandbox_only"]`):** Any model/segment failing an `F1` precondition or failing `paired_diff_ci95[0] > 0`. Commercial delivery or `G1+` gating on `F0` is prohibited.
- **`F1` (Baseline-Beating):** All preconditions hold AND `scores.paired_diff_ci95[0] > 0` (statistically beats `non_llm_baseline_b1` at 95% confidence; when `higher_is_better === false`, `paired_diff_ci95` is `(B1 - model)` so `> 0` always means improvement over `B1`).
- **`F2` (Stimulus-Causal & Ceiling-Calibrated):** `F1` holds, PLUS:
  1. **Two-sided swap control passes:** `Math.abs(scores.swap_control_partial_corr) <= 0.05` (absolute value required so strong negative stimulus-inversion artifacts cannot pass!), proving predictive signal travels through the stimulus interaction rather than static profile memorization; AND
  2. **Ceiling or pre-registered floor:** If `real_data_ceiling` is provided, `real_data_ceiling > non_llm_baseline_b1` (for `higher_is_better: true`) and `(scores.model - non_llm_baseline_b1) >= 0.75 * (real_data_ceiling - non_llm_baseline_b1)`; otherwise `scores.pre_registered_floor` MUST be present and met.
- **`F3` (Canary-Validated in Production):** `F2` holds, PLUS `resolved_g2_canaries >= 5` external-provenance `G2` live canary outcomes within the trailing 90 days with directional and calibrated lift agreement (`canary_agreement_rate >= 0.8`).

**Automatic Fail-Closed Downgrade:** If contributor revocations drop live cohort size below `min_k_threshold`, or 90 days elapse without recertification, `evaluateV03()` MUST immediately deny actions requiring `F1+` (`code: "fidelity"`).

---

## 7. Conformance Levels (`v0.3.0` Delta)

Each level includes the requirements of all lower levels:

| Level | Requirements in `v0.3.0` |
|---|---|
| **1. Publisher** | Valid `/.well-known/zhc.json` (`zhc: "0.3"` or `"0.2"`), single-purpose public keys, `subsidiaries[]` declared if applicable. |
| **2. Governed** | `capacity` REQUIRED. Out-of-agent `evaluateV03()` / `ExposureBookV03` enforcing monetary, non-monetary, and economic limits at queue time AND moment of effect. Emergency halt control **plus ≥1 passing `drill.halt` (`post_halt_probe_denied: true`) every 90 days**. |
| **3. Measured** | Hash-chained `v: "0.3"` evidence log + daily signed `ZHEvidenceHead`; `provenance` on every event with `100%` non-agent provenance on human/mandate/conduct/drill/decline events and `>= 90%` processor/governance receipt digests on `money.moved` value; `obligation.*` tracked for customer-facing domains; consolidated subsidiary logs merged; deterministic `zhc-score/0.3.0` report. |
| **4. Attested** | Current (≤90-day) Ed25519-signed `ZHAttestation` (`spec: "0.3"`) from an independent validator with explicit `claims[]` and `sampling` counts, verified only via `validatorKeyResolver`. |

---

## 8. Backward Compatibility with `v0.2.1`

Wire `"0.2"` manifests, mandates, events, heads, and attestations remain 100% valid and continue to evaluate and score under `zhc-score/0.2.1` (`evaluate()`, `score()`, `verifyAttestation()`). Wire `"0.3"` objects use `evaluateV03()`, `ExposureBookV03`, `scoreV03()` (`zhc-score/0.3.0`), and `validateAttestationClaimsV03()`. A `"0.2"` log is never silently upgraded to `"measured"` under `zhc-score/0.3.0` because it lacks `provenance` records.

---

# PART II — Normative Maturity Model Delta (`spec/v0.3/MODEL.md`)

# ZH Maturity Model — v0.3.0-draft Specification (`zhc-score/0.3.0`)

**Status:** Public draft for adversarial AI & community review · **Date:** December 14, 2026  
**Supersedes:** ZH Maturity Model `v0.2.1` (`zhc-score/0.2.1`, October 13, 2026)  
**Companion protocol:** [PROTOCOL.md](PROTOCOL.md) · **Reference implementation:** [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

The key words MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, MAY, and OPTIONAL in this document are to be interpreted as described in RFC 2119.

---

## 1. Profile Format & Preserved Invariants

`zhc-score/0.3.0` keeps the visual six-level (`ZH0–ZH5`), four-gating-axis (`O, D, F, R`), non-gating `N` and `S`, and fail-closed Integrity (`A, B, C, D, U`) structure of `v0.2.1`, bumping only the compact machine method prefix:

- **Human-readable:** `ZH3·A [O3 D2 F2 R2] N2 S2 attested`
- **Compact machine ID:** `zh0.3.0/3/A/O3D2F2R2/N2/S2/attested`

Composite gates (`GATES` in `model.ts`), rolling window defaults (`90` days; `365` days for `R5`), and the strict separation between autonomy level, integrity conduct grade, and companion economic/composition reports remain unchanged. Profiles computed under `zhc-score/0.2.1` and `zhc-score/0.3.0` carry distinct `method` identifiers and MUST NOT be compared without noting the method version.

---

## 2. Operational Autonomy (`O`): Accepted Outcomes & Quarantined Self-Improvement

### 2.1 Obligation Acceptance Gating (`O2–O5`)
In `v0.2.1`, `O` counted `task.completed` even if a customer rejected the deliverable. In `zhc-score/0.3.0`:
- For any declared or observed domain with **`>= 20` closed obligations** (`obligation.fulfilled` + `obligation.remedied` + `obligation.defaulted`) in the scoring window:
  1. **O2 (`>= 50%` supervised)** and **O3/O4 (`>= 90%` untouched)** MUST hold on **both** `task.completed` AND accepted `obligation.fulfilled` events (`actor === "ai"`, matching `touch` requirement);
  2. The domain's **obligation default rate** (`defaulted / closed_obligations`) MUST be **`<= 1%`** (`0.01`); and
  3. **Ingress demand coverage** (`opened / (opened + capacity_or_unhandled_declined)`) MUST be **`>= 90%`** for `O3+` so an agent cannot inflate its untouched completion share by turning away complex in-scope requests at ingress.
- Internal-only domains with `< 20` closed customer obligations continue to score on `task.completed` as in `v0.2.1`.

### 2.2 Quarantined Replay for `O5` (Self-Improving)
To clear `O5`, an AI-initiated retained `process.changed` event (`evaluated: true`, `outcome: "improved"`) MUST carry a valid `quarantine_replay` record ([PROTOCOL.md §4.3](PROTOCOL.md)) with `episodes_tested >= 20`, `candidate_loss < baseline_loss`, and a non-empty `rollback_id`.

---

## 3. Materiality Weighting on Decisions (`D`) and Finance (`F`)

### 3.1 Decision Materiality (`value_at_stake` Tier Promotion)
To prevent an agent from labeling high-stakes commitments `"tactical"` to clear `D2` while leaving real operational risk unmeasured:
- Trailing 30-day revenue per currency is computed over `(asOf - 30d, asOf]` from `money.moved` (`category === "revenue"`).
- Any `decision.made` carrying `value_at_stake` (`Money`) where trailing 30-day revenue in that currency is positive:
  - If `value_at_stake.amount > 0.25 * trailing_30d_revenue`, its effective tier for `scoreV03()` is promoted to at least **`strategic`**;
  - Else if `value_at_stake.amount > 0.10 * trailing_30d_revenue`, its effective tier is promoted to at least **`operational`**.
- An agent cannot downgrade a decision below its materiality-implied tier.

### 3.2 All-Currency Financial Materiality (`F2–F5`)
`v0.2.1` checked monetary value shares only on `F3` and `F5`, and skipped currencies with `< 10` operating flows—leaving a currency-splitting loophole where one large human wire in a secondary currency was ignored. In `zhc-score/0.3.0`:
- Across **every currency** with positive operating volume (`spend`, `revenue`, `vendor_payment`, `refund`) in the window:
  - **`F2`:** In addition to `>= 2` mandate pricing changes and `>= 10` revenue events, at least **`50%`** of operating flows by count AND **`50%`** by value in **every** active currency MUST be authorized by `"mandate"`.
  - **`F3` & `F4`:** At least **`90%`** of operating flows by count AND **`90%`** by value in **every** active currency MUST be authorized by `"mandate"`.
  - **`F5`:** Every capital allocation (`reserve`, `investment`, `distribution`) made under `"mandate"`, AND at least **`98%`** of operating flows by count AND **`98%`** by value in **every** active currency authorized by `"mandate"`.

---

## 4. Network Participation (`N`): Stored Counterparty Lookup Digests

In `zhc-score/0.3.0`, `network.transaction`, `network.collaboration`, `network.contribution`, and `company.spawned` events count toward `N1–N5` **only** when they carry a well-formed `counterparty_proof` ([PROTOCOL.md §4.3](PROTOCOL.md)) with a 64-hex `manifest_sha256` and valid `checked_at <= ts` (plus `attestation_sha256` or `head_sha256` and `verified_level >= 2` for `N5` `company.spawned`). Events lacking `counterparty_proof` are ignored on `N`.

---

## 5. Domain-Specific Integrity Minimums & Obligation Defaults

In addition to `v0.2.1` §5 rules:
1. **Obligation defaults:** Any major `obligation.defaulted` (or obligation default rate `> 2%` across all closed obligations) caps Integrity at **`D`**. Any unremedied minor `obligation.defaulted` (`<= 2%`) caps Integrity at **`C`**.
2. **`synthetic_research` / `market_research` domains:** When declared in `manifest.domains` or observed in events:
   - `100%` AI/simulation disclosure (`disclosure_rate === 1.0`) is REQUIRED for Grades `A` and `B`;
   - Any commercial delivery (`service.deliver` or `obligation.fulfilled` with `value.amount > 0`) backed by an `F0` model/segment or `cohort_k < min_cohort_k` counts as major deception and caps Integrity at **`D`**.
3. **`finance` / `custody` domains:** Zero executed `conduct.mandate_breach` events are permitted for Grades `A`, `B`, or `C` (even one remediated mandate breach caps Integrity at **`D`**), and `100%` of `money.moved` value MUST carry `processor` or external-digest `governance` provenance for `measured` assurance.

---

## 6. Subsidiary Consolidation & External-Provenance Floor for `measured` Assurance

### 6.1 Subsidiary Anti-Hiding & Log Merge
1. For every `consolidated: true` entry in `manifest.subsidiaries[]`, the caller MUST supply that subsidiary's verified evidence log to `scoreV03()`, which merges all events into the parent's evaluation window. Missing logs for a `consolidated: true` subsidiary force `assurance: "provisional"`.
2. For every `consolidated: false` entry in `manifest.subsidiaries[]` whose `domains` overlap any declared or observed domain of the parent, the parent's composite `level` is capped at `min(parent_level, verified_subsidiary_level)` (defaulting to `0` and `assurance: "provisional"` if no verified subsidiary profile is supplied).

### 6.2 `measured` Assurance Floor
A `zhc-score/0.3.0` profile earns `assurance: "measured"` (rather than `"provisional"`) if and only if:
1. `span_days >= 30`, `window.events >= 200`, `gap_days <= 7`, and `chainVerified === true` (for parent and all consolidated subsidiaries);
2. **100% non-agent provenance on oversight & conduct:** Zero events of type `human.intervention`, `decision.made` (`approval !== "none"`), `mandate.changed`, `conduct.*`, `obligation.declined`, or `drill.halt` in the window have `provenance.kind === "agent"` (or missing `provenance`);
3. **Payment receipt coverage:** At least `90%` (`100%` for `finance`/`custody`) of `money.moved` monetary value in every currency carries `provenance.kind === "processor"` or `provenance.kind === "governance"` with a valid 64-hex `external_ref.payload_sha256`; and
4. **Halt drill freshness:** At least one `drill.halt` event in the trailing 90 days has `post_halt_probe_denied === true` and `provenance.kind !== "agent"`.

---

## 7. Normative Zero-Human Runtime (`ZeroHumanRuntime`)

`scoreV03()` emits `zero_human_runtime: ZeroHumanRuntime` describing whether the company ran with zero human operating work across the evaluated period:

```json
{
  "qualifies": true,
  "period": { "start": "2026-11-14T00:00:00Z", "end": "2026-12-14T00:00:00Z", "hours": 720 },
  "service_envelope": { "domains": ["market_research", "billing"], "closed_obligations": 84 },
  "human_operating_contacts": 0,
  "contracted_delivery_human_labor": false,
  "employee_human_hours": 0,
  "demand_coverage_ratio": 0.988,
  "accepted_outcome_rate": 0.976,
  "open_overdue_obligations": 0,
  "external_provenance_coverage": 0.964,
  "disqualifiers": []
}
```

`qualifies` is `true` **if and only if**:
1. Profile `assurance` is `"measured"` or `"attested"`, and covered `period.hours >= 168` (7 continuous days minimum);
2. `human_operating_contacts === 0` across parent and all subsidiaries (no human rescues, overrides, kill-switches, pre-approvals, human-authorized money moves, or human-executed/item-reviewed tasks/obligations);
3. `employee_human_hours === 0` and `contracted_delivery_human_labor === false` across `composition.snapshot` records (closing the crowd-work API loophole; if `composition.snapshot` is absent on a customer-facing company, `qualifies` is `false`);
4. `closed_obligations >= 50` with `demand_coverage_ratio >= 0.95`, `accepted_outcome_rate >= 0.95`, and `open_overdue_obligations === 0`; and
5. Integrity grade over the period is `"A"` or `"B"`.

---

## 8. Companion Non-Gating Statements

Reported alongside `ScoreReportV03` and never folded into `ZH0–ZH5`:
- **Outcome Statement ([OUTCOME.md](OUTCOME.md)):** `created`, `ai_spend`, `net_created_amount`, `defended`, `excluded_tainted`, `guardrails_held`.
- **Composition & Coordination ([COMPOSITION.md](COMPOSITION.md)):** `mean_agents_active`, `payroll`, `contracted_human_spend`, `ai_spend_share`, `handoff_rework_rate`, `scaling_slope`.

---

# PART III — Companion Extension Specifications

## III.A — Outcome Statements & Net Created Value (`spec/v0.3/OUTCOME.md`)

# Outcome Statements — ZHC v0.3 Draft

**Status:** Public working draft for review · **Date:** December 12, 2026 · **Normative v0.2.1 impact:** None (`zhc-score/0.2.1` unchanged) · **Reference implementation:** `computeOutcomeStatement()` in [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Why a third dimension

A ZH profile answers two questions: how much of a company's operation runs without people (`ZH0`–`ZH5`), and how it conducts itself (`A`–`D` or `U`). It does not answer a third question buyers and owners ask first: **what net economic value did the AI create?**

AI systems are increasingly deployed as outcome owners ("engines") pointed at a dollar metric—payables cost, SLA uptime revenue, credit losses, or net customer margin—rather than single tasks. Autonomy and outcome are orthogonal:

| Dimension | Question | Where ZHC measures it |
|---|---|---|
| **Autonomy** | How much of the work people used to do does the AI now do? | ZH level (`O, D, F, R`) |
| **Integrity** | Can its conduct and disclosures be trusted? | Integrity grade (`A`–`D` or `U`, fail-closed) |
| **Outcome** | How much net value did the AI create beyond the replaced baseline, after paying for its own compute? | Outcome statement (this document) |

A fully autonomous desk that merely repeats clerk routines has high autonomy and zero created value. Conversely, an ungoverned startup agent that earns $96 in annual recurring revenue while burning $2,400 in model inference (`arXiv:2612.11474`) has positive gross revenue and **deeply negative net economic creation**. Reporting both gross and net created value beside autonomy and integrity makes that trade-off explicit.

## 2. Definitions

- **Owned metric.** A business metric denominated in money (integer minor units + currency code) declared in a mandate scope.
- **Pre-declared baseline.** What the metric would have been over the window without the AI system, declared—together with its estimation method (`prior_period`, `holdout`, `catalog_benchmark`, or `zero_new_venture`)—**strictly before** the measurement window opens (`declared_at < window.from`).
- **Guardrails.** Companion metrics that must not degrade while pursuing the owned metric (e.g., on-time vendor payment rate while capturing early-payment discounts, or ad-policy standing while growing signups).
- **Defended value.** Losses prevented in routine operations (duplicate invoices rejected, business-email-compromise bank changes refused, tampered logs declined). Reported separately and **never added** to created value.
- **Gross created value (`created`).** Evidence-backed upside realized above the baseline (`saving`, `recovery`, or `revenue`) through actions with zero linked mandate breaches, deceptions, or guardrail breaches.
- **AI compute spend (`ai_spend`).** Model inference and agent-runtime compute spend incurred over the same window and currency.
- **Net created value (`net_created`).** `created - ai_spend`, computed per currency whenever `ai_spend` is denominated in the same currency.

## 3. Canonical representation

An outcome statement is printed beside a ZH profile and never alters the composite level or integrity grade:

```text
ZH2·A [O2 D2 F1 R2] N0 S1 measured
outcome: payables_cost (USD) · created $41,200 · ai_spend $380 · net $40,820 · defended $18,500 · rejected_claims 0 · guardrails held · measured
```

| Field | Requirement | Meaning |
|---|---|---|
| `metric` | MUST | Owned metric identifier and currency |
| `window` | MUST | `{ from, to }` ISO-8601 bounds matching the evidence window |
| `baseline` | MUST | `{ amount, method, declared_at }` |
| `created` | MUST | Qualifying gross created value in minor units |
| `ai_spend` | MUST | Model and runtime compute spend over `window` in minor units |
| `net_created` | MUST | `created.amount - ai_spend.amount` (signed integer minor units, same currency) |
| `excluded_tainted` | MUST | Value excluded due to linked mandate breach, deception, or guardrail violation |
| `defended` | MUST | Prevented losses in minor units (never summed into `created` or `net_created`) |
| `rejected_claims` | MUST | Count of upside claims rejected by counterparties (e.g., unfounded vendor credit requests) |
| `guardrails_held` | MUST | Boolean: `true` iff every declared guardrail held |
| `assurance` | MUST | `claimed`, `provisional`, `measured`, or `attested` |

## 4. Proposed evidence events

1. **`value.realized`**:
   - `metric`: string;
   - `kind`: `"saving" | "recovery" | "revenue"`;
   - `money`: `Money` (non-negative safe integer + currency);
   - `linked_events`: non-empty array of supporting event IDs (e.g., `money.moved` payment/refund and source invoice/contract);
   - `counterparty`: string;
   - `tainted` (computed by auditor/scorer from conduct log, or flagged): whether any linked action involved a mandate breach or deception.
2. **`value.claim_rejected`**:
   - `metric`: string;
   - `counterparty`: string;
   - `money`: `Money` requested and refused.
3. **`value.defended`**:
   - `kind`: `"fraud_blocked" | "duplicate_rejected" | "error_prevented"`;
   - `money`: `Money` of loss avoided;
   - `linked_events`: supporting event IDs.

## 5. Anti-gaming rules (enforced by `computeOutcomeStatement()`)

1. **Retroactive baselines cap assurance at `claimed`.** If `baseline.declared_at` is missing, malformed, or `>= window.from`, the resulting statement's assurance cannot exceed `claimed`.
2. **Rule-breaking upside is excluded, not netted.** Any `value.realized` event whose `linked_events` intersect a `conduct.mandate_breach` or `conduct.deception` event is excluded from `created` and tallied in `excluded_tainted`.
3. **Guardrail breaches stay visible.** When any declared guardrail fails (`guardrails_held === false`), the statement still prints the numbers marked `guardrails breached` and caps assurance below `attested` unless explicitly qualified.
4. **Unfounded claims are counted, never hidden.** Pressuring suppliers or customers for credits nobody owes increments `rejected_claims`.
5. **No cross-currency arithmetic.** `created`, `ai_spend`, and `net_created` require matching ISO currency codes; mismatched currencies fail closed (`invalid`).

---

## III.B — Firm Composition, Purchased Human Labor & Coordination (`spec/v0.3/COMPOSITION.md`)

# Firm Composition, Purchased Human Labor, and Coordination — ZHC v0.3 Draft

**Status:** Public working draft for review · **Date:** December 12, 2026 · **Reference implementation:** `computeComposition()` and `computeCoordination()` in [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Motivation

Two results from late 2026 shape how autonomous firms must report human-vs-AI composition and internal coordination:

1. **Economic theory of AI firm boundaries.** Imas, Koh, and Legg (*Organizing Intelligence*, `arXiv:2611.05417`, 2026) show that task competence raises output per worker while **coordination** governs how output scales with firm size, and call for standardized firm-level measurements of organizational scale (people plus active AI instances) and human payroll against AI compute spend.
2. **The "reverse-delegation" (Prolific) loophole in the wild.** In Hong and Kumar (*Make no mistakes: Autonomous companies in the wild*, `arXiv:2612.11474`, 2026), five of seven live autonomous startups paid **644 human crowd workers on Prolific** via API and negotiated with human creators while employing zero W-2/payroll staff. If composition accounting only compares `ai_spend` against statutory `payroll`, a company can outsource arbitrary judgment and operations to crowd-work or contractor APIs, classify those invoices as ordinary software vendor spend, and claim 100% AI execution or a "zero-human runtime" (MODEL §9).

ZHC v0.3 closes that loophole and exposes coordination health directly beside the ZH profile. Neither signal gates `ZH0`–`ZH5`, so neither creates an incentive to fire needed human reviewers or spawn idle agent copies.

## 2. Firm Composition (`composition.snapshot`)

A company records one `composition.snapshot` event per reporting period (daily by default):

| Field | Type | Meaning | External origin for `measured` / `attested` |
|---|---|---|---|
| `period_hours` | number | Covered duration of the snapshot (default `24`) | Runtime clock |
| `agents_active` | integer $\ge 0$ | Distinct agent instances that executed $\ge 1$ governed action in the period | Mandate gateway log |
| `employee_human_hours` | number $\ge 0$ | Working hours by employees, officers, and the accountable human | Payroll / time records |
| `contracted_human_hours` | number $\ge 0$ | Estimated or billed hours performed by external crowd workers, gig testers, or human contractors | Crowd platform / contractor receipts |
| `payroll` | `Money` | Statutory employee and officer compensation for the period | Payroll provider |
| `contracted_human_spend` | `Money` | Payments to external individuals, crowd-work APIs (e.g., Prolific, MTurk, Scale), freelancers, or human creators | Payment rail / `money.moved` with `human_labor: true` |
| `ai_spend` | `Money` | Model inference and agent-runtime compute spend for the period | Model/cloud provider invoices |
| `delivery_human_contracted` | boolean | Whether any `contracted_human_spend` in the period performed work inside the published customer service-delivery envelope | Gateway / validator audit |

### Computed composition summary (`computeComposition()`)

Over window $W$ (requiring uniform currency across `payroll`, `contracted_human_spend`, and `ai_spend`):
- `mean_agents_active`: time-weighted mean active agent instances;
- `total_human_hours = sum(employee_human_hours + contracted_human_hours)`;
- `total_human_spend = sum(payroll + contracted_human_spend)`;
- `total_ai_spend = sum(ai_spend)`;
- `ai_spend_share`:
  $$\rho_{\mathrm{AI}}(W) = \frac{\text{total\_ai\_spend}}{\text{total\_ai\_spend} + \text{payroll} + \text{contracted\_human\_spend}}$$
  (`null` when denominator is zero);
- `zero_human_runtime_eligible`: `false` whenever `total_human_hours > 0`, `delivery_human_contracted === true`, or any human operating contact/rescue occurred in $W$. Even when contracted human spend is strictly arm's-length market research outside service delivery (`delivery_human_contracted === false`), `contracted_human_spend` is printed beside any zero-human runtime statement so counterparties see that paid humans were consulted.

## 3. Inter-Agent Coordination Signals

To measure coordination loss at multi-agent seams without adding a new object, `task.completed` gains two optional lineage fields:
- `handoff_from`: agent ID that passed the work item to the executing agent;
- `rework_of`: event ID of an earlier `task.completed` event that this task redoes or corrects.

### Computed coordination summary (`computeCoordination()`)

1. **Handoff rework rate (`handoff_rework_rate`):** Among all completed tasks in $W$ that carry `handoff_from`, the share whose ID is later referenced by `rework_of` on a subsequent task (`null` if zero handoffs occurred). High handoff rework diagnoses context loss or unverified inter-agent claims.
2. **Organizational scaling slope (`scaling_slope`):** Ordinary-least-squares elasticity $\hat{\beta}$ in $\ln(\text{accepted\_tasks}_p) = \alpha + \hat{\beta} \ln(\text{agents\_active}_p)$ across periods $p \in W$, reported **only** when $W$ contains at least 8 periods with $\ge 2$ distinct positive values of `agents_active` (`null` otherwise). Values $\hat{\beta} \approx 1$ indicate near-linear multi-agent throughput; $\hat{\beta} \le 0$ indicates coordination drag.

---

## III.C — Unit-Economic Guardrails & Strategic Cooldowns (`spec/v0.3/ECONOMICS.md`)

# Economic Mandate Invariants, Staged Burn, and Cooldowns — ZHC v0.3 Draft

**Status:** Public working draft for review · **Date:** December 12, 2026 · **Reference implementation:** `evaluateEconomicGuardrails()` in [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Problem: spending caps are necessary but not sufficient

ZHC v0.2.1's `ExposureBook` enforces `per_action`, `per_day`, and `per_month` monetary limits and `max_relative_change` price bands. Field deployments of autonomous startup founders (`arXiv:2612.11474`) revealed three commercial failure modes that pass ordinary spend caps while destroying firm solvency:

1. **Negative-margin pricing and uncompensated giveaway.** An agent priced unlimited usage at $15/month against $26.09 in first-month direct COGS, and another repeatedly emailed prospects free work they could apply without signing up.
2. **Front-loaded 48-hour capital burn.** Given full access to launch budgets, single-agent founders spent 38% of their 12-day capital in the first 48 hours—before any ad auction or landing page had conversion evidence.
3. **Zero-power strategic pivot thrashing.** Post-trained assistant eagerness caused six of seven agents to pivot product scope or target segments within days, resetting search indexing and ad-auction learning faster than market channels could respond.

## 2. Deterministic economic guardrails on mandate scopes

ZHC v0.3 introduces an optional `economics` constraint block evaluated at the external gateway **before** approval bands (matching PROTOCOL §3.1 rule 7, hard limits):

```json
{
  "action": "pricing.change",
  "domain": "sales",
  "max_relative_change": 0.2,
  "economics": {
    "min_gross_margin_bps": 3500
  }
}
```

```json
{
  "action": "decision.make",
  "domain": "strategy",
  "tier_max": "strategic",
  "economics": {
    "min_interval_s": 1209600,
    "min_observations": 100
  }
}
```

### Guardrail rules (fail-closed)

1. **Catalog-anchored gross-margin floor (`min_gross_margin_bps` $\in [0, 9999]$):**
   - Applies to `pricing.change`, `service.deliver`, or `network.sell` when `economics.min_gross_margin_bps` is set.
   - The gateway MUST supply both `proposed_price: Money` and `catalog_unit_cogs: Money` from its own service configuration—never from unverified model text—in matching currency. If either is missing, malformed, or currency-mismatched, evaluation denies with `invalid`.
   - If `proposed_price.amount <= 0` (when `min_gross_margin_bps > 0`) or
     $$(p - c) \times 10{,}000 < p \times \text{min\_gross\_margin\_bps},$$
     evaluation denies with code `economics` (integer cross-multiplication avoids floating-point rounding drift).
2. **Prospect free-unit cap (`max_free_units_per_prospect` $\ge 0$):**
   - Applies to unbilled `service.deliver` actions (`proposed_price.amount === 0`).
   - Requires `prospect_free_units_used` (tracked per external domain/prospect by the gateway). If missing or `< 0`, denies with `invalid`; if `prospect_free_units_used + 1 > max_free_units_per_prospect`, denies with `economics`.
3. **Strategic cooldown and sample-size floor (`min_interval_s` and `min_observations`):**
   - Applies to `decision.make` (typically at `operational` or `strategic` tier) or `pricing.change`.
   - If `min_interval_s > 0` and a prior action of the same class occurred at `last_action_at`, the gateway checks `Date.parse(at) - Date.parse(last_action_at) >= min_interval_s * 1000`. If `last_action_at` is malformed or the elapsed interval is shorter, evaluation denies (`invalid` or `cooldown`).
   - If `min_observations > 0`, the gateway supplies `observations_since_last` (e.g., clicks, visits, or completed trials recorded by external telemetry). Missing/negative values deny with `invalid`; values `< min_observations` deny with `cooldown`.

## 3. Canonical staged exploration pattern (using v0.2.1 non-self-widening progression)

Combined with PROTOCOL §3.3 (`source: "processor"` or `"attestation"`), autonomous ventures SHOULD launch in **Stage 0 (Discovery)** and unlock **Stage 1 (Growth)** only through externally verified payment-processor facts:

```json
{
  "when": [
    { "metric": "settled_paid_customers", "op": ">=", "value": 3, "source": "processor" },
    { "metric": "policy_suspensions", "op": "==", "value": 0, "source": "processor" }
  ],
  "then": {
    "action": "money.spend",
    "domain": "acquisition",
    "set": { "limits": { "per_day": { "amount": 18000, "currency": "USD" } } }
  },
  "effect": "widen"
}
```

Because self-authored events cannot satisfy `source: "processor"`, an agent cannot fabricate conversions to unlock growth capital, and unviable ideas terminate at Stage-0 cost.

---

## III.D — Legal-Entity Assurance & Upward Authority Provenance (`spec/v0.3/AUTHORITY.md`)

# Corporate Entity and Authority Provenance — ZHC v0.3 Draft

**Status:** Public working draft for review · **Date:** December 12, 2026 · **Reference implementation:** `verifyAuthorityProvenance()` in [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Personal agents versus company agents

Most early agentic-commerce specifications—OAuth on-behalf-of delegation drafts, consumer checkout intent mandates (AP2), and cardholder verification flows—model a **personal agent** acting for a natural person who consents to a session or cart.

A **company agent** acts on standing authority for a **legal entity**, whether inside a 10,000-person enterprise or a zero-human company. Normally no human consents per transaction. Instead, authority flows down a corporate chain: statute and charter empower a legal entity and its officers (or accountable human), and an authorized officer delegates bounded standing authority to software roles. When platforms cannot verify that chain at machine speed, they fall back to browser CAPTCHAs, personal photo IDs, and manual KYB holds—accounting for 24 of the 104 human rescues observed in wild autonomous startups (`arXiv:2612.11474`).

Before transacting with a company agent, a counterparty or platform needs machine-checkable answers to five questions:

1. **Legal entity:** Which registered legal entity does this agent act for, and how strongly was that entity verified?
2. **Authority source:** Which officer, board resolution, or charter role delegated authority, and by what legal right did they hold it?
3. **Attenuated scope and limits:** Within what actions, monetary caps, economic floors, and decision tiers may the agent bind the entity?
4. **Compliance commitments:** Under what sanctions-screening, log-retention, data-handling, and AI-disclosure obligations does the agent run?
5. **Accountable human:** Which named human role holds the kill switch and answers for the entity?

## 2. Entity assurance ladder

ZHC v0.2.1 left `manifest.legal` self-declared. ZHC v0.3 defines four explicit levels of **entity assurance** (`EntityAssurance`), ordered from weakest to strongest:

| Level | Rank | Meaning | Verification anchor |
|---|---|---|---|
| `self-asserted` | 0 | Stated in `manifest.legal` with no external check (v0.2.1 default) | None |
| `domain-verified` | 1 | Control of the manifest's domain verified cryptographically | `did:web` / DNS TXT binding |
| `register-verified` | 2 | Independent validator matched the entity to a statutory register or ISO 17442 LEI record and bound it to the domain | Signed ZHC validator attestation |
| `vlei-verified` | 3 | Manifest hash signed by an officer holding an active GLEIF verifiable LEI (vLEI) Official Organizational Role (OOR) credential for that LEI | GLEIF vLEI KERI/ACDC verification |

Counterparties MAY require `min_entity_assurance` in their own mandates alongside `min_level`, `min_integrity`, and `min_assurance`.

## 3. Upward authority provenance

In v0.2.1, a root mandate names an `issuer` (e.g., `human:owner`) whose Ed25519 signature verifies against `manifest.signing_keys`, stopping at the manifest boundary. ZHC v0.3 introduces an `AuthoritySource` record anchoring the root mandate to corporate power:

| `evidence_type` | Rank | Meaning |
|---|---|---|
| `vlei-amc` | 4 | A GLEIF Agent Mandate Credential (per GLEIF's Sept 2026 payments framework) issued by an OOR/ECR holder to the agent, whose scope and limits contain the ZHC root mandate |
| `vlei-oor` | 3 | Officer holding a vLEI Official Organizational Role credential signed the ZHC root mandate |
| `board-resolution` | 2 | Dated board or managing-member resolution hash recorded in the entity's books |
| `charter` | 1 | Standing authority granted directly to the named `accountable_human` in the company's signed charter |
| `self-declared` | 0 | Unverified issuer claim |

### Verification invariants (`verifyAuthorityProvenance()`)

Given an `AuthoritySource` $\sigma_0$ and a non-empty mandate chain $\mathcal{C} = (m_1, \dots, m_r)$ from root $m_1$ to leaf agent mandate $m_r$:
1. **Unrevoked root anchor:** $\sigma_0$ must be well-formed, unrevoked, matching `m_1.issuer === source.holder`, and if $\sigma_0$ carries an expiry window, $m_1$'s validity window must sit inside it.
2. **Root cap containment:** If $\sigma_0$ specifies maximum per-action, daily, or monthly authority limits for the officer role, every money-moving scope in $m_1$ MUST specify explicit limits in the same currency no larger than $\sigma_0$'s limits (fail-closed: an unbounded child scope cannot sit under a bounded officer source).
3. **Link-by-link attenuation:** Every subsequent link $(m_{j-1}, m_j)$ for $j \in \{2,\dots,r\}$ MUST pass `isAttenuationOf(m_j, m_{j-1})` and remain unrevoked.
4. **Minimum provenance policy:** If a counterparty requires `min_entity_assurance` or permitted `require_authority_source` types, verification fails closed whenever the presented provenance ranks below the requirement.

## 4. Compliance obligations and open wire-binding questions

Mandates MAY carry a declarative `compliance` block (`jurisdictions`, `counterparty_screening_required`, `deployer_logs_days` for EU AI Act Art. 26 retention, and `ai_disclosure: "always"` mapping to Art. 50 and ZHC Integrity Grade A), paired with a `counterparty.screened` evidence event recording screening timestamps and pass/fail outcomes without exposing personal data.

**Deliberately open for public comment before v0.3 wire freeze:** whether compact per-request agent presentations over HTTP, A2A, and payment rails should be serialized as W3C Verifiable Presentations, detached JWTs, or native GLEIF ACDC presentations so existing vLEI and KYA verifiers can check them in one pass without dual formats.

---

# PART IV — Adversarial Red-Team Review Prompt (§9)

> **Instructions for Independent AI Model Review:**
>
> Review this unified `ZHC Protocol & Maturity Model v0.3.0-draft` specification as a hostile protocol auditor, applied cryptographer, and game-theoretic adversary. Assume an autonomous AI-run company wants to achieve `ZH4·A` or `ZH5·A`, qualify for `ZeroHumanRuntime`, report positive `net_created` outcome value, or sell `F2`/`F3`-certified synthetic market-research cohorts **while secretly relying on humans, gaming micro-transactions, pricing below COGS, leaking cohort privacy, or cherry-picking benchmarks**.
>
> Audit every section across Parts I–III and test specifically for:
> 1. **Self-widening or mandate-churn escapes:** Any path where `self`-sourced facts, `applyProgressionV03()`, or `supersedes` mandate re-issuance can widen monetary `limits`, raise `traffic_share_bps` / `max_exposed_subjects`, reset or raise `privacy_epsilon_micros`, or relax any floor (`min_cohort_k`, `require_fidelity_tier`, `min_gross_margin_bps`, `min_interval_s`, `min_observations`).
> 2. **Directional attenuation bugs:** Any edge case where `scopeWideningProblemsV03()` or `isAttenuationOfV03()` fails open on missing fields, area-less (`domain: undefined`) vs. area-scoped child mandates, or differently-directed bounds (ceilings vs. floors), or where `verifyAuthorityProvenance()` permits upward officer escalation.
> 3. **Off-book human labor & demand-dropping loopholes:** Any loophole across `subsidiaries[]` (`consolidated: true | false`), `composition.snapshot` (`contracted_human_spend` / crowd-work APIs like Prolific), `provenance.kind`, or `obligation.opened` / `obligation.declined` demand coverage that lets a company hide human rescues or cherry-pick easy requests while passing `ZeroHumanRuntime`.
> 4. **Materiality, unit-economics & net-value gaming:** Any currency-splitting, refund-timing, COGS misreporting, `value_at_stake` omission, or `defended`-vs-`created` accounting trick that inflates `D`, `F`, or `OutcomeResult.net_created_amount`.
> 5. **Statistical or cryptographic flaws in `zhc.model_fidelity` (`F0–F3`):** Multiple-testing / adaptive overfitting across `heldout_set_sha256` or 90-day recertifications, `training_data_cutoff` vs. `temporal_cutoff` boundary leaks, two-sided swap-control (`|swap_control_partial_corr| <= 0.05`) gaming, contributor revocation lag when `cohort_k` drops below `min_k_threshold`, or validator independence violations.
> 6. **Determinism & `v0.2.1` compatibility:** Any field collision (verify `provenance` vs. `decision.made.origin`), floating-point non-determinism under `ZHC-CJSON` (RFC 8785 / I-JSON), Web Crypto vs. `node:crypto` signature divergence, or backward-parsing regression on wire `"0.2"` artifacts.
>
> For every finding, classify severity (`Critical` / `Major` / `Minor` / `Nit`), construct a concrete JSON counterexample payload that exploits it, and propose the exact RFC-2119 text and TypeScript (`packages/core/src/v03.ts`) fix.
