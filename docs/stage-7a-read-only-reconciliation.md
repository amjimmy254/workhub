# Stage 7A — read-only campaign finance reconciliation

## Implemented
An admin-only endpoint is added:

`GET /api/admin/advertiser/finance-reconciliation`

It compares:
- Provider-confirmed advertiser invoice status and reward budget.
- Invoice business-fund ID against the campaign's funding ID.
- Business-fund external reference against the expected advertiser invoice reference.
- Business-fund gross amount against the invoice reward budget.
- Campaign budget against the funded reward budget.
- Launch-control status against net posted campaign reserve/release journal evidence.
- Funded invoices that have not yet been turned into campaign drafts.

## Important interpretation
The report is read-only. It does not update business-fund amounts, campaign state, launch controls, journals, member wallets, withdrawals, or payouts.

The shared `business_funds.available_amount` and `reserved_amount` fields can support other WORKHUB programmes and are not treated as campaign-specific cash. The report does not infer campaign cash availability from those aggregate fields.

The earlier Stage 4 reservation confirmation is a manual attestation. A reserved/live/paused launch control without sufficient posted campaign-ledger reserve evidence is flagged as a critical issue. An attestation is not proof that cash was ring-fenced.

Funded invoices without campaigns are reported for review; they are not automatically treated as an accounting error because a campaign draft may still be pending.

## Not implemented by this stage
No ledger posting, fund allocation, reserve/release movement, payable accrual, member reward, settlement, refund, chargeback, or payout is performed or enabled.
