# WORKHUB Kenya

WORKHUB is a Kenya-only digital task marketplace with free registration, hourly draft-task generation, admin review, a ten-task daily participation limit, and M-Pesa service-credit deposits / earnings withdrawals.

## Important financial separation

- Task participation fees purchase the specific task resources or services disclosed on the task.
- Participation fees are recorded in the service-credit ledger and are not used to finance worker rewards.
- Worker rewards must be backed by documented, collected external business revenue. Admins record that revenue in the business-funds ledger and reserve the full task reward budget before publishing a task.
- Approved submissions credit the worker's earnings balance from the reserved business-revenue budget.
- Withdrawals are only from approved earnings, never from service-credit deposits.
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

Deposit and payout switches default to disabled. Before enabling real money, obtain WORKHUB-specific merchant credentials / authorization and confirm the B2C tariff and permitted use with PalPluss. Do not reuse VaultBreak secrets or route VaultBreak transactions into WORKHUB. The implementation follows the VaultBreak STK / B2C / signed-webhook / provider-transaction-verification pattern, but WORKHUB has its own references, database tables and balances.

## Hourly task generation

Deploy `cloudflare/worker.js` as a Cloudflare Worker using `cloudflare/wrangler.toml`. Configure:

- `WORKHUB_INTERNAL_URL`: WORKHUB public HTTPS origin.
- `WORKHUB_CRON_SECRET`: same high-entropy secret as the app's `WORKHUB_CRON_SECRET`.

The Worker calls the internal generation endpoint once per hour. The generator creates draft tasks only. Admin approval and a full external business-revenue reward reserve are required before publication.

## Owner-funded rewards and provider settlement flow

- WORKHUB credits a member's internal approved-earnings balance as soon as an admin approves valid work. The member's balance accumulates inside WORKHUB.
- The withdrawal control is gated by a configurable minimum total approved-earnings balance. The threshold is intentionally unset until the owner configures it after the payment setup is connected. This is an account-balance threshold, not a minimum amount per individual withdrawal.
- The owner records actual prefunded KES in Admin > Owner payout funding. WORKHUB reserves the full reward budget before publishing each task. Member service-credit deposits are never used for worker rewards.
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

The adapter displays only offers whose country list includes Kenya (KE) or ALL and filters obvious gambling, wagering, deposit, purchase, paid-subscription and investment offers. A member launch uses their authenticated WORKHUB account ID plus a one-time click reference. Provider callbacks are deduplicated by provider transaction ID. Valid provider callbacks enter Admin > External provider approvals; they do not automatically credit a member. Admin selects an actual owner-funded KES balance and sets the worker reward. Approval debits that owner fund and credits the member's WORKHUB earnings immediately. Provider settlement is reconciled later.

This is a first integration, not a claim that a Monlix account is already connected. No provider credentials are stored in GitHub. The offer feed and postback remain unavailable until the provider has approved the WORKHUB placement and the environment variables are configured. Confirm the exact postback macros and sub-ID passthrough with Monlix during setup before switching it on.

## Initial admin workflow

1. Record actual collected business revenue in Admin > Business revenue funding, with a unique external reference and evidence note.
2. Create task templates with a clear business purpose, deliverable and exact resource/service provided for the participation fee.
3. The hourly scheduler creates draft tasks from active templates.
4. Select an external revenue fund and approve a draft. The full reward budget is reserved before the task is visible to members.
5. Review submissions. Approving a valid submission credits its reward from the reserved external revenue.

## Current implementation boundaries

This is an initial application foundation. It does not include automated KYC, automated originality scoring, full dispute workflows, tax reporting, provider reconciliation dashboards or regulatory sign-off. These are required before a broad public launch. Do not enable real-money deposits or payouts until provider approval, credentials, callback verification and operational tests are complete.

## CPX Research survey integration (user-specific inventory)

WORKHUB includes a server-side CPX Research survey-list adapter. It calls CPX's documented user-based API for the authenticated member only, uses that member's stable WORKHUB UUID as `ext_user_id`, sends the request IP and user agent, and computes the documented MD5 secure hash on the server. Survey links are returned only to the member whose identity was used for the request; inventory is not shared or cached across members.

Configure these server-side variables only:
- `CPX_APP_ID`
- `CPX_SECURE_HASH`
- `WORKHUB_CPX_ENABLED=true` only after CPX approves the WORKHUB publisher account and credentials are configured.

The survey list is fetched on demand with no cross-member cache. CPX's documentation says inventory is user-specific and should not be cached longer than 120 seconds. Displayed provider reward estimates are not WORKHUB earnings and are not guaranteed; CPX's publisher account currency setting controls the local payout display.

**Completion callbacks are deliberately not enabled yet.** CPX's public API documentation describes survey inventory and secure-hash generation, but does not specify enough postback signature-validation details to safely implement an automatic credit callback. Do not configure a guessed callback signature or credit members from browser redirects. Before adding CPX completions to Admin > External provider approvals, obtain the exact callback URL macros, signature/hash formula, completion and reversal statuses, and test-callback procedure from CPX support/dashboard. Until then, CPX surveys are visible and launchable, but do not automatically generate WORKHUB KES rewards.

CPX publisher terms state that commissions are based on net proceeds actually collected, may be devalidated, have a USD 25 carry-forward threshold (subject to the terms' year-end clause), and use NET90 payment terms after invoice creation. Plan owner-funded member rewards independently of that later settlement and maintain enough prefunded KES for every reward already approved.

## BitLabs offerwall integration

WORKHUB includes a member-authenticated BitLabs web offerwall launch. The server builds the BitLabs URL using the member's stable WORKHUB UUID and the configured app token. The member can access surveys, offers and gaming inventory through the provider-hosted wall; inventory is not copied between members.

Server-side environment variables:
- `BITLABS_APP_TOKEN`
- `BITLABS_APP_SECRET`
- `WORKHUB_BITLABS_ENABLED=true` only after BitLabs approves the WORKHUB placement and both WORKHUB-specific credentials are configured.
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
