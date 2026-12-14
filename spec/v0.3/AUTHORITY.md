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
