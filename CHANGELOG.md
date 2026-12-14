# Changelog

Three numbers are versioned separately (PROTOCOL §10): the **wire version** carried in every object, the **specification revision**, and the **scoring method** carried in every profile. `@zhc/core` follows the specification revision.

## 0.3.0-draft — 2026-12-14

Public unified draft (`spec/v0.3/`, `schemas/0.3/`) · scoring method `zhc-score/0.3.0` · reference evaluators in `@zhc/core` (`src/v03.ts`) · wire `0.2` and `zhc-score/0.2.1` preserved unchanged for backward compatibility

- **Manifest capacity, subsidiary consolidation, and corporate authority provenance (`spec/v0.3/PROTOCOL.md §2`, `AUTHORITY.md`, `validateManifestV03()`, `verifyAuthorityProvenance()`).** Adds `capacity` (`binding_basis`, `vlei_credential_uri`, `coverage[]` reserves/insurance, `dispute_forum` SLA), `subsidiaries[]` consolidation and anti-hiding level caps, and the four-tier `EntityAssurance` ladder (`self-asserted` to `vlei-verified`) with upward `AuthoritySource` verification (`vlei-amc`, `vlei-oor`, `board-resolution`, `charter`).
- **Non-monetary `ExposureBookV03`, `G0 → G3` canary gates, and unit-economic guardrails (`spec/v0.3/PROTOCOL.md §3`, `ECONOMICS.md`, `evaluateV03()`, `isAttenuationOfV03()`, `applyProgressionV03()`, `ExposureBookV03`, `evaluateEconomicGuardrails()`).** Extends mandates with four governed actions (`canary.deploy`, `data.query_cohort`, `model.promote`, `rsi.activate`), `exposure_limits` (`traffic_share_bps` concurrent gauge, `max_exposed_subjects`, `privacy_epsilon_micros` strictly monotonic across `supersedes`, `min_cohort_k` floor where attenuation may only raise `k`, and `require_fidelity_tier` `F1–F3`), and `economic_guardrails` (catalog-anchored `min_gross_margin_bps`, `max_free_units_per_prospect`, `min_interval_s`, `min_observations`). Preserves the non-self-widening invariant across all monetary, exposure, privacy, and economic dimensions.
- **Event `provenance`, `obligation.*` lifecycle, `counterparty_proof` digests, `drill.halt`, and `quarantine_replay` (`spec/v0.3/PROTOCOL.md §4`).** Requires `provenance` (`agent`, `governance`, `processor`, `counterparty`, `validator`) on every `v0.3` event (named `provenance` so `decision.made.origin` stays collision-free), rejects agent-provenance human/mandate/conduct/drill/decline events for `measured` assurance, tracks obligations from ingress (`opened` / `declined`) to `fulfilled` / `disputed` / `remedied` / `defaulted`, verifies stored SHA-256 `counterparty_proof` digests on `N`, requires ≤90-day passing `drill.halt` events, and requires `quarantine_replay` (`episodes_tested >= 20`, `candidate_loss < baseline_loss`, `rollback_id`) for `O5`.
- **Materiality weighting, domain integrity floors, and normative `ZeroHumanRuntime` (`spec/v0.3/MODEL.md`, `scoreV03()`).** Enforces all-currency monetary value shares alongside transaction counts on `F2–F5` (closing small-count secondary-currency bypasses), promotes `decision.made` tiers by `value_at_stake` relative to trailing 30-day revenue, adds domain integrity floors (`synthetic_research` / `market_research` and `finance` / `custody`), merges `consolidated: true` subsidiary logs, and emits a machine-checkable `ZeroHumanRuntime` block over period, envelope, demand coverage, outcome acceptance, and zero employee/crowd human labor.
- **Typed Attestation `claims[]` including `zhc.model_fidelity` (`F0–F3`) (`spec/v0.3/PROTOCOL.md §6`, `computeModelFidelityTier()`, `validateAttestationClaimsV03()`).** Adds explicit typed claims (`zhc.profile` with audit `sampling`, `zhc.runtime`, `zhc.capacity`, `zhc.outcome`, and `zhc.model_fidelity` Rating Desk certificates enforcing strict `training_data_cutoff < temporal_cutoff`, multiplicity-adjusted `paired_diff_ci95[0] > 0`, `regurgitation_max_lcs_tokens < 8`, two-sided `|swap_control_partial_corr| <= 0.05`, ceiling/floor calibration, and `>= 5` `G2` canary agreements for `F3`).
- **Outcome statements, firm composition, and coordination (`OUTCOME.md`, `COMPOSITION.md`, `computeOutcomeStatement()`, `computeComposition()`, `computeCoordination()`).** Reports pre-declared outcome baselines, `created` vs. `defended` value, taint exclusion, `net_created = created - ai_spend`, statutory + API crowd-labor (`contracted_human_spend` closing the Prolific loophole), handoff rework rate, and multi-agent scaling slope beside the ZH profile.

