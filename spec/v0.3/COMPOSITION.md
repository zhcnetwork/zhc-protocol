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
