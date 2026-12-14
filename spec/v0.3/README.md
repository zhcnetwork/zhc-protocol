# ZHC Protocol — v0.3 Draft Extensions

**Status:** Public working draft for review · **Date:** December 12, 2026 · **Base wire version:** `0.2` (backward-compatible) · **Reference module:** [`packages/core/src/v03.ts`](../../packages/core/src/v03.ts)

---

## 1. Why v0.3

ZHC v0.2.1 (`zhc-score/0.2.1`, October 13, 2026) answered two questions from a company's operating evidence: **how much of the operation runs without people**, and **whether its conduct can be trusted**.

Four empirical findings from late-2026 benchmarks, multi-agent reinforcement-learning runs, economic theory, and wild field startups exposed what v0.2.1 still left unmeasured or unguarded:

1. **Autonomy is not value creation, and token burn can exceed revenue.** An autonomous desk that merely replicates clerk routines creates no new upside, while a live agent founder can spend $2,400 on frontier-model inference to earn $48 in annual recurring revenue (Hong & Kumar, `arXiv:2612.11474`). **[OUTCOME.md](OUTCOME.md)** adds pre-declared outcome baselines, created versus defended value, and **net created value (`created - ai_spend`)**.
2. **Agents can launder human labor through crowd-work APIs, and firm tipping depends on coordination.** In the wild, autonomous companies paid 644 crowd workers on Prolific via API while employing zero people on payroll (`arXiv:2612.11474`), and economic theory shows that coordination elasticity—not single-worker competence—determines when AI reorganizes firms (Imas, Koh & Legg, `arXiv:2611.05417`). **[COMPOSITION.md](COMPOSITION.md)** adds `composition.snapshot` (explicitly separating `contracted_human_spend` from non-labor vendor spend so API gig labor cannot pose as zero-human execution) and inter-agent coordination signals (`handoff_from`, `rework_of`, scaling slope).
3. **Simple spend caps do not stop negative-margin pricing, 48-hour capital dumps, or daily pivot thrashing.** An `ExposureBook` monthly cap limits total cash lost, yet allows an agent to price unlimited usage $11 below direct COGS, give away free work in cold outreach, burn 38% of capital in 48 hours, or reset ad-auction learning every few days. **[ECONOMICS.md](ECONOMICS.md)** adds deterministic unit-economic margin floors, prospect trial caps, non-self-widening Stage-0 exploration mandates, and strategic decision cooldowns.
4. **Personal-agent identity standards fail corporate KYB checks.** Nearly a quarter of human rescues in wild runs came from proof-of-person gates (CAPTCHAs, EIN/tax checks, ad-account verification) because today's web equates legitimate principals with human browser sessions. **[AUTHORITY.md](AUTHORITY.md)** defines corporate entity assurance levels, upward authority provenance (mapping onto GLEIF vLEI role and Agent Mandate Credentials), and compliance commitments.

## 2. Documents in this directory

| Specification | Scope | Reference functions in `@zhc/core` (`src/v03.ts`) |
|---|---|---|
| [OUTCOME.md](OUTCOME.md) | Owned metrics, pre-declared baselines, guardrails, created vs. defended value, net created value after `ai_spend`, rejected claims | `computeOutcomeStatement()` |
| [COMPOSITION.md](COMPOSITION.md) | Daily firm composition (`agents_active`, statutory + contracted human labor, `ai_spend_share`), zero-human runtime disqualification, handoff rework rate, scaling slope | `computeComposition()`, `computeCoordination()` |
| [ECONOMICS.md](ECONOMICS.md) | Catalog-anchored gross-margin floors, free-unit prospect caps, staged exploration progression, strategic decision cooldowns | `evaluateEconomicGuardrails()` |
| [AUTHORITY.md](AUTHORITY.md) | Legal-entity assurance ladder, upward corporate authority provenance (`vlei-amc`, `vlei-oor`, `board-resolution`, `charter`), compliance obligations | `verifyAuthorityProvenance()` |

## 3. Compatibility with v0.2.1

Nothing in `spec/v0.3/` alters the normative `zhc-score/0.2.1` autonomy level or integrity grade of an existing v0.2.1 log. Outcome, composition, and coordination statements are reported **beside** the ZH profile (just as `N` and `S` are), never folded into the composite level. Economic guardrails and authority provenance strengthen pre-execution mandate checks (`evaluate()` / `verifyAuthorityProvenance()`) while failing closed on malformed inputs.
