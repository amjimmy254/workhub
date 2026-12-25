# WORKHUB Performance Network — Architecture and Delivery Plan

## Product direction

WORKHUB is being developed toward a three-sided performance-marketing network:

1. **Advertisers** buy measurable outcomes through approved campaigns.
2. **Publishers** (third-party websites and apps, including WORKHUB-owned placements) distribute eligible campaigns and earn publisher revenue for valid, attributed outcomes.
3. **Members** participate in WORKHUB-hosted opportunities and receive rewards only under the applicable campaign terms and after required validation/funding.

WORKHUB is the network operator: it onboards and reviews advertisers and publishers, defines campaign terms, attributes traffic, validates conversions, reconciles advertiser funds, reports performance, and manages the applicable reward/commission ledgers.

This is a product direction, not a statement that WORKHUB currently has advertiser demand, publisher inventory, provider approvals, or a live ad network.

## Existing systems to preserve

- Existing member identities, authentication, verification, and account security.
- Existing member wallet, earnings history, withdrawal flow, and current owner-configured financial settings.
- Existing PalPluss merchant account and its existing member-payout integration.
- Existing advertiser enquiry and review workflow in `advertiser-routes.js`.
- Existing advertiser payment collection safety switches and signed PalPluss webhook reconciliation.
- Existing business-funds ledger and funded WORKHUB task/campaign reservation rules.
- Existing third-party offerwall adapters. They remain separate provider integrations and must not be represented as WORKHUB-owned advertiser inventory.

No stage in this plan may silently change member balances, withdrawal eligibility, the configured minimum withdrawal amount, the current revenue split, or existing payment credentials.

## Network concepts and roles

### Advertiser account
A business or organisation with verified contact details and required business/KYC checks. Advertisers can submit briefs, receive quotes, create campaigns, fund campaign budgets, pause campaigns, and view attributable performance. A submitted enquiry is not an approved advertiser account or live campaign.

### Publisher account
A separate business/site/app account with verified ownership and contact details, declared traffic sources, audience geography, placement descriptions, privacy disclosures, and required compliance checks. Publisher applications are reviewed manually. No publisher can receive campaign links or traffic until approved and an approved placement is associated with an eligible campaign.

A WORKHUB member account is not automatically a publisher account. Publisher earnings are business-to-business amounts and must be accounted for separately from member rewards. Do not allow self-referrals, paid-to-click schemes, incentivized traffic, or cash-redeemable traffic unless the advertiser and any upstream provider have explicitly approved that exact traffic model in writing.

### Campaign
A versioned contract describing the advertiser, objective, conversion event, eligible countries, audience, placements, allowed/prohibited traffic, attribution window, validation period, caps, pricing, reward/publisher allocation, reversal rules, privacy notices, start/end times, and budget. Campaigns are drafts until compliance review, advertiser agreement, and collected funding or documented credit approval are complete.

### Placement
A specific approved publisher property and location where a campaign may appear. Each placement has its own tracking identifier and allowed campaign/traffic rules.

### Click and conversion
Clicks receive an opaque, unguessable click reference. Conversion events must be signed/authenticated where supported, linked to an eligible click, checked against campaign and placement rules, deduplicated by the advertiser's stable event ID, and held for validation. A callback is not proof of settlement or cash receipt.

## Financial and ledger separation

Keep these as distinct concepts and ledger accounts:

