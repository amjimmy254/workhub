# WORKHUB Kenya

WORKHUB is a Kenyan digital opportunities and practical-learning platform. It helps people build useful digital skills, learn to navigate online work safely, and discover legitimate opportunities. Learning resources and practical guidance lead the experience; optional partner offers and separately reviewed WORKHUB-created assignments are supporting features, not guaranteed sources of income.

## Product principles

- Put practical learning, digital literacy, online safety and genuine opportunity discovery ahead of reward-led messaging.
- Make learning resources useful without requiring a paid membership, deposit or offer completion.
- Explain eligibility, requirements, provider terms and reward conditions before a member chooses to participate.
- Never promise guaranteed earnings or imply that every listed opportunity is available to every person.
- Keep publisher and advertiser onboarding international; member registration and member-only activities are Kenya-focused.

## Important financial separation

- Registration and task participation are free. Members must never be charged to unlock, join or complete an assignment.
- Worker rewards must be backed by documented, collected external business revenue. Admins record that revenue in the business-funds ledger and reserve the full task reward budget before publishing a task.
- Approved submissions credit the worker's earnings balance from the reserved business-revenue budget.
- Withdrawals are only from approved task earnings.
- The platform must not advertise guaranteed earnings or make recruitment a condition of payment.

## Partner-offer separation and compliance

- Partner offers and surveys are optional, provider-hosted experiences. Members choose whether to open them; WORKHUB must not assign a named third-party offer, set completion quotas, or recruit people to complete offers.
- WORKHUB-created assignments are a separate product flow with their own business purpose, deliverable, acceptance criteria and fully reserved external reward budget.
- A provider integration must remain disabled until the provider has approved the actual publisher traffic, geography and reward model where required. Do not relabel assigned offer completions as voluntary activity.
- Members must use accurate information and their own account/device. VPN or proxy circumvention, automation, duplicate accounts, false survey answers and tracking manipulation are prohibited.
- Provider callbacks are not the same as cash settlement. A provider-confirmed event is reconciled against actual settlement and available funding before any member reward becomes withdrawable.
- Authentication endpoints use separate per-IP rate limits in addition to the general API limit. These limits use the process-local memory store; if WORKHUB scales to multiple app instances, replace it with a shared store such as Render Key Value or another supported shared limiter store before scaling.

## Local setup

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Set `DATABASE_URL` to the dedicated WORKHUB Neon PostgreSQL connection string, plus `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), and `ADMIN_PHONE`.
4. Run `npm start`.
5. Open `http://localhost:3000`; the admin console is at `/owner/`.

## PalPluss configuration

Configure these server-side environment variables only:

- `PALPLUSS_API_KEY`
- `PALPLUSS_WEBHOOK_SECRET` (the signed-webhook secret supplied by PalPluss)
- `PALPLUSS_API_BASE_URL` (defaults to `https://api.palpluss.com/v1`)
- `WORKHUB_PUBLIC_URL` (public HTTPS origin; webhook path is `/api/palpluss/webhook`)

Member deposits and top-ups are not part of WORKHUB; no deposit flow is available. M-Pesa withdrawals remain disabled until WORKHUB-specific payout credentials, authorization, B2C fees and callback verification have been confirmed. Do not reuse VaultBreak secrets or route VaultBreak transactions into WORKHUB.

## Hourly task generation

Deploy `cloudflare/worker.js` as a Cloudflare Worker using `cloudflare/wrangler.toml`. Configure:

- `WORKHUB_INTERNAL_URL`: WORKHUB public HTTPS origin.
- `WORKHUB_CRON_SECRET`: same high-entropy secret as the app's `WORKHUB_CRON_SECRET`.

The Worker calls the internal generation endpoint once per hour. The generator creates draft tasks only. Admin approval and a full external business-revenue reward reserve are required before publication.

## Initial admin workflow

1. Record actual collected business revenue in Admin > Business revenue funding, with a unique external reference and evidence note.
2. Create task templates with a clear business purpose, deliverable, instructions and measurable acceptance criteria. Task participation must remain free.
3. The hourly scheduler creates draft tasks from active templates.
4. Select an external revenue fund and approve a draft. The full reward budget is reserved before the task is visible to members.
5. Review submissions. Approving a valid submission credits its reward from the reserved external revenue.

## Current implementation boundaries

This is an initial application foundation. It does not include automated KYC, automated originality scoring, full dispute workflows, tax reporting, provider reconciliation dashboards or regulatory sign-off. These are required before a broad public launch. Do not enable M-Pesa withdrawals until provider approval, credentials, callback verification and operational tests are complete.

## Owner-funded rewards and provider settlement flow

