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
