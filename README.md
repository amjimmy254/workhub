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
