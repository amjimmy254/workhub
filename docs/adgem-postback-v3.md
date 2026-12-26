# AdGem server-to-server postback (v3)

WORKHUB receives AdGem's signed v3 server-to-server conversion notifications at:

`https://workhub.co.ke/api/webhooks/adgem`

## AdGem dashboard setup

1. In Properties & Apps, open the WORKHUB property and select Server Postback.
2. Choose **POST / v3** (the recommended production integration).
3. Set the Postback URL to the endpoint above.
4. Generate/copy the Postback Key once and store it as the Render environment variable `ADGEM_POSTBACK_KEY`.
5. Set the exact AdGem App ID as the Render environment variable `ADGEM_APP_ID`.
6. Keep the key server-side. Never place it in browser code, a public repository, or a chat message.
7. Test with AdGem's dashboard test facility before enabling live traffic.

## Payload and verification

AdGem v3 sends JSON with top-level `request_id` and Unix `timestamp`, and conversion fields under `data`. WORKHUB verifies the `Signature` header as lowercase/uppercase hex HMAC-SHA256 over the exact raw request body using `ADGEM_POSTBACK_KEY`. The timestamp must be within five minutes and `data.app_id` must match `ADGEM_APP_ID`.

Required conversion fields include `conversion_id`, `player_id` (the WORKHUB member UUID), `campaign_id`, `amount`, `payout`, and `conversion_type` (`reward` or `install`). AdGem's documented `amount` is its virtual-currency amount; `payout` is provider revenue. WORKHUB stores both distinctly.

## Financial safety

A valid callback is recorded in `provider_leads` as `provider_confirmed`, keyed uniquely by provider and `conversion_id`. AdGem retries use a new `request_id`, so deduplication is by `conversion_id`, not `request_id`. Duplicate callbacks receive HTTP 200 without creating a second lead.

The endpoint does **not** directly credit a member wallet. Provider revenue and virtual-currency amounts are recorded for reconciliation through WORKHUB's approved provider settlement and reward workflow. Do not enable cash redemption or automatic credit until AdGem has explicitly approved WORKHUB's incentive model and the provider funding/settlement configuration is verified.

## Render environment

- `ADGEM_APP_ID` — required; exact App ID for the WORKHUB property.
- `ADGEM_POSTBACK_KEY` — required; secret generated in AdGem. Store only in Render environment variables.

AdGem recommends signed v3 postbacks and IP whitelisting. Ask AdGem Developer Support for its current production static IP and apply an allowlist at the edge/server only after verifying the current published IP. Do not guess an IP range.
