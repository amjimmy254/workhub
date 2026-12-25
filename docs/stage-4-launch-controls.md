# WORKHUB Performance Network — Stage 4

## Campaign budget readiness and controlled launch

This stage adds an explicit launch-control record for each approved campaign. A campaign cannot receive tracked traffic or conversion postbacks unless its launch control is live.

### Launch sequence

1. An administrator creates a launch-control record for an approved campaign backed by a provider-confirmed funded payment.
2. The record begins as `awaiting_reservation`. This is only a reservation request/intent; it does not move money or update any financial ledger.
3. A finance administrator first ring-fences the required amount using the separately approved finance process, then records a reference and evidence note. The application records this attestation as `reserved`; the evidence is not independently verified by this feature.
4. A different administrator must approve launch. The campaign must remain approved and funded and have at least one approved publisher placement.
5. The record becomes `live`, allowing the tracking redirect and signed conversion postbacks. Administrators can pause or close the launch control to stop new traffic/postbacks.

### Safeguards and boundaries

- The recorded reserved budget must cover the campaign's entire approved budget.
- The campaign's provider-confirmed payment and approval status are checked when creating the launch record and again at launch.
- Two-person control is enforced: the administrator who attests the reservation cannot approve launch.
- The tracking redirect and conversion receiver both require a live launch-control record.
- Conversion caps and campaign budget checks remain enforced under a database transaction.
- Reservation evidence is a human attestation. This stage does not independently verify a bank statement, provider settlement, or actual ring-fencing.
- No update is made to `business_funds`, advertiser payment balances, member wallets, wallet transactions, withdrawal records, PalPluss settings, or payout ledgers.
- No money is collected, moved, allocated, settled, or paid out by this stage.
- Do not approve a reservation attestation unless the funds have actually been ring-fenced under WORKHUB's approved finance process.

### Admin APIs

- `GET /api/admin/advertiser/launch-controls` — launch-control queue.
- `POST /api/admin/advertiser/campaigns/:id/launch-control` — create a reservation-intent record for an approved, funded campaign.
- `PATCH /api/admin/advertiser/launch-controls/:id` with `action=confirm_reservation`, `reservationReference`, and `reservationEvidence` — record finance attestation.
- `PATCH /api/admin/advertiser/launch-controls/:id` with `action=launch` — separate administrator approves live traffic.
- The same PATCH endpoint supports `action=pause` and `action=close`.

This is a controlled launch gate, not a complete escrow or double-entry reservation ledger. A later finance stage must implement a properly reconciled, transaction-safe reserve/release ledger before WORKHUB automates any movement of funds.


## Additional fail-closed launch condition

A manual reservation reference and evidence note are not sufficient to activate traffic. The launch endpoint now checks posted campaign-finance journal entries and requires the net campaign reserve (reserve journals less release journals) to cover the full campaign budget. Because journal posting is not enabled in this phase, campaigns remain unable to go live until a separately reviewed posting workflow exists. Tracking and conversion endpoints continue to require a live launch control. This prevents a manual attestation from being mistaken for an actual financial reserve.
