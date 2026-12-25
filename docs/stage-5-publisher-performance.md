# Stage 5 — Publisher performance reporting

This stage adds an admin-only, read-only operational report at:

`GET /api/admin/advertiser/publisher-performance`

Optional query parameters:
- `from` and `to`: inclusive click-date range in ISO `YYYY-MM-DD` form.
- `campaignId`: campaign UUID.
- `publisherId`: publisher-application UUID.

The report groups results by publisher, campaign and placement. It shows click counts, received conversions by review status, and pending/confirmed conversion value.

## Financial boundary

This is reporting only. A confirmed conversion value is a tracking metric, not a publisher payable, settlement instruction, or member wallet credit. The endpoint does not create payout records, update business funds, alter wallet balances, or change withdrawal settings. Publisher settlement requires a separately designed and reconciled ledger workflow with its own controls and approvals.

The endpoint is administrator-authenticated, validates filters, and caps results at 500 placement rows.