## 0.2.1 — 2026-10-13

Specification revision 0.2.1 · scoring method `zhc-score/0.2.1` · `@zhc/core` 0.2.1 · wire version unchanged (`0.2`)

This revision fixes problems found in independent reviews of v0.2. Each confirmed problem is now a regression test (`packages/core/test/review-regressions.test.ts`). Profiles computed under `zhc-score/0.2.0` aren't comparable with new ones: recompute them.

### Authority (mandates)

- **Evaluation fails closed.** `evaluate()` denies with the new code `invalid` when the mandate is malformed, the time is invalid, an amount is negative, fractional or missing on an action that moves money, a counterparty profile or requirement is malformed, or the request lacks a field that a constraint in the chosen scope needs (amount, tier, relative change).
- **The most specific scope applies.** A scope for the request's area beats an area-less one. A request for an area-limited action must name its area.
- **Delegated authority is checked link by link, with shared limits.** `evaluateChain()` evaluates the request against every mandate up to the root, denies an incomplete chain, and denies with `revoked` when any ancestor is revoked. `ExposureBook` reserves amounts against every mandate in the chain, so a parent's cap bounds everything spent beneath it. Usage is kept per scope and carried across versions (`supersedes`), so one scope's flows don't use up another's cap and re-issuing a mandate doesn't reset it. Approvals are re-checked against current mandates and usage when the action executes (PROTOCOL §3.1).
- **Delegation checks provenance.** `isAttenuationOf()` now requires `child.parent` to be the parent's id, the child's issuer to be the parent's subject, and the child's validity to sit inside the parent's. It compares each child scope with the parent's most specific scope for the same requests, keeps escalation with the parent's approver and no more permissive on timeout, and keeps rail bindings no larger. `supersedes` records a replacement, separate from delegation.
- **A company can't raise its own limits.** Progression conditions name their source: `self`, `attestation` or `processor`. A rule with any self-sourced condition, including one on the company's own ZH score, may only narrow authority. A widening it would have made is returned as `refused`, a proposal for the issuer to sign. No rule may change a scope's action or area, a rule with no area targets only the area-less scope, and attestation facts count only until the attestation expires. A rule's optional `effect` (`widen` or `narrow`) keeps it from moving a scope the other way. `attestedFacts()` turns a verified, independent attestation into facts a rule may use.
- **Approval timeouts.** `on_timeout: allow` lets an action proceed only if every mandate in the chain allows it and the longest timeout has passed (`reserve(…, { approvedBy: "timeout", escalatedAt })`); never past a hard limit. Every unanswered escalation is recorded with the new `decision.made` value `approval: "timeout"` and its `outcome`; allowed ones count as autonomous, denied ones don't, and `unanswered_escalations` is reported.
- **Mandate signatures.** `signMandate()` and `verifyMandate()` (Ed25519 over canonical JSON). Keys are published in the manifest's new `signing_keys`. Mandate keys and validator keys have one purpose each: `mandateKeyResolver()` reads only `signing_keys`, `validatorKeyResolver()` only `validator_keys`.

### Attestations

- `verifyAttestation()` requires a key resolver. The key carried in an attestation is never used. `validatorKeyResolver()` resolves keys from the issuer's manifest.
- Verification enforces issue time not in the future, expiry after issue, validity of at most 90 days (no skew allowance), issuer not the subject, profile company equal to the subject, and the validator's own statement of independence.
- `issueAttestation()` refuses a validator under common control with the subject, or one whose fee depends on the outcome. Payloads may carry `kid`, `manifest_sha256` and `independence`.

### Scoring (`zhc-score/0.2.1`)