- WORKHUB credits a member's internal approved-earnings balance as soon as an admin approves valid work. The member's balance accumulates inside WORKHUB.
- The withdrawal control is gated by a configurable minimum total approved-earnings balance. The threshold is intentionally unset until the owner configures it after the payment setup is connected. This is an account-balance threshold, not a minimum amount per individual withdrawal.
- The owner records actual prefunded KES in Admin > Owner payout funding. WORKHUB reserves the full reward budget before publishing each task. Member balances are never used to finance worker rewards.
- Provider payouts received later in crypto are recorded in Admin > Withdrawal threshold & provider settlements. After the crypto is converted and KES is actually received, the conversion is recorded and the resulting KES is added to the owner payout fund.
- Provider settlement recording and crypto conversion are currently manual reconciliation steps. Automated provider task feeds, provider-side verification, wallet monitoring and exchange integrations must be connected and tested before describing this flow as fully automated.
- M-Pesa withdrawals remain disabled until WORKHUB-specific provider authorization, confirmed fees, credentials and callback verification are in place.

## External provider offerwall integration (Monlix first)

WORKHUB includes a first provider adapter for Monlix's Static JSON API and server-to-server postbacks. Monlix must approve the WORKHUB website and issue WORKHUB-specific credentials before the feed can be enabled.

Configure these server-side variables only:
- `MONLIX_APP_ID`
- `MONLIX_API_KEY`
- `MONLIX_SECRET_KEY` (used for the documented static API token and postback validation)
- `WORKHUB_MONLIX_ENABLED=true` only after provider approval and a successful test

Set the Monlix postback URL to:
`https://YOUR_WORKHUB_DOMAIN/api/providers/monlix/postback?userId={{userId}}&subId={{subId}}&transactionId={{transactionId}}&taskName={{taskName}}&payout={{payout}}&rewardCurrency={{rewardCurrency}}&rewardValue={{rewardValue}}&status={{status}}&secretKey={{secretKey}}`

The adapter displays only offers whose country list includes Kenya (KE) or ALL and filters gambling, wagering, deposit, purchase, fee, pay-to-join, paid-subscription and investment language. PubScale offers are screened across titles, descriptions, categories and goal instructions; Finance/Deposit categories are excluded conservatively. BitLabs is unavailable unless the owner explicitly confirms that its provider-side placement excludes all paid-entry and deposit offers. A member launch uses their authenticated WORKHUB account ID plus a one-time click reference. Provider callbacks are deduplicated by provider transaction ID. Valid provider callbacks enter Admin > External provider approvals; they do not automatically credit a member. Admin selects an actual owner-funded KES balance and sets the worker reward. Approval debits that owner fund and credits the member's WORKHUB earnings immediately. Provider settlement is reconciled later.

This is a first integration, not a claim that a Monlix account is already connected. No provider credentials are stored in GitHub. The offer feed and postback remain unavailable until the provider has approved the WORKHUB placement and the environment variables are configured. Confirm the exact postback macros and sub-ID passthrough with Monlix during setup before switching it on.

## Initial admin workflow

1. Record actual collected business revenue in Admin > Business revenue funding, with a unique external reference and evidence note.
2. Create task templates with a clear business purpose, deliverable, instructions and measurable acceptance criteria. Participation is always free.
3. The hourly scheduler creates draft tasks from active templates.
4. Select an external revenue fund and approve a draft. The full reward budget is reserved before the task is visible to members.
5. Review submissions. Approving a valid submission credits its reward from the reserved external revenue.

## Current implementation boundaries

This is an initial application foundation. It does not include automated KYC, automated originality scoring, full dispute workflows, tax reporting, provider reconciliation dashboards or regulatory sign-off. These are required before a broad public launch. Do not enable M-Pesa withdrawals until provider approval, credentials, callback verification and operational tests are complete.

## BitLabs offerwall integration

WORKHUB includes a member-authenticated BitLabs web offerwall launch. The server builds the BitLabs URL using the member's stable WORKHUB UUID and the configured app token. The member can access surveys, offers and gaming inventory through the provider-hosted wall; inventory is not copied between members.

Server-side environment variables:
- `BITLABS_APP_TOKEN`
- `BITLABS_APP_SECRET`
- `WORKHUB_BITLABS_ENABLED=true` only after BitLabs approves the WORKHUB placement and both WORKHUB-specific credentials are configured.
- `WORKHUB_BITLABS_NO_PAID_OFFERS_CONFIRMED=true` only after the BitLabs dashboard has been configured to exclude every offer requiring a deposit, purchase, fee or payment. The BitLabs wall is blocked unless this explicit confirmation is present.
- `WORKHUB_PUBLIC_URL` must be the exact public HTTPS origin used to reconstruct the callback URL for signature verification.

