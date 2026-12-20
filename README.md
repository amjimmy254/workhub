# WORKHUB Kenya

WORKHUB is a Kenya-only digital task marketplace with free registration and free task participation, hourly draft-task generation, admin review and approved task earnings.

## Important financial separation

- Registration and task participation are free. Members must never be charged to unlock, join or complete an assignment.
- Worker rewards must be backed by documented, collected external business revenue. Admins record that revenue in the business-funds ledger and reserve the full task reward budget before publishing a task.
- Approved submissions credit the worker's earnings balance from the reserved business-revenue budget.
- Withdrawals are only from approved task earnings.
- The platform must not advertise guaranteed earnings or make recruitment a condition of payment.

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


## TimeWall postback integration

WORKHUB accepts TimeWall signed GET postbacks at:
`https://workhub-0bbx.onrender.com/api/postbacks/timewall/`

Set the TimeWall placement URL with plain query parameter names and the required macros:
`https://workhub-0bbx.onrender.com/api/postbacks/timewall/?signature={signature}&userID={userID}&transactionID={transactionID}&revenue={revenue}&currencyAmount={currencyAmount}&currency={currency}&type={type}&withdrawid={withdrawid}&reason={reason}&offername={offername}&offerdetail={offerdetail}&ip={ip}`

Set the server-side Render environment variable `TIMEWALL_SECRET_KEY` to the placement Secret Key. Never put this key in browser code or GitHub. The callback validates TimeWall's HMAC-SHA256 signature using the endpoint URL plus all decoded query parameters except `signature`, sorted by parameter name, and uses a constant-time comparison. Requests are restricted to TimeWall's published source IPs: `18.156.132.55`, `51.81.120.73`, and `142.111.248.18`.

Conversion callbacks enter Admin > External provider approvals. Hold and hold-cancelled callbacks are retained as non-payable states; chargebacks/reversals are marked reversed (or flagged if already paid). Transaction IDs are deduplicated. TimeWall notifications do not automatically credit a member: the admin must approve a verified conversion against an actual owner-funded KES balance, following the existing provider approval workflow.


## Mirats DIY integration foundation (disabled)

WORKHUB has a disabled Mirats DIY configuration/status module. It does not launch surveys, claim survey completions, or credit member wallets. Mirats' supplied status redirect URLs point to Mirats (app.miratsquanto.com); they are not WORKHUB webhooks and do not independently prove that WORKHUB has received provider revenue.

Configure these server-side environment variables only after Mirats confirms the complete survey-launch and respondent-reference flow:

- WORKHUB_MIRATS_APPROVED=true only after the WORKHUB publisher/project is approved for the intended Kenya traffic.
- WORKHUB_MIRATS_ENABLED=true only after end-to-end tests and settlement terms are confirmed.
- MIRATS_REDIRECT_BASE_URL — the HTTPS project endpoint base supplied by Mirats, on app.miratsquanto.com. Do not include a secret in this variable's public documentation.
- MIRATS_REDIRECT_SECRET — the replacement Mirats redirect secret, stored as a private environment variable. The previously shared key must be rotated and must not be reused.
- MIRATS_SURVEY_LAUNCH_URL — the HTTPS survey/project launch URL and placeholder format supplied by Mirats. Do not guess its parameters.

The redirect status mapping supplied by Mirats is: 10 complete, 20 terminate, 30 quality terminate, 40 quota full. These are survey outcome redirects to Mirats, not signed server-to-server revenue callbacks to WORKHUB. A completion redirect alone must never create a payable provider lead or member reward.

Admin-only configuration status is available at GET /api/admin/mirats-status; authenticated member status is available at GET /api/my/mirats-status. The member endpoint intentionally reports the provider as unavailable. canLaunch remains false until the actual launch and independently verifiable revenue/postback flow is implemented and tested.

Before enabling live activity, obtain from Mirats: (1) the exact survey launch URL and required respondent-ID macro, (2) how WORKHUB creates and maps the respondent reference, (3) a signed server-to-server completion/reversal callback or a documented settlement reconciliation method, (4) Kenya inventory eligibility, (5) publisher payout currency, threshold, schedule and supported payout method. Do not credit member earnings from browser redirects or user-controlled status parameters.
