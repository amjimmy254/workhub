# WORKHUB Campaign Finance — Technical Readiness Audit

**Audit type:** source-code and schema review; documentation only.  
**Reviewed branch:** `main`  
**Review date:** 25 December 2026  
**Purpose:** identify what is implemented, what remains blocked, and the technical controls required before any advertiser campaign finance posting or publisher/member settlement workflow is built.

## 1. Executive result

<badge>NOT READY FOR FINANCIAL OPERATIONS</badge>

The campaign-finance foundation is deliberately incomplete. The inspected code provides schema creation, pure validation helpers, read-only ledger inspection and reconciliation. It does not expose a campaign journal-posting endpoint, payable-accrual workflow, reserve-release workflow, publisher settlement workflow, or member-wallet credit integration.

This is an appropriate safety boundary while accounting treatment and executed commercial terms remain unsigned. Do not interpret schema support for a journal type or an allocation state as permission or capability to perform that operation.

## 2. Verified implemented controls

| Area | Verified implementation | Limitation |
|---|---|---|
| Journal model | KES account, journal and journal-line schema; unique journal idempotency key; source references; campaign and business-fund links | No account rows are seeded and no posting service is exposed |
| Double entry | Pure whole-KSh balance validator and deferred database constraint requiring posted journal debits and credits to equal header amount | No production posting transaction exists to exercise the complete lifecycle |
| Journal approval | Draft-only approval evidence, separate creator/approver, immutable approval evidence and approved journal details | Database guard does not require the poster to differ from the approver; role/permission policy and posting service remain unimplemented |
| Posted evidence | Posted journal headers/lines protected against mutation; correction model uses new reversal/adjustment records | No posting or reversal API exists |
| Funding allocation | Campaign-specific allocation schema, unique campaign/payment/idempotency constraints, proposal validation and preview-only helper | No route/service creates or approves allocations; preview does not reserve cash |
| Allocation events | Append-only event table and state-transition trigger | No workflow writes or reconciles event history |
| Reconciliation | Admin read-only report compares invoice, fund link, campaign reserve/release journal totals and conversion exposure | It is a record comparison, not proof of settled cash, payable, or spendable funds |
| Ledger inspection | Admin-authenticated read-only journal/account inspector | It reports stored evidence only; it does not calculate spendable balances or validate an accounting policy |
| Conversion eligibility | Callback starts conversions as pending; admin review supports confirmation, rejection and reversal with audit evidence | Confirmation is only a candidate eligibility state; it does not establish an accounting payable or cash entitlement |

## 3. Findings and required remediation

### F-01 — Accounting policy and chart of accounts are not approved

**Severity:** Critical / launch blocker

The 30% WORKHUB / 70% publisher-pool commercial rule is recorded, but the gross-versus-net distributable base, principal/agent conclusion, fee allocation, revenue and liability classification, recognition timing, tax treatment, rounding and reversal recovery rules remain unresolved.

**Required:** obtain the signed independent accountant worksheet and supporting accounting memo, contract matrix and chart of accounts before creating production journal templates or posting workflows.

### F-02 — Journal posting is not implemented

**Severity:** Critical / launch blocker

The campaign ledger module explicitly exposes no posting API. The schema can represent draft/posted journals, but that does not make posting operationally available.

**Required before implementation:** reviewed transaction service with source-row locks, idempotency conflict handling, balanced-line validation, independent approval, audit event, atomic commit and safe retry semantics. The service must reject incomplete source evidence and all unapproved account mappings.

### F-03 — Posting separation is incomplete at the database guard

**Severity:** High / pre-posting control gap

The journal approval trigger requires the poster to differ from the creator and requires an independent approver, but the inspected trigger does not require `posted_by <> approved_by`. Thus the schema does not enforce three distinct actors if the intended policy is maker, checker and poster separation.

**Required:** management/accountant to decide whether checker and poster must always be distinct. If so, enforce it in both database constraints/triggers and service authorization, and test all actor permutations before any posting endpoint is introduced. No live schema change is made by this audit.

### F-04 — Allocation release guard is weaker than a financial release control

**Severity:** Critical / reserve-release blocker

The allocation schema permits `allocated -> released` when a release timestamp is supplied. The inspected guard does not require release approval evidence, a distinct releaser/approver, a reconciled amount, proof of campaign closure, or confirmation that all conversion, publisher and member obligations are resolved. The event table is append-only, but it does not itself implement these business checks.

