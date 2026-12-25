# WORKHUB — Independent Accountant Review Worksheet

**Document status:** draft for professional review; no accounting conclusions are pre-approved by this worksheet.  
**Purpose:** obtain a signed, evidence-backed accounting policy before implementing journal posting, publisher payables, member reward liabilities, or settlement workflows.  
**Prepared for:** WORKHUB management and an independent Kenyan accounting professional.  
**Review date:** [to be completed]  
**Reviewer name / firm:** [to be completed]  
**Professional designation and membership number:** [to be completed]  
**Engagement / independence declaration:** [to be completed]

> **Important:** This is a decision and evidence checklist, not accounting, tax, legal, or audit advice. The reviewer must examine executed contracts, actual provider statements, bank/mobile-money settlement evidence, and the applicable reporting framework before signing. Blank or conditional answers mean the related production financial workflow remains blocked.

## 1. Commercial terms supplied for review

These are the current product/commercial decisions recorded by WORKHUB. Confirm that the executed contracts support them; do not treat them as accounting conclusions.

| Item | Current commercial decision | Reviewer confirmation / exception |
|---|---|---|
| Publisher settlement cycle | Monthly, Net 30 | [confirm / amend; define statement date and due-date rules] |
| Conversion eligibility | Only WORKHUB-reviewed `confirmed` conversions enter the candidate calculation | [confirm contract compatibility and recognition implications] |
| Commercial allocation | 30% WORKHUB share / 70% publisher pool | [confirm contractual basis and calculation base] |
| Publisher/member allocation | Publisher controls the split within its 70% pool, subject to contracts and law | [confirm enforceability, liability and recordkeeping] |
| Separation | Publisher settlement, member reward, member wallet credit and cash payout are distinct records/actions | [confirm required accounting treatment] |

## 2. Required accounting conclusions

For every question, record the conclusion, applicable framework/standard or legal basis, supporting contract/evidence, effective date, and any conditions.

### A. Principal versus agent

- Arrangement(s) reviewed: [advertiser / offer provider / publisher / other]
- Who controls the specified service before transfer to the customer? [answer]
- Who is primarily responsible for fulfilment and acceptability? [answer]
- Who has discretion in pricing? [answer]
- Who bears inventory, performance, refund, chargeback and credit risk? [answer]
- Conclusion for each arrangement: [principal / agent / other; explain]
- Required gross-versus-net presentation: [answer]
- Contract clauses and accounting references: [attach references]

**Reviewer conclusion and rationale:** [complete]

### B. WORKHUB 30% share and distributable revenue base

Choose and define the exact base; do not simply assume gross provider revenue or net cash received.

- Source amount: [provider-reported gross / provider-reported net / settled cash / other]
- Permitted deductions before split: [list]
- Deductions borne by WORKHUB after split: [list]
- Deductions borne by publisher pool: [list]
- Treatment of taxes, withholding, payment fees, refunds, chargebacks and FX: [define]
- Calculation formula, including order of operations: [write exact formula]
- Worked example with source statement references: [attach]
- Rounding method and allocation of residual KSh: [define]

**Approved distributable-base formula:** [complete]

### C. Recognition timing and liabilities

For each item, identify the recognition event, measurement basis, account classification, and evidence.

| Item | Candidate accounting classification (not a recommendation) | Recognition trigger to be approved | Evidence required |
|---|---|---|---|
| Advertiser funds received | Cash / clearing asset and corresponding credit | [complete] | Settled bank/provider record, invoice |
| Campaign restricted allocation | Restricted cash, liability, or internal control treatment as applicable | [complete] | Funding match, approved allocation |
| WORKHUB 30% share | Revenue / commission / other | [complete] | Contract and performance evidence |
| Publisher 70% pool | Publisher payable / pass-through / expense / other | [complete] | Publisher contract and eligible conversion evidence |
| Member reward allocation | Member payable / expense / other | [complete] | Publisher terms and member eligibility evidence |
| Member wallet balance | Wallet liability / subledger treatment / other | [complete] | Authorized wallet ledger evidence |
| Provider/platform fees | Expense / contra-revenue / other | [complete] | Provider statement/invoice |
| Refunds and chargebacks | Reversal / receivable / expense / other | [complete] | Original transaction and provider/bank evidence |

Do not treat a confirmed conversion, callback acceptance, reporting total, or wallet display as proof of cash receipt or an unconditional payable unless the signed policy explicitly supports that conclusion.

### D. Conversion reversals and recovery

Define separate treatment for reversals occurring:
- Before monthly statement cut-off: [complete]
- After statement issue but before Net 30 due date: [complete]
- After publisher settlement: [complete]
- After member wallet credit: [complete]
- After member cash-out: [complete]

For each case, specify who bears the loss, whether future amounts may be offset, consent/contract basis, whether a receivable is recognized, required approval, and how historical statements remain auditable.

### E. Tax and statutory obligations in Kenya

