# WORKHUB Publisher Approval & Monetization Playbook
Last reviewed: 2026-12-25

## First clarify the two publisher relationships

- **WORKHUB as a publisher:** WORKHUB applies to external offerwall, survey, game and advertising providers so eligible members can access their inventory.
- **Publishers joining WORKHUB:** third-party sites/apps apply through WORKHUB's public `/publishers.html` page to distribute WORKHUB-reviewed campaigns.

Approval in one relationship does not imply approval in the other.

## Non-negotiable rules

- WORKHUB remains a digital opportunities and practical-learning platform. Never promise guaranteed income or present optional offers as employment.
- No member deposits.
- No provider, placement, integration or sandbox test is called approved/live until confirmed by the provider dashboard or written confirmation.
- Do not send traffic until the provider has approved WORKHUB's exact property, placement, country, traffic source and incentive/reward model in writing.
- Incentivized traffic is off by default. Reward third-party activity only where the provider and the specific advertiser/campaign expressly allow it.
- Credit only authenticated, provider-confirmed events. Keep pending, confirmed and reversed states separate; deduplicate every transaction and support linked reversals.
- Store provider credentials and callback secrets only in protected Render environment configuration.
- Never use bots, click farms, forced redirects, misleading buttons, duplicate accounts, VPN/proxy evasion, self-completions, fabricated conversions or purchased clicks/completions.
- A test callback is not a live delivery. A 2xx response is not proof that the member ledger reconciled.
- Work only in `amjimmy254/workhub` and its Render production service.

## Last-known partner status (verify in dashboards before acting)

| Provider | Last known state | Remaining work |
|---|---|---|
| RapidoReach Offers | Publisher account approved | Finish callback configuration, verify actual external HTTPS delivery and ledger reconciliation, confirm placement/slot readiness and permitted incentive model/countries. |
| RapidoReach Games | Callbacks reported disabled | Obtain support enablement/verification; no game reward credits until the live callback path is enabled and verified. |
| TimeWall | Site-owner placement submitted/pending | Check review status; integrate only when Approved; test redemption postback and settlement. |
| PubScale | Offerwall app enabled; S2S and chargeback setup reported configured | Verify production callback delivery and written approval for WORKHUB's actual traffic model. Web API requires separate pre-approval. |
| BitLabs | Application/workspace previously explored; current decision must be checked | Verify dashboard status. If denied, current docs say normal reapplication is unavailable; request provider clarification rather than creating duplicate accounts. |
| CPX Research | Previously rejected twice | Do not immediately resubmit. Complete evidence pack and ask whether reconsideration is permitted. |
| Torox | Rejected; owner does not plan to reply | Keep inactive; do not create alternate accounts to bypass the decision. |
| Other providers | Not verified | Qualify individually before applying or integrating. |

This is the last known conversation state, not a live dashboard audit. Update only from dated dashboard evidence or written provider correspondence.

## Approval readiness checklist

### Public platform and ownership
- [ ] Live HTTPS site loads reliably at `https://workhub.co.ke/`.
- [ ] Consistent WORKHUB name, product purpose, ownership/operator details and support contact.
- [ ] About, Contact, Terms and Privacy are public, linked in visible navigation/footer and accessible without login.
- [ ] A reviewer can understand the product and offerwall journey without exposing real member data.
- [ ] Audience, active users, geography, traffic and retention claims are supported by current analytics exports. Use “not yet measured” when unavailable.
- [ ] Legal applicant and payee details are accurate; do not misrepresent company status, ownership, country or traffic.

### Privacy and legal
- [ ] Privacy notice accurately describes account data, activity data, provider identifiers, cookies/analytics, purposes, recipients, retention, security and user rights.
- [ ] Explain that opening a third-party offer may share pseudonymous member/session IDs, click/campaign references and other provider-required attribution data.
- [ ] Distinguish WORKHUB processing from each provider's independent privacy terms.
- [ ] Terms distinguish learning, WORKHUB-managed assignments and third-party offers; describe eligibility, pending rewards, confirmations, reversals, withdrawal conditions and prohibited conduct.
- [ ] Assess actual ODPC data-controller/processor registration duties and any exemption using the legal entity's real revenue, staffing and processing activities. Do not assume a small startup is exempt; obtain local compliance advice.
- [ ] Retain notice versions, acceptance records and required consent evidence.

### Traffic quality and fraud
- [ ] Email verification before earning features.
- [ ] Rate limits, duplicate-account detection and suspicious activity review.
- [ ] VPN/proxy handling aligned with each provider's terms.
- [ ] Authenticated user-bound offer sessions and stable external user IDs.
- [ ] Callback signature/hash validation, timestamp/replay protection, idempotency and reversal handling.
- [ ] Manual review/holds for unusual reward or withdrawal patterns.
- [ ] Record organic search, direct, social, email, paid, referral and sub-publisher traffic separately.
- [ ] No misleading referral copy, income guarantees or pressure to complete offers.
- [ ] Support can trace provider transaction ID → callback → pending/confirmed/reversed ledger → payout.