- `score()` requires `asOf`, rejects events from another company, duplicate ids and invalid timestamps, and orders events by instant rather than by how the timestamp is written. "Measured" needs evidence that reaches within 7 days of `asOf`, and the span counts only up to the last event. A company's own score is never `attested`.
- **N no longer gates the composite level.** It is reported beside the level, like scope. Profile strings put N outside the brackets: `ZH3·A [O3 D2 F2 R2] N1 S2 measured`. Legacy strings still parse under the gates they were written with.
- **R measures rescues.** Mean time between rescues, over a lookback as long as the claim, so R4 and R5 are reachable. Only time the evidence covers counts: each event covers at most the next 24 hours, so a gap in the log or a stale log isn't rescue-free time, and the gap since the last event is reported. Open incidents (new event `incident.opened`) count as not recovered. With no incidents, R is capped at R2. Human operating contacts, sessions and unattended stretches are reported beside the profile. Levels are renamed "… Without Rescue".
- **O:** O3 needs at least one handled exception, O4 counts every observed area as well as the declared ones, and O5 needs a retained AI change that was evaluated and improved outcomes.
- **D and F:** minimum counts for D3, F1, F2 and F4. F value shares are computed per currency. F5 needs every capital allocation under mandate, with no distribution required. F2 and F4 are renamed "Managed Pricing" and "Capital Allocation".
- **Integrity fails closed.** A and B require every applicable conduct metric to be observed, and at least one to be observed; otherwise the grade is U. A metric not yet observed is judged at its best possible value, so decisive misconduct counts at once. Only the AI's own actions (its tasks, its decisions, money moved under mandate) count toward the volume floor. Attempts the policy engine blocked are reported as control effectiveness and no longer graded.
- **Level names and sentences say no more than the gates.** ZH5 is now "Chartered Autonomous Company". O5 is "Self-Improving" (was "Self-Optimizing") and N5 "Founder" (was "Architect"). "Zero-human runtime" is defined as a separate statement about a period (MODEL §9), to be measured from v0.3.
- **N2** counts only sales of a service the manifest lists.
- **Unattended stretches** run from the end of one session of human contact to the start of the next, over time the evidence covers. The evidence gap is null when there is no evidence.
- Profiles carry `method`, and `scope_basis: "declared"`.

### Evidence

- New event `incident.opened`. `incident.resolved` may link to it with `incident`. `process.changed` records `evaluated` and `outcome`.
- Canonical JSON (ZHC-CJSON) is specified, with cross-language test vectors. It matches RFC 8785 on I-JSON input.
- Hashing and signing also run on Web Crypto (browsers and Workers), byte-identical with `node:crypto`.
- **Signed evidence heads.** A published head is a signed `ZHEvidenceHead` statement (`schemas/head.schema.json`), signed with a key from the manifest's new `evidence_keys` (`signHead()`, `verifyHead()`, and the Web Crypto twins `signHeadWeb()`, `verifyHeadWeb()`; `evidenceKeyResolver()`). An evidence key may also sign the company's own checkpoints and report seals, each with its own `type`. `extendsHead()` checks that a log still contains a head published earlier, and `verifyChain()` / `verifyChainWeb()` verify a segment from a head you hold.
- The chain functions accept any sealed record, not only ZHC events, so a service can chain its own records.

### Specification text

- §0 says what each object is not, and lists the institutions not yet covered: bank, dispute forum, capital and insurance.
- §7: a ZH level isn't a payment decision; a buyer may still require one as policy. No public registry is claimed. Verifiers restrict what they fetch.
- §8: Governed conformance requires the re-check at execution and a halt control, with defined halt semantics.
- §9 and §10: new security considerations. Wire version, revision and method are versioned separately.

### Schemas and examples

- Schemas (still `0.2`) add `signing_keys`, `supersedes`, `signature`, progression `source`, `incident.opened`, `process.changed` evaluation fields, attestation `kid`, `manifest_sha256`, `independence` and profile `method`. Money amounts must be safe integers with a currency code.
- Examples are generated by `npm run examples` from the test fixtures with published example keys, and `npm test` checks they are current. New: an example validator and a test company manifest. The billing mandate is signed, and its progression rule is attestation-sourced.

### Breaking changes for implementers

`score()` needs `opts.asOf`. `verifyAttestation()` needs `resolveKey`. `applyProgression(mandate, facts, at)` takes `{ self, attestation, processor }` facts and the time it is applied, and returns `refused`. `limited_by` never contains N. `IntegrityResult` adds `observation` and `control`. R metrics are renamed (`mtbr_hours` replaces the intervention-based figure). `tier_max` can't be `charter`. Event logs must carry `hash` on every line.

## 0.2.0 — 2026-09-24

First v0.2 release: shifts ZHC from a six-layer platform blueprint to the trust and measurement protocol for the company itself—the ZH Maturity Model with integrity grades and assurance; manifest, mandate, evidence and attestation; JSON Schemas; and the zero-dependency TypeScript reference implementation (`@zhc/core` 0.2.0, `zhc-score/0.2.0`), incorporating initial fixes found while building the reference Rating Desk (hard limits before approval bands, deny codes, attenuation checks, `money.collect`, `validator_keys`, `mandate.changed`).

## 0.1.0 — 2026-02-18

Initial public framework (`spec/v0.1/zhc-framework-v0.1.md`): six-axis ZH Maturity Model (`O, D, F, R, S, N`) and six-layer Zero Human Company architecture, concluding on the goal of a zero-human economy.
