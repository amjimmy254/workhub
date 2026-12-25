# Stage 7 — campaign finance ledger foundation

## Implemented in the draft branch
- KES-only account catalogue, with campaign-specific and control accounts.
- Campaign finance journal headers with unique idempotency keys, source references, campaign and business-fund references, journal type, amount, creator and posting metadata.
- Double-entry journal lines with one-sided positive debit or credit values.
- Deferred database constraint triggers that require total debits and credits to equal the journal header amount before a journal can commit as posted.
- Append-only protection for posted journal headers and lines. Corrections must be represented by a new reversal/adjustment journal.
- Pure whole-KSh balance validation with safe-integer overflow checks.
- Unit tests for balanced, unbalanced, malformed and overflowed entries.

## Explicitly not enabled
This is a schema and validation foundation only. It has no route or service for posting journals, reserving or releasing campaign funds, accruing publisher payables, recording refunds, reconciling cash, creating settlements, or paying anyone. No account catalogue rows or journal rows are seeded. Existing business_funds balances are not updated. Member wallets, earnings, withdrawal settings, PalPluss configuration and payout flows are not accessed.

## Before journal posting can be implemented
1. Map every existing business_funds source and its provider reconciliation evidence.
2. Define a verified funding allocation model so campaign reservations cannot exceed unallocated provider-confirmed cash.
3. Specify journal entries for funding recognition, reserve, release, valid conversion, publisher payable, platform fee, refund, chargeback and reversal.
4. Add transaction-level row locks, idempotency conflict handling, concurrent budget-cap tests and immutable audit evidence.
5. Add two-person finance approval, role separation, reconciliation reports and exception queues.
6. Obtain independent accounting, legal, security and payment-provider review.

Do not enable live campaign launch or any settlement until those steps are complete.