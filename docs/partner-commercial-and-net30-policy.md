# WORKHUB partner commercial and settlement policy

**Status: recommended operating policy — not yet an active payment promise or automated settlement feature.**

This policy is the recommended default for partner contracts and future finance implementation. Legal, tax, accounting, provider and operational review must be completed before publishing it as a binding term.

## 1. Advertiser funding: prepaid before launch

- Advertisers pay the approved campaign invoice before a campaign can enter the live state.
- The invoice must separately show the campaign reward budget, WORKHUB service fee, applicable taxes (if any), total due, currency, invoice reference and payment instructions.
- Campaign funds are restricted to that campaign. They must not be mixed with member funds or general operating funds.
- A provider payment callback is not enough by itself: reconcile the transaction with the payment provider and invoice, then post balanced finance-ledger entries.
- Campaign launch requires cleared funds, a documented reserve, approved campaign terms, an approved property/placement and an independent launch approval.
- Do not offer routine advertiser Net 30 at launch. Consider credit terms only after a documented credit assessment, signed agreement, limits, invoicing controls, collections process and management approval.

## 2. Publisher settlement: monthly Net 30

Recommended default for eligible publishers:

- Close each calendar month's eligible activity at 23:59:59 East Africa Time on the final calendar day.
- Start the Net 30 clock on the first calendar day after month-end. Pay the approved, undisputed amount no later than 30 calendar days after that close.
- Only conversions confirmed by the advertiser/provider, attributable to an approved publisher placement, within the campaign terms and accepted after fraud/quality review qualify.
- Pending, rejected, reversed, disputed, duplicate, invalid or unverified conversions are excluded. Reversals after a prior close must be carried as a separately visible adjustment with an audit trail and must never silently rewrite a paid statement.
- Publish a monthly statement showing gross eligible value, reversals/adjustments, agreed WORKHUB fees, taxes/withholding where applicable, net payable, currency, period, payment status and expected payment date.
- Apply a minimum settlement threshold only if it is disclosed in the publisher agreement. Do not invent or silently change one.
- Pay only to a verified beneficiary and supported payment rail. Require maker-checker approval, idempotent payment references, provider reconciliation and proof of settlement.
- If a payment is blocked or disputed, show the reason and the next review step; do not mark it paid until provider evidence confirms settlement.

## 3. Attribution and financial separation

- Clicks and confirmed conversion values in analytics are performance reporting, not a payable balance.
- A conversion must have durable campaign, placement, publisher, click and event references before it can enter a settlement calculation.
- Member rewards, publisher payables, advertiser campaign funds, WORKHUB fees and taxes must be separate ledger accounts/buckets.
- No direct wallet balance update may substitute for a balanced, auditable ledger transaction.
- Every financial event must be idempotent, timestamped in UTC and displayed in East Africa Time where appropriate.
- Keep append-only audit records for approvals, reversals, adjustments, invoices and settlement actions.

## 4. Controls required before enabling Net 30

Do not advertise or automate Net 30 until all of the following exist and pass production tests:

1. A double-entry finance ledger with balanced journal enforcement and immutable references.
2. Reliable member-level attribution; current click records must identify the eligible member without exposing personal data to partners.
3. A settlement subledger that calculates monthly eligible publisher payables from confirmed, non-reversed events.
4. Signed publisher agreements, verified legal/business and beneficiary details, tax treatment and dispute terms.
5. Monthly statements, invoice/credit-note handling, maker-checker approval, payout provider reconciliation and failure/retry handling.
6. Fraud review, chargeback/reversal reserves, negative-balance handling and a documented dispute window.
7. Reconciliation tests for duplicate callbacks, delayed callbacks, out-of-order events, partial payment, failed payment and reversals after settlement.
8. Finance, legal and operational sign-off for the applicable countries and payment rails.

## 5. Member-facing separation

Publisher commercial terms must not be exposed in the member dashboard. Member task eligibility, reward values, pending/confirmed states and any applicable wallet rules must remain clear and accurate in the member experience. Never imply guaranteed earnings.

## 6. Rollout recommendation

1. Keep advertiser campaigns prepaid.
2. Build and test publisher Net 30 as a statement-and-payable workflow in a non-production environment.
3. Run at least two complete simulated monthly closes and reconciliation cycles.
4. Pilot with a small number of approved publishers under signed terms.
5. Enable broader settlement only after finance and compliance sign-off.

**Current implementation boundary:** the existing partner analytics dashboards report confirmed conversion value but do not create publisher payables, member credits, invoices, settlement statements or payouts. This document does not change those systems or authorize money movement.
