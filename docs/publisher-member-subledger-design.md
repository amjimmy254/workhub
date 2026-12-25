# Publisher and Member Subledger Technical Design

**Status:** technical design only. No payable or member-reward liability is recognized by this document. No database tables, rows, calculations, APIs, statements, wallet credits, or payments are created by this design.

## 1. Purpose and separation

WORKHUB must keep three distinct records:

1. **Publisher payable subledger** — a future record of an amount owed by WORKHUB to a publisher, but only after the approved contractual and accounting recognition event.
2. **Member reward subledger** — a future record of an amount a publisher has allocated to a specific member under that publisher's own terms, only after the member reward's approved vesting/recognition event.
3. **Accounting general ledger** — balanced journals reflecting recognized assets, liabilities, revenue, expenses, reversals and settlements under the accountant-approved chart of accounts.

These records are not interchangeable. A publisher payable does not mean the publisher has paid its members. A member reward allocation does not mean the member wallet has been credited. A wallet credit does not mean external cash has been paid.

## 2. Current source evidence

The existing advertiser conversion record contains campaign, placement, click, member (nullable), advertiser event, conversion event, reward amount, status, receipt timestamp and review evidence. It supports `pending`, `confirmed`, `rejected` and `reversed` operational states.

The publisher identity is resolved through the approved placement's publisher application. A member attribution is sourced from the conversion/member click chain. These are source links, not evidence that a liability exists.

Under the accepted commercial rules, only eligible `confirmed` conversions are candidates for a future publisher settlement calculation. Confirmation alone is not an accounting recognition event and must not create a payable or wallet balance.

## 3. Proposed publisher payable record

A future publisher payable item should be uniquely linked to:
- original conversion ID and advertiser event;
- campaign ID and approved placement ID;
- publisher application ID and publisher contract/version;
- provider statement/evidence reference;
- calculation policy version and distributable-base definition;
- amount, currency, calculation timestamp and period;
- recognition rule/version, recognition timestamp and reviewer;
- original item ID for every reversal or recovery.

A publisher statement is a period-level view of eligible payable items, not a new source of entitlement. Statement issuance, dispute status, due date, settlement status and actual payment reference must be distinct fields/events. Net 30 starts from the contractually defined statement issue date, not from conversion receipt or confirmation.

## 4. Proposed member reward record

A future member reward item should be separate and uniquely linked to:
- original conversion ID;
- publisher application ID and publisher/member agreement version;
- member ID;
- publisher's effective-dated split configuration and its approval evidence;
- publisher pool amount and the publisher/member allocation calculation;
- calculation policy version, currency and whole-KSh rounding evidence;
- vesting/eligibility event, reversibility rule and original item reference.

The publisher controls the member/publisher split of its 70% pool, subject to its agreements and law. WORKHUB must not impose a universal member percentage or assume the whole publisher pool belongs to the member. A member reward candidate is not automatically a WORKHUB liability; the accountant must approve whether and when WORKHUB recognizes any corresponding obligation.

## 5. Required lifecycle separation

| Layer | Possible future states | What the state must not do |
|---|---|---|
| Conversion source | pending, confirmed, rejected, reversed | Confirmation must not create a payable or wallet credit |
| Publisher payable item | candidate, reviewed, recognized, disputed, reversed, settled | Candidate/reviewed must not be treated as a recognized liability |
| Member reward item | candidate, reviewed, vested, reversed, expired, credited | Candidate/reviewed/vested must not mutate the member wallet |
| Publisher statement | draft, reviewed, issued, disputed, closed | Statement generation must not itself transfer cash |
| Member wallet | separate wallet transaction lifecycle | Wallet credit must not be represented as publisher cash settlement |
| Cash settlement | separately authorized, submitted, confirmed, failed/reconciled | No subledger transition may initiate a payment by itself |

The final states and exact transition rules remain subject to accounting, contract and legal approval. These labels are a design vocabulary, not implemented states.

## 6. Reversal and correction model

- Never edit or delete a recognized item to hide a reversal.
- Every reversal/recovery must reference the original payable or member reward item and the original conversion.
- A reversal after statement issue must create a visible adjustment in a later statement or a separately approved correction; it must not silently rewrite a historical statement.
- A reversal after publisher settlement or member wallet credit requires a separately approved recovery/offset policy. Do not assume WORKHUB can claw funds back from a publisher or member.
- Partial reversals require a documented proportional/amount rule and idempotency key.
- Provider chargebacks, publisher disputes and member reward reversals are separate events and must preserve their evidence.

## 7. Required controls before implementation

- Signed accountant memo: principal/agent analysis, liability classification and exact recognition/vesting events for both publisher and member records.
- Executed advertiser, provider, publisher and member agreements.
- Approved definition of distributable revenue, provider-fee allocation and WORKHUB 30% / publisher pool 70% calculation base.
- Publisher split configuration with effective dates, version history, independent approval and no retroactive silent edits.
- Provider statement and settled-cash reconciliation evidence.
- Unique source constraints, idempotency, transaction locking and immutable audit events.
- Three-person maker/checker/poster separation for accounting journals; separate maker/checker/releaser controls for reserve releases.
- Period cut-off, monthly statement issue date, Net 30 business-day rules, dispute windows and minimums.
- Reversal/chargeback treatment before statement, after statement, after settlement and after wallet credit.
- Kenyan tax, VAT, withholding, invoicing, privacy and record-retention review.
- Isolated PostgreSQL tests for duplicates, concurrency, partial reversals, effective-dated splits, rounding, disputed items and failed settlement.
- Separate management authorization before any production financial workflow is enabled.

## 8. Implementation sequence after sign-off

1. Approve the accounting memo, contracts, account mapping and calculation policy.
2. Implement separate publisher payable and member reward candidate tables with immutable source links and no wallet/payment side effects.
3. Implement read-only candidate previews and period reconciliation.
4. Implement maker/checker review and journal posting only after accounting and security review.
5. Implement publisher statements and disputes.
6. Implement member wallet credit as a separate idempotent action with independent authorization.
7. Implement publisher cash settlement as a separate payment workflow with provider confirmation and reconciliation.

## 9. Current implementation boundary

This PR documents the target architecture only. It does not add tables, routes, calculations, statements, accounting journals, payables, member rewards, wallet credits, payouts, campaign activation, or advertiser credentials. Existing production finance behavior is unchanged.