### Finance and settlement
- [ ] Record provider threshold, currency, settlement schedule, chargeback window, fees, tax requirements and payout method.
- [ ] Never pay more than reconciled, provider-confirmed and withdrawable funds.
- [ ] Member share and WORKHUB margin are modeled accurately.
- [ ] Pending balances remain pending until provider confirmation and risk/settlement rules permit release.
- [ ] Reconcile provider reports, callback events, internal ledger and payouts daily.
- [ ] Do not double-count offerwall revenue, advertiser budgets or campaign invoices.

## Standard provider application evidence pack

1. Canonical URL: `https://workhub.co.ke/`.
2. Product summary: live web platform for digital learning, practical opportunity discovery and optional third-party partner experiences for eligible adults.
3. Exact journey: public landing → verified account → member dashboard → clearly labelled partner experience → provider activity → server-to-server event → pending/reconciled member reward only where permitted.
4. Analytics export: 30/90-day active users, returning users, sessions, country distribution, acquisition sources and retention. Never invent metrics.
5. Traffic plan: disclose organic/direct/social/referral/paid sources and any sub-publishers separately.
6. Incentive disclosure: state whether each placement is rewarded or non-incentivized; request written approval for the exact model.
7. Fraud controls: verified accounts, stable user IDs, rate limits, duplicate detection, VPN/proxy controls where deployed, callback validation, idempotency, reversals and manual review.
8. Public policy links: `/about.html`, `/privacy.html`, `/terms.html`, `/contact.html`.
9. Integration design: hosted wall/iFrame, SDK or API only where supported; HTTPS S2S callbacks; test/production separation.
10. Legal payee, payment and tax details; signed partnership agreement/IO where required.
11. Support contact: `workhub.help@gmail.com` and the public Contact page.
12. Evidence: public site screenshots, synthetic/demo member journey, analytics, fraud-control test results, callback report and dated provider correspondence.

Do not submit fake testimonials, invented traffic, misleading screenshots, borrowed credentials or claims of approval where only account creation/testing occurred.

## Provider-specific notes and official references

### RapidoReach
Offers V2 distinguishes publisher-console sessions, user-bound SDK sessions and static-feed keys; credentials are not interchangeable. Delivery needs publisher enablement, offer-delivery capability, a verified placement and ready slot. Verify HMAC-SHA256 over the documented timestamp/nonce/canonical JSON, persist/deduplicate before returning 2xx, and reconcile reports against the ledger. The dashboard's in-memory test is not external delivery. Games has a separate enablement path.
- https://docs.rapidoreach.com/docs/v2/api/publisher-offers-overview
- https://docs.rapidoreach.com/docs/v2/api/publisher-offers-callbacks
- https://docs.rapidoreach.com/docs/v2/offers/publisher-callbacks
- https://docs.rapidoreach.com/docs/v2/publisher/games/overview

### TimeWall
A site-owner placement must be reviewed and Approved before integration. Earnings are based on user redemption, not necessarily every individual task completion; postbacks use unique transaction IDs and reversals can occur. Confirm conversion, incentive permissions and settlement terms.
- https://siteowner-help.timewall.io/en/articles/18487431-how-does-timewall-work-for-site-owners
- https://siteowner-help.timewall.io/en/articles/18487450-how-do-i-set-up-my-postback-url
- https://help.timewall.io/en/articles/18487546-how-do-i-advertise-on-timewall-or-add-timewall-to-my-own-site

### BitLabs
Workspace verification checks site/app quality, traffic, audience fit and suspicious/non-organic activity. After approval, create a placement, implement web/API/SDK, configure callbacks, test and complete payment/agreement details. Published docs currently state $100 minimum and NET-30; verify dashboard contract terms. Its FAQ says denied publishers cannot normally reapply through the standard flow.
- https://developer.bitlabs.ai/docs/getting-verified
- https://developer.bitlabs.ai/docs/getting-started
- https://developer.bitlabs.ai/docs/payments-billing
- https://bitlabs.ai/integrations/web-integration

### CPX Research
Registration is for owners of a live website/app with users, not survey takers. The form asks about platform/project details, fraud controls, public legal policies and business/contact information; it warns that missing working links, clear descriptions or public legal policies increase rejection risk. Given prior rejections, request eligibility/reconsideration guidance only after the evidence pack is complete.
- https://publisher.cpx-research.com/index.php?page=register
- https://cpx-research.com/en/doc.php

