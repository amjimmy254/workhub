# WORKHUB Publisher Commercial Settlement Rules

**Status:** recorded commercial product decisions for implementation planning. This is not a signed accounting policy, tax opinion, or authority to create payables or move money.

## 1. Decisions already accepted

1. **Publisher settlement cadence:** monthly settlement cycle, on Net 30 terms. The publisher agreement and statement template must specify the statement issue date that starts the 30-day payment term, applicable business-day handling, minimum settlement threshold (if any), and treatment of disputed items before a payment workflow is enabled.
2. **Conversion eligibility:** only conversions that have passed WORKHUB's eligibility review and are in the `confirmed` state may enter a publisher settlement calculation. `pending`, `rejected`, and `reversed` conversions are excluded. A provider callback being accepted is not confirmation.
3. **Commercial share:** WORKHUB's share is 30% of the approved distributable revenue base; the remaining 70% is the publisher pool.
4. **Publisher-controlled member split:** each publisher controls how its 70% pool is divided between the publisher and its members, subject to the publisher/member terms and applicable law. WORKHUB does not impose a universal member percentage.
5. **Separate records and actions:** WORKHUB's share, publisher pool, publisher share, member rewards, wallet credits, and cash settlements must be separately identified. A publisher settlement must not itself credit member wallets.
6. **Adjustments:** provider fees, contractual deductions, reversals, chargebacks, and rounding must be reconciled before the distributable base and split are calculated. A reversal must remain visible and reference the original conversion/accrual; it must not rewrite historical statements or silently erase an earlier liability.

## 2. Calculation order to implement only after accounting approval

The proposed calculation sequence is:

1. Start from provider-verified campaign earnings attributable to eligible confirmed conversions for the statement period.
2. Apply only provider fees, contractual deductions, and adjustments that the executed agreements permit and that have documentary evidence.
3. Exclude pending, rejected, and reversed conversions; identify post-confirmation reversals separately and apply the agreed recovery/offset rule.
4. Calculate the approved distributable revenue base using the accountant-approved definition.
5. Allocate 30% to WORKHUB and 70% to the publisher pool using whole-KSh arithmetic and a documented rounding rule.
6. Apply the publisher's configured member/publisher split to its 70% pool, with versioned effective dates and an auditable approval trail.
7. Produce a monthly publisher statement and calculate the due date under the Net 30 contract term.
8. Keep member wallet credit and external cash payout as separate, independently authorized, idempotent workflows.

**Important:** this sequence does not decide whether the 30%/70% split is applied to gross provider revenue or net revenue after fees. The approved distributable base must be defined in the signed accounting memo and contracts first.

## 3. Conversion lifecycle currently present in code

The current advertiser callback inserts a conversion as `pending`. The admin review endpoint permits `pending -> confirmed`, `pending -> rejected`, and `confirmed -> reversed`, recording reviewer identity, timestamp, note, and a campaign tracking audit event. The review response explicitly says that saving a status does not initiate settlement, member rewards, or publisher payouts.

Consequences for future implementation:

- Only a `confirmed` conversion is a candidate for the monthly settlement calculation.
- Confirmation is necessary for eligibility under the accepted commercial rule, but does not itself create an accounting payable, member wallet credit, or cash entitlement.
- The accounting memo must determine the recognition point and treatment of reversals occurring before and after statement issue, due date, or actual settlement.
- Existing conversion status updates are operational review records, not a journal or payment.

## 4. Separation of obligations

| Record/action | Meaning | Must not be treated as |
|---|---|---|
| Confirmed conversion | Eligible operational event, subject to contract and accounting review | Cash receipt, publisher payable, or member balance |
| Publisher pool calculation | Commercial allocation of the approved 70% pool | Automatically vested publisher or member liability |
| Publisher payable | Liability only when the approved recognition conditions are met | A conversion count or reporting total |
| Member reward | Publisher-defined member allocation under its terms | Publisher cash settlement |
| Member wallet credit | Separate internal wallet transaction | Journal posting or publisher payout |
| Publisher settlement | External cash payment against reconciled payable | Member wallet credit |

## 5. Decisions still requiring written approval

A qualified accountant familiar with Kenyan requirements and the executed advertiser, provider, publisher, and member contracts must approve:

- Principal-versus-agent analysis for each relevant WORKHUB arrangement.
- Whether the 30% WORKHUB share is gross revenue, net commission, or another classification.
- Whether the 70% publisher pool is a liability, pass-through amount, expense, or another classification, and the exact recognition event.
- Whether provider fees are deducted before or after the 30%/70% split, including who contractually bears each fee.
- The exact definition of distributable revenue and evidence source for provider earnings.
- Publisher/member liability recognition, vesting, expiry, and reversal treatment.
- Statement issue date, Net 30 due-date calculation, business-day rules, disputes, minimums, and settlement failure handling.
- Tax, VAT, withholding, invoicing, and statutory record requirements.
- Rounding, fractional provider amounts, FX, and KES conversion policy.
- Chargeback and post-settlement recovery allocation, including treatment of amounts already paid to publishers or credited to members.

## 6. Implementation gates

Do not implement production publisher-payable accrual, monthly statements that claim amounts are payable, wallet credits, or settlement execution until all of the following exist:

- Signed accounting memo and approved chart of accounts.
- Executed contract matrix reflecting the commercial rules above.
- Approved distributable-base and fee allocation formula.
- Defined period cut-off and Net 30 date calculation.
- Versioned publisher/member split settings and effective-date rules.
- Maker-checker roles, approval limits, audit events, and idempotency.
- Reversal/chargeback rules covering pre-statement, post-statement, and post-payment cases.
- Reconciliation to provider statements and actual settled cash.
- Isolated integration tests for duplicate conversions, concurrent statements, partial reversals, rounding, and failed settlements.
- Separate explicit authorization before any production financial operation.

## 7. Current safety boundary

This document records accepted commercial terms and identifies accounting questions; it does not create or change any conversion, journal, payable, balance, wallet, reserve, settlement, or payout. No live campaign or advertiser is activated by this document.
