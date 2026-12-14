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
