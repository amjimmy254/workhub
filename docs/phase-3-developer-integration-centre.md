# WORKHUB Developer Integration Centre — Phase 3

## Status and scope

Phase 3 is being delivered incrementally. The production API-key dashboard, webhook replay tool and self-service credential manager do not exist. An isolated synthetic advertiser callback tester is now implemented for approved advertiser accounts; its current scope and limitations are recorded below.

The current performance-network foundation includes approved placements, opaque tracking tokens, a signed advertiser conversion postback, conversion review and separate launch/funding gates. See [Stage 3 attribution](stage-3-attribution.md), [Stage 4 launch controls](stage-4-launch-controls.md), and [Stage 8 member attribution security](stage-8-member-attribution-security.md).

## Existing verified integration contract

### Publisher tracking

- Admin-created placements are associated with approved publisher and campaign records.
- The tracking token is returned once at creation; only its SHA-256 hash is stored.
- `GET /r/:token` records privacy-minimized click metadata and redirects only when placement, campaign, date, country, launch and posted-reserve checks pass.
- Raw IP addresses are not stored in the click record; source IP and user-agent are hashed.

### Advertiser conversion postback

Endpoint: `POST /api/postbacks/advertiser/conversion`

The existing HMAC-SHA256 contract signs the exact JSON serialization of the following object, with property order preserved:

```json
{"eventId":"unique-advertiser-event-id","clickReference":"opaque-click-reference","conversionEvent":"configured-event-name"}
```

Send the signature in `x-workhub-signature` as hexadecimal or `sha256=<hex>`. The server must continue to enforce signature validation, configured conversion-event matching, single-use click references, advertiser event idempotency and campaign conversion caps.

Do not put member IDs, email addresses, phone numbers, usernames, referral codes, JWTs, session cookies or other personal identifiers in tracking URLs or advertiser postbacks.

## Required developer-centre capabilities

### 1. Documentation

Provide separate guides for:
- Publisher placement setup and tracking-link use.
- Advertiser conversion postback setup and signature generation.
- Event naming, conversion states, duplicate handling and reversals.
- Country targeting, traffic policy, incentivized-traffic permission and prohibited traffic.
- Privacy, retention, consent, support and incident reporting.

Every guide must clearly label prerequisites and distinguish test examples from production credentials and traffic.

### 2. Credential lifecycle

The production credential manager is implemented for approved advertiser accounts. Issuance remains disabled until the encryption key is configured on the production service.

- Configure `WORKHUB_CREDENTIAL_ENCRYPTION_KEY` as a randomly generated, base64-encoded 32-byte key in the production secret store. Keep it outside source control and never share it with advertisers.
- Secrets are generated with a cryptographically secure random generator and encrypted at rest using AES-256-GCM. A SHA-256 verifier is also stored. The plaintext secret is returned only in the issuance response; list/read endpoints never return it.
- Each credential is scoped to one campaign and the fixed `conversion:write` capability.
- Issuance requires an approved advertiser application, approved campaign, funded payment, live launch control, current campaign dates, an approved publisher placement, required traffic-permission approval, and posted reserve journals covering the full campaign budget.
- Credentials expire after 365 days. Issuing a replacement revokes the previous active credential for that campaign. Advertisers can revoke credentials immediately from the developer centre.
- The callback uses `x-workhub-key-id` plus the existing `x-workhub-signature` HMAC-SHA256 header. The signing secret is never sent in the request.
- Revoked, expired, unknown or out-of-scope credentials are rejected. Signature checks use constant-time comparison, and callbacks are restricted to the credential's campaign.
- Legacy shared-secret callbacks remain supported during migration. New integrations should use scoped credentials only.

### 3. Non-production callback tester

Build a sandbox isolated from production campaigns, click records, business funds, member wallets and payouts. It should:
- Use synthetic test records and clearly marked test credentials.
- Validate payload shape, signature, event name, timestamp/replay policy and idempotency.
- Return safe diagnostic errors without echoing secrets.
- Show a request/response trace with sensitive values redacted.
- Provide duplicate, invalid-signature, unknown-click and reversal test cases.
- Never create production conversions, reserves, rewards, payables or wallet entries.

### 4. Delivery visibility

Add partner-scoped event logs showing only events the authenticated partner is entitled to see. Redact signatures, credentials, personal data and raw IPs. Include event reference, timestamp, delivery result, retry state and a safe error code. Define retention and deletion rules before storing request bodies.

### 5. Operational controls

- Separate production and sandbox environments and credentials.
- Use HTTPS only.
- Authenticate every partner-facing read/write endpoint and verify object ownership on the server.
- Apply CSRF protection to browser-session writes and rate limits to public endpoints.
- Make callback processing idempotent and safe under concurrent delivery.
- Add monitoring for signature failures, duplicate events, callback error rates and unusual request volume.
- Keep launch, funding, conversion validation and financial posting as independent controls.

## Acceptance tests before release

1. A publisher cannot read another publisher's property, placement or logs.
2. An advertiser cannot read another advertiser's campaigns, invoices, credentials or events.
3. A revoked or expired credential is rejected immediately.
4. A secret is never returned by list/read endpoints after its one-time display.
5. Invalid signatures, malformed payloads, unknown clicks, expired clicks and duplicate event IDs are rejected safely.
6. Concurrent duplicate callbacks create at most one conversion.
7. Sandbox activity cannot touch production tables or financial records.
8. Logs and error responses contain no secrets, authentication tokens, raw IPs or unnecessary personal data.
9. No callback test can launch a campaign, reserve funds, create a payable, credit a member wallet or trigger a payout.
10. Existing placement, campaign, provider-approval and posted-reserve gates remain fail-closed.

## Delivery order

1. Publish accurate publisher and advertiser integration documentation from the live route contracts.
2. Implement a separate sandbox data boundary and synthetic callback tester.
3. Add partner-scoped, redacted delivery logs and operational metrics.
4. Implement scoped credential issuance, rotation and revocation with security review.
5. Run cross-account authorization, replay, concurrency and isolation tests before enabling partner access.

## Explicit non-goals

This phase does not activate any provider, launch any campaign, approve incentivized traffic, enable member-level attribution, create member rewards, alter wallet balances, reserve or release funds, or authorize settlement and payouts. Existing production credentials and integration settings must remain unchanged.
