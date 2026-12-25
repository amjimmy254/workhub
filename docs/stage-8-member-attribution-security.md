# Stage 8 — member attribution and reward eligibility design

## Purpose

WORKHUB's current performance network attributes clicks and conversions to an approved publisher placement. It does not identify an individual WORKHUB member. This stage defines the security and accounting boundary required before member-level attribution or member rewards can be implemented.

This is a design specification, not an active feature. It creates no member attribution records, campaign traffic, wallet entries, payables or payouts.

## Current verified limitation

- `campaign_clicks` records placement, campaign, country, hashed source IP, hashed user agent, click time, expiry and status.
- It has no `member_id` or member attribution key.
- The advertiser postback accepts only an opaque click reference and conversion event data.
- `campaign_conversions` records campaign, placement, click, advertiser event ID, event name, reward amount and validation status. It has no member identity.
- Confirming a conversion is a quality-review decision and reporting metric. It does not establish that a member is eligible for a reward and does not create a member payable.
- Publisher placement ownership is linked to a publisher application; that application must not be mistaken for a member attribution identity.

## Required end-to-end flow

1. **Eligibility discovery:** An authenticated member may see only campaigns explicitly approved for member placement, live under the launch-control gate, within date and country rules, with sufficient posted campaign reserve, and expressly approved for incentivized traffic. Publisher-only campaigns must never appear in the member opportunity feed.
2. **First-party click issuance:** The signed-in member requests a click through an authenticated, CSRF-protected first-party endpoint. The server verifies the member account is active and email-verified, then generates a cryptographically random opaque reference. Store only a hash of the reference and associate it with the member, campaign, placement and expiry in a dedicated attribution table.
3. **Privacy-preserving redirect:** The browser is redirected using the opaque reference only. Never put a member UUID, email, username, phone, referral code, JWT, session cookie or other personal identifier in a URL, provider query parameter or referrer.
4. **Click conversion binding:** The redirect atomically validates and consumes the opaque first-party reference, creates the ordinary campaign click, and stores the relation between the first-party attribution record and the click. Replays, expired references, suspended accounts, revoked campaign eligibility and country mismatches fail closed.
5. **Provider postback:** The advertiser continues to send the click reference and event using the authenticated HMAC contract. The server resolves the member only through the server-side attribution relation; the provider never supplies a member ID. Duplicate advertiser event IDs and reused clicks remain rejected.
6. **Independent validation:** A conversion remains pending until the advertiser/provider and WORKHUB quality controls have completed. Rejected or reversed conversions must never become member rewards.
7. **Reward decision:** A separate, auditable reward-eligibility service checks campaign terms, written permission for incentivized traffic, member eligibility, fraud/duplicate controls, attribution validity, provider confirmation, campaign cap and budget, and reversal exposure. A confirmed conversion alone is not enough.
8. **Financial posting:** Only after the accounting design and production controls are independently approved may an idempotent double-entry transaction create a member reward liability, publisher payable (where applicable), platform fee and corresponding campaign budget movement. Wallet display is a projection of the authoritative ledger, not a separate source of truth.

## Data model requirements

A future migration should use a dedicated member-attribution table rather than adding personal identifiers to public tracking URLs. At minimum it needs:
- UUID primary key and unique SHA-256 hash of a high-entropy, one-time token.
- Member, campaign and approved placement foreign keys with restrictive deletion behavior.
- Creation, expiry, consumption and revocation timestamps/status.
- A unique relation to the resulting click ID once consumed.
- Server-generated idempotency reference and minimal audit metadata.
- Indexes for token hash, member/time, campaign/time and click ID.
- Database constraints preventing one token from creating multiple clicks and preventing a click from being attributed to multiple members.

The conversion should resolve the attribution through the click relation. Do not copy personal details into conversion rows. If a member ID snapshot is required for ledger audit, store only the immutable member UUID and document retention/access controls.

## Required security and abuse controls

- Opaque tokens must be generated with a cryptographically secure random generator, be high entropy, single-use, short-lived and stored hashed.
- Authenticated issuance must use the same origin and CSRF protections as other member writes, with per-member and per-IP rate limits.
- Token consumption must be transaction-safe with row locks and a unique database constraint; no check-then-insert race.
- Check campaign, placement, publisher, workspace, launch, funding, country and date eligibility again at consumption and conversion time.
- Use strict allowlists for campaign traffic type. Never reward traffic where the advertiser/provider has not explicitly authorized incentivized traffic in writing.
- Apply member-level, device/network, campaign and advertiser-event duplicate/fraud controls without treating IP address alone as proof of identity.
- Avoid exposing campaign/provider credentials, other members' data, raw IP addresses or authentication tokens in logs.
- Keep admin review decisions, member eligibility decisions and financial posting approvals separately auditable.
- Define retention, deletion, access and incident-response rules before collecting additional attribution data.

## Required test gates

- Member A cannot read or consume Member B's attribution token.
- An unauthenticated, unverified, suspended or revoked member cannot issue a token.
- A token is one-time under concurrent requests and expires at the exact configured boundary.
- Replays, malformed tokens, invalid signatures, duplicate advertiser events and reused clicks are rejected.
- Country, campaign date, placement approval, publisher approval, launch state and posted reserve are rechecked.
- Publisher-only or non-incentivized campaigns cannot enter the member opportunity feed.
- Provider callback cannot choose or override the member identity.
- Pending, rejected and reversed conversions cannot create a reward.
- Duplicate reward-posting requests are idempotent; a reversal creates compensating ledger entries rather than editing history.
- Cross-member access tests cover every member-facing analytics, attribution and reward endpoint.

## Launch blockers

Do not implement or enable member rewards until all of the following exist:
1. Written advertiser/provider approval for incentivized member traffic and a campaign-specific member reward policy.
2. The first-party attribution service and its database migration, concurrency controls and security tests.
3. A reviewed reward eligibility policy, fraud/chargeback reserve and reversal process.
4. A complete double-entry ledger and reconciliation against provider-confirmed cash, campaign budgets and member liabilities.
5. Separate maker-checker finance approvals, immutable audit history, statements and payout reconciliation.
6. Legal, tax, privacy, security and payment-provider review, plus non-production end-to-end testing.

## Explicit non-goals

This specification does not activate any provider, offerwall, campaign, publisher placement, member traffic, reward, wallet credit, payable, withdrawal or settlement. It does not change current member balances or the existing task/offerwall systems.