**Required:** keep reserve release unavailable. Before implementation, require a separately authorized release proposal, closure and exposure checks, exact remaining-reserve calculation, independent approval, source-linked immutable event, idempotency, cumulative release ceiling and transaction-level locks.

### F-05 — Funding evidence and campaign allocation are separate but not yet operationally reconciled

**Severity:** Critical / launch blocker

The reconciliation report checks the stored invoice/fund identifiers, campaign-only scope, external reference, gross amount and posted reserve totals. The allocation preview checks matching IDs and budget ceilings, but it is preview-only and does not prove the money is settled, unencumbered or available for this campaign.

**Required:** approve the actual settled-funds definition and evidence sources; reconcile provider/bank/mobile-money settlement records; implement locked, idempotent campaign allocation only after policy approval. Never treat a provider status label or shared business-fund balance as campaign-specific cash.

### F-06 — Publisher and member obligations remain unimplemented

**Severity:** Critical / settlement blocker

The code has conversion operational states and a journal type named for publisher payable accrual, but no verified publisher payable subledger/accrual, statement, member reward liability, or monthly Net 30 settlement workflow was found in the inspected campaign ledger foundation.

**Required:** after accounting and contract approval, design separate ledgers and lifecycle states for WORKHUB revenue, publisher pool, publisher payable, member reward liability, member wallet credit and external cash settlement. Do not collapse them into a single conversion or wallet balance.

### F-07 — Legacy provider reward settings must not be reused for advertiser campaign splits

**Severity:** High / configuration-boundary risk

The separate `finance-routes.js` legacy finance settings schema has defaults for a KES-per-USD rate and a 43% member / 57% owner provider-reward split. These are distinct from the advertiser campaign commercial rule of 30% WORKHUB / 70% publisher pool. The legacy settings also expose their own admin update routes.

**Required:** keep these settings and their existing member payout/withdrawal flows separate. Do not map, copy, or silently reinterpret the 43/57 settings as advertiser campaign allocation. Any future consolidation requires a separately reviewed migration plan and explicit authorization.

### F-08 — Reconciliation is not a substitute for a signed-off close process

**Severity:** High

The current reconciliation endpoint is read-only and useful for identifying mismatched funding links, reserve coverage, releases and conversion exposure. It explicitly does not prove cash availability, payables, invoices or member balances. The ledger inspector similarly displays stored journal evidence only.

**Required:** define period cut-off, provider statement matching, cash reconciliation, exception ownership, unresolved disputes, journal review, publisher statement approval and independent close sign-off.

## 4. Production implementation gates

Do not enable campaign finance posting, allocation release, publisher payables, statements represented as due, member wallet credits, or external settlements until every applicable gate is closed:

- [ ] Signed accounting memo: principal/agent, revenue classification, liability recognition, distributable base and fee allocation.
- [ ] Signed accountant worksheet and approved chart of accounts with account codes and debit/credit rules.
- [ ] Executed advertiser, provider, publisher and member contract matrix.
- [ ] Approved treatment for taxes, withholding, FX, rounding, refunds, chargebacks and post-settlement recovery.
- [ ] Verified settled-funds evidence and campaign-specific available-funds model.
- [ ] Maker/checker/poster role matrix, limits and database-enforced separation.
- [ ] Journal posting service with source locks, idempotency, immutable evidence and atomic balance validation.
- [ ] Allocation and release workflow with closure, exposure, approval and cumulative-ceiling controls.
- [ ] Separate publisher payable, member reward, wallet-credit and cash-settlement subledgers/workflows.
- [ ] Monthly statement period, Net 30 issue/due date, business-day, minimum and dispute rules.
- [ ] Isolated tests for concurrency, duplicate callbacks, replay, partial reversal, over-allocation, over-release, failed payment and period close.
- [ ] Independent legal, security, accounting and payment-provider review.
- [ ] Explicit management authorization for each production financial capability.

## 5. Scope and safety statement

This audit reviewed source and schema definitions only. It did not query or export production financial records, inspect actual balances, create accounts, create journals, allocate or release funds, change settings, activate campaigns, issue advertiser credentials, credit member wallets, or initiate payouts.

All findings are implementation-readiness observations, not an audit opinion, assurance engagement, legal opinion or accounting advice. The accountant's signed policy and separate management authorization remain mandatory.