- Advertiser cash collected and reconciled.
- Campaign reward / conversion budget reserved.
- WORKHUB platform revenue/fee.
- Publisher payable (business publisher compensation).
- Member reward payable (member reward under the campaign's explicit terms).
- Reversals, disputes, chargebacks, refunds, and adjustments.

Never treat a provider-reported USD/EUR amount as KES cash received. Never fund a reward from an uncollected invoice, an unverified callback, another member's balance, or a publisher payable. Use immutable, idempotent ledger entries and double-entry-style references before automating settlement or payout.

Existing PalPluss member withdrawals are not to be repurposed for advertiser collection or external publisher payouts without explicit provider authorization and a separately tested workflow. No live payment, STK push, withdrawal, or payout is part of the initial network build.

## Trust, safety, and compliance requirements

- Written advertiser permission for the actual traffic source, geography, placements, incentives, and conversion event.
- Written upstream offerwall/provider permission wherever a third-party offer is redistributed.
- No fake installs, fabricated leads, forced reviews, incentivized ratings, click-spam, bots, automation, cookie stuffing, device farms, duplicate identities, VPN/proxy circumvention, or misleading creatives.
- No paid-entry, deposit, gambling, investment, adult, or other restricted/high-risk campaign categories without a separate legal and provider review; default deny.
- No collection of passwords, PINs, payment credentials, unnecessary sensitive data, or data beyond the disclosed campaign purpose.
- Clear disclosures for sponsored content and paid promotions.
- Privacy notice, retention schedule, data access controls, deletion process, and data-processing agreements appropriate to each role.
- Manual campaign and publisher approval before launch; human review for suspicious traffic and reversals.
- Country-specific legal, tax, consumer-protection, advertising, privacy, and payment-provider review before expansion.
- No guaranteed earnings claims and no recruitment-based compensation.

## Implementation status — 25 December 2026

The current draft implementation in PR #191 covers the following safe foundations:

- **Stage 1 — publisher onboarding:** implemented as an application form and private manual-review queue. Approval does not create a publisher login or authorize traffic.
- **Stage 2 — advertiser campaign management:** implemented as admin-managed campaign requests, invoices and campaign drafts. Advertiser payment-link creation is gated behind five explicit PalPluss/KYC/collection environment approvals. No collection switch was enabled by this work.
- **Stage 3 — attribution and validation:** implemented with hashed one-time tracking tokens, click references, signed HMAC postbacks, caps, idempotency, and manual conversion review.
- **Stage 4 — controlled launch gate:** implemented as a separate launch-control record with a two-person approval rule. The reservation step is a manual finance attestation only; it is not an actual ledger reservation and does not independently verify funds.
- **Stage 5 — reporting:** implemented as read-only publisher/campaign/placement reporting. Confirmed conversion value is not a payable.
- **Stage 6 — admin operations UI:** implemented for placement creation/review, conversion validation/reversal, launch controls, and performance reporting.

**Stage 7 ledger foundation:** an empty KES-only double-entry journal schema, account catalogue, idempotency key, deferred balance enforcement, append-only posted journal protection, and pure whole-KSh balance validation are now included in the draft. There are deliberately no journal-posting, reservation/release, payable-accrual, settlement, refund, wallet, or payout endpoints. The schema does not yet reconcile business-fund allocations or move money.

**Stage 7A read-only reconciliation:** an admin-only report compares each advertiser campaign, invoice, business-fund link, amount/reference, launch-control status and posted campaign reserve/release journals. It flags missing/mismatched funding links and manual launch attestations without ledger-backed reserves. It is read-only and explicitly does not treat general business-fund balances as campaign-specific reserves.

**Still not implemented:** live transaction-safe reservation/release posting, publisher payable posting, publisher settlement or payouts, member offerwall inventory/reward allocation, self-service advertiser/publisher accounts, automated fraud scoring, or production provider postback onboarding.

The current PR is still a draft and is not merged or deployed. No new payment link was created, no payment was collected by this work, and no member balance, withdrawal setting, PalPluss configuration or unrelated project was changed. Live operation still requires provider/legal approval, configured secrets, verified funds and independent review.

## Delivery stages

### Stage 0 — architecture and safeguards
Define network roles, traffic policies, ledger separation, provider approvals and launch gates.

### Stage 1 — publisher onboarding foundation
- Publisher application intake and private manual review.
- Property ownership, traffic sources, countries, placements and privacy disclosures.
- Approval does not create publisher login credentials or authorize traffic.

### Stage 2 — advertiser and campaign management
- Advertiser enquiry review, campaign briefs, budgets, conversion definitions and terms.
- Payment-link creation remains locked behind the existing explicit PalPluss/KYC/collection approval switches.
- Campaign approval and provider-confirmed funding are separate prerequisites.

### Stage 3 — attribution and conversion validation
- Opaque tracking tokens, hashed storage, click references, signed postbacks and deduplication.
- Country, date, placement, click-expiry and conversion-cap checks.
- Pending conversion queue with manual confirmation, rejection and reversal.

### Stage 4 — controlled launch gate
- Require approved campaign, provider-confirmed funding and an approved publisher placement.
- Record finance reservation evidence only after funds are independently ring-fenced.
- Require a different administrator to approve live launch.
- This is an attestation gate, not an automated reservation ledger.

### Stage 5 — publisher reporting
- Read-only click and conversion reporting by publisher, campaign and placement.
- Reporting values do not create publisher payables or member rewards.

### Stage 6 — admin operations
- Admin UI for placement review, conversion validation, launch controls and performance reports.

### Stage 7 — finance ledger foundation (schema only; posting not implemented)
- Add an admin-only, read-only reconciliation endpoint at `/api/admin/advertiser/finance-reconciliation`.
- Compare funded invoice IDs/references/amounts against campaign and business-fund links; identify campaign budgets that exceed funded reward budgets.
- Identify reserved/live/paused launch controls that lack sufficient posted campaign-reserve journal evidence.
- Report funded invoices without a campaign for follow-up. Never interpret the shared business-fund available/reserved totals as campaign-specific reserves.
- Create a separate KES-only account catalogue and double-entry journal schema.
- Require unique idempotency keys, campaign/business-fund source references, deferred debit/credit balance checks and append-only posted evidence.
- Keep publisher business payables separate from member wallets and member reward liabilities.
- No journal posting, reserve/release movement, payable accrual, reconciliation or payout endpoint is enabled yet.
- Before enabling posting, independently review the existing business-funds model, provider reconciliation, campaign budget allocation, reversal/dispute accounting, permissions and concurrency tests.

### Stage 8 — member inventory and reward allocation (not implemented)
- Add member-facing campaign inventory only when advertiser and upstream-provider terms expressly allow the traffic model.
- Define a separately funded member reward budget and use existing audited wallet workflows only after approvals.
- Do not treat publisher commission as member reward funding.

### Stage 9 — scale and optimization (not implemented)
- Provider adapters, fraud and anomaly review, dispute tooling, country expansion, tax statements and operational monitoring.

## Required acceptance tests before any live launch

- Unapproved advertiser, publisher, placement, or campaign cannot serve traffic.
- A publisher cannot access another publisher's data or alter campaign terms.
- Campaign caps and budget reservations cannot be exceeded under concurrent requests.
- Duplicate postbacks cannot create duplicate conversions or ledger entries.
- Invalid signatures, unknown click IDs, expired attribution windows, disallowed countries, and unapproved placements are rejected or quarantined.
- Pending, confirmed, reversed, and disputed events reconcile correctly.
- No callback alone can increase a member's withdrawable balance or a publisher's payable balance.
- Refunds and reversals are auditable and do not silently claw back member funds.
- Existing sign-in, member wallet, withdrawal, PalPluss webhook, and current task workflows pass regression tests.
- Admin actions are permission-checked and audit logged; secrets remain server-side.

## Next implementation unit

Design and independently review the dedicated campaign-funding reservation and reconciliation ledger before any publisher payable or member reward workflow is built. It must be separate from member wallet balances, support idempotent reserve/release/reversal entries, reconcile to provider-confirmed business funds, and require explicit authorization before any real movement of money. Until that design and its tests are approved, keep the current launch reservation step as an attestation-only gate and do not enable live campaigns.
