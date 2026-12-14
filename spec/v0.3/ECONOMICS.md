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
