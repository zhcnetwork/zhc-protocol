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
