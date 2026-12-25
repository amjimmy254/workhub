# WORKHUB Campaign Finance Posting & Reconciliation Specification

**Status:** design specification only — not an accounting policy and not authorization to post journals or move money.  
**Scope:** advertiser-funded campaigns distributed through approved publisher placements, with WORKHUB members potentially completing eligible activities.

## 1. Non-negotiable controls

1. A provider-confirmed funded invoice is necessary but is not, by itself, proof that cash is available, campaign-specific, unencumbered, or recognized as revenue.
2. Campaign funding must be traceable to the exact advertiser payment, business-fund record, invoice reward budget, campaign budget, and currency (KES).
3. A shared business-fund total must never be treated as a campaign reserve. Campaign allocation is a distinct, campaign-specific control.
4. Journal entries must be balanced, idempotent, append-only after posting, and corrected through linked reversal/adjustment journals.
5. Drafting a journal must not change balances. Posting must be a separately authorized action, transactionally validated and audited.
6. The person who prepares a journal/allocation must not approve it. Launch approval must remain separate from finance approval.
7. No campaign launch until posted reserve evidence covers the full approved campaign budget, the campaign remains approved and funded, and at least one eligible publisher placement is approved.
8. No provider traffic, member reward, publisher payable, member wallet credit, refund or payout is activated by a campaign brief or journal draft alone.
9. Provider permission for incentivized traffic and publisher distribution is a separate external gate.
10. All money calculations use integer KES whole-KSh amounts under an explicitly approved policy; never use floating-point arithmetic.

## 2. Current schema and runtime boundary

The current campaign-finance-ledger.js provides schema creation and pure validation helpers. It defines account types, journal types, balanced-journal validation, a funding-allocation preview, and allocation transition validation. It does not expose a journal posting, reserve, release, payable, refund, chargeback, wallet-credit or payout API.

The database schema includes:
- campaign_finance_accounts
- campaign_finance_journals
- campaign_finance_journal_lines
- campaign_funding_allocations
- campaign_funding_allocation_events

Posted journals and allocation event evidence are protected against mutation. The balance constraint checks that posted journal debits and credits each equal the journal header amount.

The current launch control still requires posted campaign_reserve less posted campaign_release journals to cover the campaign budget. Manual reservation evidence is an attestation only and is not a ledger reserve.

## 3. Proposed lifecycle (not yet implemented)

### A. Funding evidence
- Match the advertiser invoice/payment to the provider-confirmed funded status.
- Verify the payment's business-fund ID, amount, currency, external payment reference, and settlement evidence against payment provider/bank records.
- Resolve disputes, reversals, chargebacks, pending settlement, fees, and restrictions before treating the amount as available.
- Store source evidence and reviewer identity; do not infer settled cash from a status label alone.

### B. Campaign allocation proposal
- Create a preview against the exact invoice reward budget and campaign budget.
- Check remaining invoice and campaign allocation capacity under a transaction/lock to prevent concurrent over-allocation.
- Use a unique idempotency key tied to the source payment and campaign.
- Require a different administrator to approve the proposal.
- Record immutable proposal/approval events. An allocation record is not a journal and does not itself prove a reserve.

### C. Reserve journal
- Only after accounting policy and account mapping are approved, create a balanced draft reserve journal for the campaign-specific allocation.
- Validate that the source payment, business fund, approved allocation and campaign all match.
- Require an independent approver and evidence reference.
- Post atomically: lock the draft and relevant source/allocation rows; validate idempotency, approval, journal lines, currency, balance and available campaign allocation; write posted metadata and audit event in one database transaction.
- A posted reserve is an accounting restriction/segregation record. It must not be described as a bank transfer unless an actual transfer occurred.

### D. Campaign operation and release
- Launch remains subject to campaign approval, provider permissions, approved placement, posted reserve coverage and independent launch approval.
- Pause/close stops new traffic; it does not automatically release funds.
- Release only the verified unspent amount after campaign closure and reconciliation of pending conversions, reversals, refunds, disputes, publisher/member obligations and contractual holdbacks.
- Release journals must reference the original reserve and have strict cumulative limits. Never allow release greater than the remaining reserve.

### E. Conversion and payable recognition
- Treat provider conversion states as operational evidence, not automatically as cash or payable.
- Validate callback signature, provider event ID, placement, publisher, campaign, member attribution, status transition, amount, currency, caps and duplicate/replay conditions.
- Pending, confirmed, reversed and rejected conversions must have explicit state rules.
- Publisher/member obligations should be recognized only at the event defined by approved contracts and accounting policy. Do not infer recognition timing from a callback name.
- Reversals must reference the original accrual and must not silently overwrite it.

### F. Settlement and member wallet
- Publisher payable settlement and member wallet credit are distinct subledgers and distinct actions.
- WORKHUB's commercial split is 30% WORKHUB / 70% publisher pool; each publisher controls the member/publisher split. These commercial terms do not by themselves determine revenue recognition, account classification, or the amount payable on a particular conversion.
- Reconcile provider gross funded/earned amount, provider fees, WORKHUB share, publisher pool, publisher share, member reward, reversals, and rounding before posting.
- Member wallet credit requires a separately authorized, idempotent wallet transaction linked to approved conversion and payable evidence. A journal must not directly mutate the member wallet.
- Cash payout requires separate payout authorization, provider/M-Pesa confirmation, settlement reference, and reconciliation. No payout is initiated by this specification.