Reviewer to assess applicability and cite the current legal basis, registrations and contracts:
- Income tax and revenue presentation: [complete]
- VAT treatment and invoicing: [complete]
- Withholding tax obligations and certificates: [complete]
- Tax treatment of publisher and member payments: [complete]
- E-invoicing / record retention requirements: [complete]
- Any sector-specific, cross-border, or non-resident obligations: [complete]

**Tax advice reference / date:** [complete]

### F. Settlement terms and cash controls

- Statement issue date that starts Net 30: [complete]
- Calendar-day or business-day calculation and holiday rule: [complete]
- Minimum payment threshold and carry-forward: [complete]
- Dispute window and effect on due date: [complete]
- Failed, returned or partially completed settlement: [complete]
- Actual settled-funds definition and bank/mobile-money/provider clearing accounts: [complete]
- Reconciliation frequency and responsible reviewer: [complete]
- Unclaimed, dormant and expired balances: [complete]

## 3. Chart of accounts approval

Attach a complete chart of accounts or map each WORKHUB economic event below. No account codes should be seeded into production until this section is signed.

| Event | Account code | Account name | Type | Debit / credit rule | Currency | Evidence / source |
|---|---|---|---|---|---|---|
| Advertiser receipt | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Provider clearing | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Campaign reserve / restriction | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Campaign reserve release | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| WORKHUB revenue / commission | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Publisher pool / payable | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Member reward liability | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Provider fees | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Refund / chargeback / recovery | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Settlement bank / mobile money | [ ] | [ ] | [ ] | [ ] | KES | [ ] |
| Suspense / reconciliation differences | [ ] | [ ] | [ ] | [ ] | KES | [ ] |

## 4. Control and audit requirements

Confirm or specify:
- [ ] Journal maker, independent approver and poster must be separate people where required by risk policy.
- [ ] Role eligibility and approval limits are documented.
- [ ] No self-approval; approval evidence is immutable.
- [ ] Posted entries are append-only; corrections use linked reversals/adjustments.
- [ ] Idempotency keys and source references prevent duplicate posting.
- [ ] Row locking and concurrency controls prevent over-allocation and over-release.
- [ ] Campaign reserve release is blocked until closure and all outstanding obligations are reconciled.
- [ ] Publisher statements reconcile to confirmed conversion detail, provider statements and ledger.
- [ ] Member wallet entries are separate from publisher settlement entries.
- [ ] Payout requires separate authorization and external payment confirmation.
- [ ] Period close, reconciliation sign-off, exception handling and audit retention are defined.

Additional controls / limits: [complete]

## 5. Required attachments

- [ ] Advertiser terms and campaign order / invoice template.
- [ ] Provider/offerwall agreements and fee schedules.
- [ ] Publisher agreement and member reward terms.
- [ ] Sample provider earning and conversion statements.
- [ ] Sample bank, M-Pesa or payment-provider settlement evidence.
- [ ] Refund, chargeback and reversal clauses.
- [ ] Approved chart of accounts.
- [ ] Worked distributable-base and 30% / 70% calculation.
- [ ] Tax advice and statutory registration evidence, where applicable.
- [ ] Reconciliation and period-close procedure.

## 6. Reviewer decision and sign-off

**Overall result (select one):**
- [ ] Approved for implementation of the specified accounting rules.
- [ ] Approved subject to the conditions listed below.
- [ ] Not approved; further evidence or redesign required.

**Approved scope:** [list exact workflows and transaction types]  
**Excluded / blocked scope:** [list]  
**Conditions and unresolved items:** [list]  
**Effective date:** [date]  
**Next review date / trigger:** [date or event]

I confirm that I have reviewed the documents and evidence identified above and that the conclusions and limitations in this worksheet reflect my professional assessment. This sign-off does not authorize management to move funds; production activation requires separate management approval and tested operational controls.

- Reviewer full name: [complete]
- Professional designation / membership number: [complete]
- Firm: [complete]
- Signature: [complete]
- Date: [complete]

**WORKHUB management acceptance**
- Authorized representative: [complete]
- Role: [complete]
- Signature: [complete]
- Date: [complete]

## 7. Technical readiness findings

See the [Campaign Finance Technical Readiness Audit](campaign-finance-readiness-audit.md) for verified code-level controls and gaps, including journal actor separation, allocation release safeguards, funding reconciliation, and the boundary between advertiser campaign finance and legacy provider rewards.

## 7. Implementation gate

Until the worksheet and supporting accounting memo are signed and all required conditions are closed:
- Do not create production journal-posting or reserve-release endpoints.
- Do not accrue publisher or member payables.
- Do not generate statements represented as amounts legally due.
- Do not credit member wallets or initiate publisher/member payouts.
- Do not change advertiser funding, campaign reserves, balances or live campaign settings.

A signed worksheet is an accounting-policy input, not a substitute for legal review, security review, production testing, or explicit authorization for financial operations.