### Google AdSense (separate track)
AdSense monetizes public content, not offerwall completions. Google emphasizes original, relevant content and clear navigation, prohibits deceptive claims and requires privacy disclosures. Never ask/reward users to click ads; keep ads away from buttons/navigation to avoid accidental clicks. Apply only after public informational content and disclosures are ready; approval is not guaranteed.
- https://support.google.com/adsense/answer/7299563
- https://support.google.com/adsense/answer/9724
- https://support.google.com/adsense/answer/10502938

### Kenya data protection
ODPC guidance describes controller/processor registration and conditional exemptions. WORKHUB processes account, contact, activity and attribution data; assess the actual entity's role and registration status rather than assuming exemption.
- https://www.odpc.go.ke/faqs/
- https://www.odpc.go.ke/data-protection-compliance/index.html

## Monetization plan

### 1. Third-party offerwalls and surveys
Use only approved providers and placements. Compare net revenue per active user, completion rate, confirmation rate, reversal rate, settlement delay, support quality and country inventory—not headline payout alone. Provider revenue remains provisional until confirmed and reconciled.

The owner's stated target split for eligible member reward revenue is **70% member / 30% WORKHUB**. Apply this only to the defined net eligible provider payout after reversals, fees and contractually permitted adjustments. Do not promise a gross split before provider terms and chargeback exposure are understood.

### 2. Direct advertiser campaigns
Keep advertiser-funded campaigns separate from offerwall revenue and member reward balances. Require funded invoices, measurable conversion definitions, country/audience rules, advertiser terms and written traffic permissions. Separate campaign approval from launch; do not start traffic before all launch controls pass. Report clicks, conversions, confirmed conversions, reversals and revenue distinctly.

### 3. Public learning content
Publish original practical guides, digital-safety resources, learning tools and opportunity explainers. Grow search traffic through original material, clear authorship, updated dates, references, accessible navigation and internal links. Consider display ads only on suitable public information pages after policy readiness; do not place them beside rewarded actions.

### 4. WORKHUB-managed assignments
Publish genuine assignments with client, scope, eligibility, evidence, deadline and review process. Distinguish paid client work from third-party offers; do not describe offerwall activity as employment. Confirm client funding before promising payouts where applicable.

### 5. WORKHUB publisher network
Recruit third-party sites/apps only after external providers permit sub-publishing. Verify ownership, traffic source, audience and placement; use written publisher terms, per-campaign permissions, sub-publisher identifiers and monitoring. WORKHUB remains responsible for downstream traffic where partner agreements assign that responsibility.

## Unit economics to track monthly

Gross provider-confirmed revenue (USD/KSh); reversals and fees; net settled revenue; member allocation; WORKHUB margin; FX and payout costs; tax/compliance costs; net contribution; pending member liabilities; active users; offer starts; completions; confirmation rate; reversal rate.

Do not set guaranteed member payout rates until contracts, actual country inventory, reversal behavior and settlement are measured.

## Execution order

### Priority 0 — verify facts
- [ ] Recheck every provider dashboard and record dated status, property URL, placement ID, approved countries, permitted traffic model and next action.
- [ ] Export 30/90-day analytics for active users, sessions, acquisition channels, country distribution, retention and engagement.
- [ ] Collect current pending/rejection notices and provider correspondence.

### Priority 1 — platform readiness
- [ ] Re-audit landing, About, Contact, Privacy and Terms against actual data flows and provider disclosures.
- [ ] Verify email verification, account-integrity controls and public legal-page access.
- [ ] Test production callback endpoints with provider-approved test events: signatures, replay protection, idempotency, pending/confirmed/reversed ledger and reconciliation.
- [ ] Run end-to-end tests with synthetic identities only; never self-complete live offers.

### Priority 2 — provider completion
- [ ] RapidoReach: verify real callback delivery and ledger reconciliation; resolve Games callback enablement; confirm placement/slot and permitted incentive traffic.
- [ ] TimeWall: obtain placement approval and test redemption callback.
- [ ] PubScale: verify production approval and callback/chargeback delivery; obtain written API permission before API use.
- [ ] BitLabs: verify exact application state; if denied, request clarification rather than creating another account.
- [ ] CPX: ask about eligibility/reconsideration after evidence pack is ready.
- [ ] Keep Torox inactive following rejection.

### Priority 3 — controlled launch
- [ ] Enable one approved provider and placement first.
- [ ] Cap exposure while monitoring callbacks, confirmation, reversals, support and net revenue.
- [ ] Expand only after stable reconciliation.
- [ ] Review monetization and traffic quality monthly.

## Facts still requiring owner/provider verification

Current monthly active users and country split; current BitLabs/TimeWall/PubScale dashboard states; RapidoReach real callback delivery versus in-memory test; RapidoReach Games callback permission; legal entity and ODPC status; payee/tax/payment details. No provider should be called live until approval, production callback delivery, ledger reconciliation and settlement setup are verified.

This is an operational checklist, not legal or tax advice. Provider terms change; check current dashboards and signed agreements before launch.