## 4. Publisher and member subledger design

See [Publisher and Member Subledger Design](publisher-member-subledger-design.md) for the separate candidate-record model, source links, lifecycle boundaries, and controls. It is a technical design only: it does not create payable records, recognize liabilities, calculate distributable amounts, credit wallets, or enable settlement.

## 5. Technical readiness audit

The source-level implementation findings and remaining launch blockers are recorded in [Campaign Finance Technical Readiness Audit](campaign-finance-readiness-audit.md). This is a code/schema review, not an accounting opinion or production authorization.

## 6. Independent accountant review worksheet

Use [the independent accountant review worksheet](accountant-review-publisher-ledger.md) to record the principal/agent conclusion, distributable revenue formula, recognition events, tax treatment, chart of accounts, reversal policy, and reviewer sign-off. No unresolved or conditional field should be treated as approved. The worksheet is a review aid, not an accounting opinion or authority to post entries.

## 7. Accepted commercial settlement decisions\n\nThe current product decisions are documented in [Publisher Commercial Settlement Rules](campaign-commercial-settlement-policy.md). They record monthly Net 30 publisher settlements, confirmed eligible conversions only, WORKHUB 30% / publisher pool 70%, and publisher-controlled member splits. These are commercial rules, not a signed accounting policy; the principal/agent analysis, distributable revenue base, fee allocation, recognition point, tax treatment and reversal accounting still require qualified written approval.\n\n## 8. Accounting decisions requiring qualified review

Do not implement account mappings or production posting until a qualified accountant familiar with relevant Kenyan requirements and actual contracts has approved these decisions in writing:

1. **Principal vs agent:** Is WORKHUB acting as principal or agent for each advertiser/provider arrangement? Who controls the service before delivery, and who is contractually responsible?
2. **Revenue recognition:** Is WORKHUB revenue recognized gross or net, and at what performance obligation/event? Does the 30% represent a commission, platform fee, or another contractual amount?
3. **Publisher pool:** Is the 70% a payable, a pass-through amount, a cost of sales, or another liability/expense? At what event does the obligation become unconditional?
4. **Member reward:** Is a member reward a payable, marketing expense, cost of sales, or another classification? When is it earned, vested, and reversible?
5. **Cash and settlement:** Which bank/mobile-money/provider clearing accounts represent actual settled funds? How are processing fees, FX, timing differences and failed settlements represented?
6. **Refunds and chargebacks:** Which party bears them? How do they affect campaign reserves, publisher payables, member wallets and prior payouts?
7. **Tax and statutory treatment:** VAT, withholding, invoicing, record retention and other applicable Kenyan tax obligations.
8. **Rounding and currency:** Exact rounding method and treatment of fractional KES/provider currencies.
9. **Unclaimed/expired balances:** Treatment of unused campaign budgets and unpaid publisher/member balances.
10. **Financial statements and close:** Reconciliation frequency, period cut-off, suspense accounts, write-offs and audit evidence.

## 9. Required account-mapping worksheet

The following are categories to map, not approved account names or codes:

| Economic event | Candidate category | Required evidence |
|---|---|---|
| Advertiser funds received | Bank/payment-clearing asset and corresponding liability or revenue treatment | Settled transaction and invoice |
| Campaign reserve | Restricted/allocated campaign funds or internal control account | Approved allocation and reserve journal |
| Campaign release | Reversal of reserve restriction | Closure and remaining-budget reconciliation |
| WORKHUB fee/share | Revenue or commission only as determined by principal/agent analysis | Contract and qualifying performance event |
| Publisher pool | Publisher payable/liability or approved alternative | Contract, approved conversions and calculation |
| Member reward | Member payable/liability or approved alternative | Eligibility, approval and reward calculation |
| Provider fee | Expense or contra-revenue as policy determines | Provider statement/invoice |
| Refund/chargeback | Appropriate liability/asset/revenue reversal | Provider/bank evidence and original transaction |

No account codes, opening balances or production journal templates are approved by this document.

## 10. Required implementation gates

Before a posting API can be built:
- [ ] Signed accounting memo approving principal/agent treatment and recognition events.
- [ ] Approved chart of accounts and account-code mapping for each transaction type.
- [ ] Contract matrix for advertiser, provider, publisher and member obligations.
- [ ] Documented reserve/release, refund, chargeback and reversal rules.
- [ ] Defined available-funds calculation reconciled to actual settled cash.
- [ ] Defined maker-checker permissions and limits.
- [ ] Transaction isolation/locking and idempotency design reviewed.
- [ ] Immutable audit trail and period-close controls tested.
- [ ] Independent tests for duplicate callbacks, concurrency, partial reversals, over-release and failed settlements.
- [ ] Sandbox reconciliation against provider statements and actual bank/mobile-money settlement records.
- [ ] Separate explicit authorization before any production money movement or member-wallet integration.

## 11. Explicitly out of scope

This specification does not create journal rows, allocate funds, post entries, reserve or release money, calculate spendable balances, recognize revenue or payables, credit member wallets, initiate M-Pesa/PalPluss payouts, enable traffic, or approve any provider. Existing production controls remain in force.