Configure a BitLabs advanced Offer Callback to:
`https://YOUR_WORKHUB_DOMAIN/api/providers/bitlabs/callback?uid=[%USER:UID%]&tx=[%TX%]&val=[%VALUE:CURRENCY%]&usd=[%VALUE:USD%]&offer_id=[%OFFER:ID%]&task_name=[%OFFER:TASK:NAME%]&offer_state=[%OFFER:TASK:STATE%]&ref=[%REF%]`

Enable stateful offer callbacks in the BitLabs dashboard so the same transaction ID is retained across PENDING, COMPLETED and RECONCILED states. The callback handler validates BitLabs' SHA-1 HMAC over the exact callback URL before trusting any parameters, requires the stable member UUID, ignores PENDING/NONE for reward approval, inserts COMPLETED events idempotently into the provider approval queue, and flags RECONCILED events as reversed. If a previously paid event is reconciled, it is flagged for admin review; WORKHUB does not silently claw back a member's balance.

Only COMPLETED events enter the admin approval queue. Provider app-currency values and USD publisher proceeds are recorded separately; neither is treated as KES member earnings. An admin must approve a specific KES reward against a selected owner-funded KES balance before the member is credited.

BitLabs retries failed callbacks and may send duplicate events, so transaction IDs are deduplicated. Do not enable the integration until the BitLabs callback tester succeeds against the deployed HTTPS URL. Keep the app secret private and never place it in frontend code or GitHub.

## Private social-promotion screenshot storage

Social-promotion proof screenshots are stored in a **private Cloudflare R2 bucket**. The bucket must not have public access enabled. Create an R2 bucket and an S3 API token scoped to that bucket with object read/write permissions (WORKHUB also deletes an object if its database record cannot be saved). Add these environment variables to the **WORKHUB Railway service**:

- `R2_ACCOUNT_ID` — Cloudflare account ID.
- `R2_ACCESS_KEY_ID` — R2 S3 access key ID.
- `R2_SECRET_ACCESS_KEY` — R2 S3 secret access key.
- `R2_BUCKET_NAME` — exact private bucket name.

Do not put these credentials in source control or browser code. The application accepts JPG, PNG and WEBP screenshots up to 8 MB, checks the image signature, and serves stored evidence only through authenticated member/admin routes. Direct browser-to-R2 CORS is not required because the upload is proxied through the authenticated WORKHUB API. Without the four Railway variables, uploads remain unavailable and the API reports that private storage is not configured.

## Social promotion launch state

The member Social Promotion page remains visible while there are no campaigns and displays: “No campaigns yet — WORKHUB is preparing approved product photos. Check back soon.” Do not publish a campaign until its product image is approved and the full reward budget is reserved from verified business revenue.


## CPAGrip offer wall and Global Postback integration

CPAGrip support is implemented as a separate, disabled-by-default provider adapter. Do not enable it until CPAGrip has explicitly approved WORKHUB's incentivized/rewarded traffic model and confirmed Kenya inventory eligibility.

Server-side environment variables:
- `CPAGRIP_SCRIPT_ID=1924649` (the WORKHUB Code Generator script ID supplied in the CPAGrip dashboard).
- `CPAGRIP_POSTBACK_PASSWORD` (optional. Configure it only if you set a password in CPAGrip Global Postback; the value must match exactly. If the CPAGrip password field is left blank, omit this variable.)
- `WORKHUB_CPAGRIP_INCENTIVE_APPROVED=true` only after CPAGrip gives written approval for incentivized/rewarded traffic.
- `WORKHUB_CPAGRIP_KE_APPROVED=true` only after CPAGrip confirms that the publisher account and wall can serve Kenya traffic.
- `WORKHUB_CPAGRIP_NO_PAID_OFFERS_CONFIRMED=true` only after the CPAGrip wall is configured to exclude offers requiring deposits, purchases, fees, paid trials, subscriptions or payment-card details.
- `WORKHUB_CPAGRIP_ENABLED=true` only after the postback has been tested successfully.

Set the CPAGrip Global Postback URL to:
`https://workhub.co.ke/api/providers/cpagrip/postback`

CPAGrip sends form-encoded POST fields `password`, `payout`, `offer_id`, and `tracking_id`. The password field is optional: if no server-side password is configured, WORKHUB accepts a callback without password verification and relies on the unguessable, member-bound tracking ID; if a password is configured, it must match. WORKHUB generates a unique opaque tracking ID for each authenticated member wall session and stores its member mapping server-side. The member launch endpoint is `POST /api/my/cpagrip-wall`; it returns a one-time WORKHUB wall URL. The isolated `/cpagrip/wall/:trackingId` page validates the stored tracking session and places the Code Generator script in the page `<head>` with the unique `tracking_id` parameter.

