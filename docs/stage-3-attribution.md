# WORKHUB Performance Network — Stage 3

## Attribution and conversion validation foundation

This stage adds an admin-managed placement record that joins an already-approved publisher application to an already-approved campaign. Placement approval is an additional gate before a tracking link can record traffic.

### Implemented
- Admin creation and review of campaign placements.
- One-time display of an opaque tracking token; only its SHA-256 hash is stored.
- Tracking redirect is gated by a live Stage 4 campaign launch-control record; without one, traffic is not served.
- Country targeting and click metadata minimization (hashed IP and user-agent; no raw IP stored).
- Live click issuance creates a 24-hour click reference only when the placement and campaign pass all approval, country, date and live launch-control gates.
- HMAC-SHA256 authenticated advertiser conversion postbacks using `WORKHUB_ADVERTISER_POSTBACK_SECRET`.
- Campaign event matching, click single-use, event idempotency and conversion-cap checks.
- Pending conversion queue and manual confirm/reject/reverse review with audit records.

### Explicit boundaries
- Configure a random secret of at least 32 characters in the deployment environment before accepting advertiser postbacks.
- The signed payload is exactly the JSON serialization of `{eventId, clickReference, conversionEvent}` in that property order; the signature is sent in `x-workhub-signature` as hex or `sha256=<hex>`.
- This stage does not activate advertiser campaigns by itself. The public tracking redirect is enabled only when Stage 4 launch control is `live`; campaigns, publisher applications and placements must all be approved, payment must remain provider-confirmed funded, and the campaign must be within its dates and country targeting.
- Conversion events remain pending until a human review. Confirmation does not create a publisher payable, member reward, wallet entry, cash receipt or payout.
- No advertiser portal login, publisher login, member offerwall distribution, settlement, automatic fraud scoring or payment workflow is introduced.
- Do not enable production postbacks until an advertiser has been given its integration secret through a secure channel and the callback has been tested against a non-production campaign.
- Existing member wallets, withdrawals, PalPluss settings, third-party offerwall adapters and all current financial settings remain unchanged.

## API outline

- `POST /api/admin/advertiser/placements` — create a placement from approved publisher/campaign IDs; returns the tracking token once.
- `GET /api/admin/advertiser/placements` — admin placement queue.
- `PATCH /api/admin/advertiser/placements/:id` — approve, pause or reject.
- `GET /r/:token` — records a privacy-minimized click and redirects only when the placement is approved and its campaign has a live Stage 4 launch-control record.
- `POST /api/postbacks/advertiser/conversion` — signed conversion postback.
- `GET /api/admin/advertiser/conversions` — admin validation queue.
- `PATCH /api/admin/advertiser/conversions/:id` — manual validation decision.

A future finance stage must implement independently reconciled, transaction-safe reservation/release, publisher payable, member reward and WORKHUB fee ledgers. Stage 4 records manual reservation evidence but does not itself move or reserve funds.


### Financial launch gate
Traffic redirects and conversion postbacks also verify posted campaign-finance reserve journals cover the full campaign budget (net of releases). A live flag or manual reservation attestation by itself cannot enable traffic. This remains fail-closed until a separately reviewed ledger-posting workflow is implemented.
