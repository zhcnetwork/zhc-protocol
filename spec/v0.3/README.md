# ZHC Protocol & Maturity Model — v0.3.0-draft

**Status:** Public draft for adversarial AI & community review · **Date:** December 14, 2026 · **Wire version:** `"0.3"` (`"0.2"` backward-compatible) · **Scoring method:** `"zhc-score/0.3.0"` · **Reference module:** [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Overview

ZHC `v0.3.0-draft` unifies all eight structural items deferred in `v0.2.1` (`MODEL.md §11` and `PROTOCOL.md §0`) with five empirical requirements uncovered across late-2026 multi-model benchmarks (`ZH-Bench`), integrity-constrained multi-agent RL (`ZH-Swarm`), live autonomous startup audits (`arXiv:2612.11474`), venture-portfolio capacity analysis, and certified synthetic market-research operations.

All thirteen additions preserve `v0.2.1`'s RFC-2119 precision, `ZHC-CJSON` / Web Crypto byte-determinism, zero runtime dependencies, and strict fail-closed invariants.

## 2. Specification Suite

| Document | Scope | Reference Evaluators in `@zhc/core` (`src/v03.ts`) |
|---|---|---|
| **[PROTOCOL.md](PROTOCOL.md)** | Normative `v0.3` objects: Manifest `capacity` & `subsidiaries[]`, Mandate `exposure_limits` + `economic_guardrails` + `G0 → G3` canary gates, Event `provenance` + `obligation.*` + `counterparty_proof` + `drill.halt` + `quarantine_replay`, Typed Attestation `claims[]` including **`zhc.model_fidelity` (`F0–F3`)** | `validateManifestV03()`, `validateMandateV03()`, `evaluateV03()`, `evaluateChainV03()`, `isAttenuationOfV03()`, `applyProgressionV03()`, `ExposureBookV03`, `computeModelFidelityTier()`, `validateAttestationClaimsV03()`, `extractFidelityFact()` |
| **[MODEL.md](MODEL.md)** | Normative `zhc-score/0.3.0` scoring: `obligation.*` acceptance gating on `O`, `quarantine_replay` on `O5`, `value_at_stake` materiality on `D`, all-currency value materiality on `F`, `counterparty_proof` on `N`, domain integrity floors (`synthetic_research`, `finance`), subsidiary consolidation, external-provenance `measured` floor, and **`ZeroHumanRuntime`** | `scoreV03()`, `profileIdV03()` |
| **[OUTCOME.md](OUTCOME.md)** | Owned business metrics, pre-declared baselines, guardrails, created vs. defended value separation, taint exclusion, and **net created value (`created - ai_spend`)** | `computeOutcomeStatement()` |
| **[COMPOSITION.md](COMPOSITION.md)** | Daily firm composition (`agents_active`, statutory payroll + crowd/contractor human labor closing the Prolific API loophole, `ai_spend_share`), handoff rework rate, and multi-agent scaling slope | `computeComposition()`, `computeCoordination()` |
| **[ECONOMICS.md](ECONOMICS.md)** | Catalog-anchored gross-margin floors (`min_gross_margin_bps`), prospect giveaway caps (`max_free_units_per_prospect`), Stage-0 processor-gated burn progression, and strategic decision cooldowns (`min_interval_s`, `min_observations`) | `evaluateEconomicGuardrails()` |
| **[AUTHORITY.md](AUTHORITY.md)** | Four-tier legal-entity assurance ladder (`self-asserted` to `vlei-verified`), upward officer authority provenance (`vlei-amc`, `vlei-oor`, `board-resolution`, `charter`), and compliance commitments | `verifyAuthorityProvenance()` |
| **[REVIEW-BUNDLE.md](REVIEW-BUNDLE.md)** | Self-contained consolidated `v0.3.0-draft` specification + adversarial red-team prompt ready to pass directly to an external AI reviewer | All `src/v03.ts` exports |

## 3. JSON Schemas (`schemas/0.3/`)

- [`schemas/0.3/manifest.schema.json`](../../schemas/0.3/manifest.schema.json) (`https://zhc.network/schemas/0.3/manifest.schema.json`)
- [`schemas/0.3/mandate.schema.json`](../../schemas/0.3/mandate.schema.json) (`https://zhc.network/schemas/0.3/mandate.schema.json`)
- [`schemas/0.3/event.schema.json`](../../schemas/0.3/event.schema.json) (`https://zhc.network/schemas/0.3/event.schema.json`)
- [`schemas/0.3/head.schema.json`](../../schemas/0.3/head.schema.json) (`https://zhc.network/schemas/0.3/head.schema.json`)
- [`schemas/0.3/attestation.schema.json`](../../schemas/0.3/attestation.schema.json) (`https://zhc.network/schemas/0.3/attestation.schema.json`)

## 4. Backward Compatibility

Existing `"0.2"` manifests, mandates, events, signed heads, and attestations remain valid and continue to evaluate and score unchanged under `zhc-score/0.2.1`.
