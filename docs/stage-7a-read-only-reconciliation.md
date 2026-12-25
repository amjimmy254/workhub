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


# Stage 8 — campaign-specific allocation foundation

The finance ledger schema now includes two campaign-specific tables:

- `campaign_funding_allocations`: one allocation proposal per campaign and per advertiser invoice, linked to the exact campaign, funded payment, and business-fund record. It uses KES whole amounts, unique idempotency keys, and separate proposer/approver identities.
- `campaign_funding_allocation_events`: append-oriented event evidence for proposals, approvals, releases, and cancellations, with unique idempotency keys and actor/evidence references.

A pure validation helper accepts an allocation proposal only when the invoice is provider-confirmed as funded, the invoice and campaign reference the same business-fund ID, and the proposed amount is within both the invoice reward budget and campaign budget.

## Stage 8 boundaries

This is schema and validation groundwork only. It creates no allocation records, posts no journal, changes no launch control, and does not reserve or release funds. It does not read or decrement the shared `business_funds.available_amount` aggregate. No public or admin mutation endpoint is added. No member wallet or payout path is involved.

The next review must implement transactional posting only after confirming exact database constraints and a campaign-specific available-funds source. It must lock the relevant invoice/campaign/allocation rows, enforce idempotency inside one database transaction, post balanced journals, and maintain two-person approval. Provider reversals and release accounting must be handled before enabling launch.


## Stage 8A — allocation lifecycle safeguards

The allocation schema now has database-level transition guards. Only these transitions are accepted: proposed to allocated, proposed to cancelled, and allocated to released. Every proposal must record an authenticated proposer. Approval requires a distinct approver and timestamp; release requires a timestamp. Approval/release metadata can change only during the corresponding valid state transition, and a cancelled proposal cannot contain approval or release metadata. Allocation identity, funding references, idempotency key and amount cannot be edited after proposal creation. Allocation event records are append-only.

Pure unit tests cover the transition policy and two-person approval rule.

This remains groundwork only. No allocation transition is currently exposed through an API or invoked by application code. The database guards do not themselves verify provider funds or move cash. Transactional posting with row locks, balanced journal entries, idempotency handling and independently verified funding remains a separate future stage.


## Stage 8C — advertiser funding isolation

Advertiser reward funds are now tagged with a separate `campaign_only` funding scope. The schema migration labels existing business-fund records linked to advertiser invoices as campaign-only without changing their amounts or balances. New PalPluss-confirmed advertiser reward funds are created with that scope. Manual task publication and automatic task generation accept only `general` funds, preventing advertiser campaign budgets from being consumed by unrelated WORKHUB assignments.

This is a funding-scope safeguard, not a reserve or settlement implementation. It does not move money, credit member wallets, or alter existing balances. Existing advertiser funds remain attached to their advertiser invoices and campaigns.


Campaign draft creation also requires the linked reward fund to be tagged `campaign_only`, carry the exact advertiser invoice-derived external reference, and have a gross amount equal to the invoice reward budget. A funded invoice without this matching isolated fund cannot create a campaign draft.

The read-only reconciliation now also verifies the `campaign_only` scope and lists any legacy WORKHUB task records still referencing campaign-only funds. These potential historical overlaps are surfaced for manual investigation only; the report does not alter task funding or balances.

The general task funding queue now lists only `general` funds, matching the server-side publication and scheduler restrictions. Campaign-only funds remain available for campaign-specific reconciliation and are not exposed as selectable general task funding.