CPAGrip's Global Postback field list shown during setup does not include a provider transaction ID or a documented reversal event. WORKHUB therefore creates a deterministic event key from the unique wall-session tracking ID, offer ID and payout to make retries idempotent. A member can receive separate records from separate wall sessions, while duplicate notifications for the same event are ignored. If CPAGrip offers a transaction ID or chargeback macro in the account's advanced settings, confirm its exact name before extending the adapter.

A valid callback creates a `provider_confirmed` record only. It never credits a member directly. The existing Admin > External provider approvals flow remains mandatory: WORKHUB must reconcile the provider settlement, record actual converted KES, and approve the reward against the matching verified business fund. The provider remains unavailable unless all approval, Kenya eligibility, free-only inventory and secret configuration gates are satisfied. Do not expose the postback password in frontend code, source control, URLs, or screenshots.

## TimeWall postback integration

WORKHUB accepts TimeWall signed GET postbacks at:
`https://workhub-0bbx.onrender.com/api/postbacks/timewall/`

Set the TimeWall placement URL with plain query parameter names and the required macros:
`https://workhub-0bbx.onrender.com/api/postbacks/timewall/?signature={signature}&userID={userID}&transactionID={transactionID}&revenue={revenue}&currencyAmount={currencyAmount}&currency={currency}&type={type}&withdrawid={withdrawid}&reason={reason}&offername={offername}&offerdetail={offerdetail}&ip={ip}`

Set the server-side Render environment variable `TIMEWALL_SECRET_KEY` to the placement Secret Key. Never put this key in browser code or GitHub. The callback validates TimeWall's HMAC-SHA256 signature using the endpoint URL plus all decoded query parameters except `signature`, sorted by parameter name, and uses a constant-time comparison. Requests are restricted to TimeWall's published source IPs: `18.156.132.55`, `51.81.120.73`, and `142.111.248.18`.

Conversion callbacks enter Admin > External provider approvals. Hold and hold-cancelled callbacks are retained as non-payable states; chargebacks/reversals are marked reversed (or flagged if already paid). Transaction IDs are deduplicated. TimeWall notifications do not automatically credit a member: the admin must approve a verified conversion against an actual owner-funded KES balance, following the existing provider approval workflow.


## Torox publisher integration (feature-gated)

WORKHUB has a server-side Torox Offerwall adapter. It remains unavailable until the Torox placement is created, Torox has approved the actual WORKHUB placement and cash-redemption model, and the following WORKHUB-specific credentials and approval flags are configured in Render:

- `TOROX_PLACEMENT_ID` — the App Placement ID (not the publisher account ID).
- `TOROX_APP_TOKEN` — Torox App Key; server-side only.
- `TOROX_PLACEMENT_KEY` — the placement secret used to validate postback signatures; server-side only.
- `TOROX_CURRENCY_NAME=KES`
- `WORKHUB_TOROX_APPROVED=true` only after Torox approves the actual property, traffic and incentive/reward model.
- `WORKHUB_TOROX_CASH_REDEMPTION_APPROVED=true` only after Torox confirms KES cash redemption is allowed for this placement.
- `WORKHUB_TOROX_ENABLED=true` only after end-to-end tests and the above approvals.

The authenticated member session endpoint is `POST /api/my/torox/session`; it asks Torox to create a one-time hosted-wall URL using the authenticated WORKHUB member ID. The Torox postback endpoint is:

`https://workhub.co.ke/api/providers/torox/postback`

Torox minimal postbacks are verified with the documented MD5 signature `md5(oid + "-" + user_id + "-" + placement_key)`. Valid positive conversions are recorded as `provider_confirmed` leads and enter the existing provider settlement and owner-funded approval workflow; they do not directly credit a wallet. Duplicate callbacks are idempotent. Negative callbacks are recorded as reversals and matched to an original lead only when the match is unambiguous; no automatic wallet debit occurs. Ambiguous or unmatched reversals remain in the audit event table for manual reconciliation.

Torox's currency amount is already the final member reward amount after the platform share. The placement multiplier must equal the chosen gross KES-per-USD rate multiplied by the approved member share. For example, only if a 70% member / 30% platform split and KSh 130 gross planning rate are both confirmed, the multiplier is KSh 91 per USD (130 × 70%), not 130. WORKHUB code currently has a 43% member / 57% owner fallback when no finance setting is stored, so do not assume 70/30: verify the live finance settings and the agreed split before saving the placement. The existing admin settlement workflow uses the provider's USD payout for gross KES settlement allocation and the Torox-reported KES amount as the final member reward; the member share is not applied twice.

Never use the publisher account ID as the placement ID. Never put the App Key or placement secret in frontend code, query links, screenshots, or Git. Do not enable the integration before Torox confirms that WORKHUB's actual member incentives and cash-redemption model are approved.
