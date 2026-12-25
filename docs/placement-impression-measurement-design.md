# Publisher placement impression measurement design

## Status

Design and implementation-readiness note. This document does not enable impression collection, create impression records, change publisher reporting, or authorize campaign delivery.

## Current implementation findings

WORKHUB currently records a click when a visitor requests a publisher tracking URL at `GET /r/:token`. The route validates an approved placement and campaign eligibility, applies a request rate limit, writes a `campaign_clicks` record, and redirects to the publisher's configured landing URL.

That request is a click-through event. It is not evidence that an ad or campaign creative was displayed on a publisher page. The current publisher placement record stores a landing URL and tracking-token hash; it does not define a creative payload, renderable ad unit, page integration, or browser-visible impression callback.

The member campaign flow similarly creates a click after a member consumes a short-lived click token. Neither flow supplies a trustworthy impression event.

**Conclusion:** Do not derive impressions from tracking-link requests, page loads, click totals, campaign listings, or conversion records. Do not publish impression totals or click-through rates until WORKHUB has an actual placement-rendering surface and a validated impression event lifecycle.

## Required delivery surface

Before collecting impressions, WORKHUB needs an explicit delivery mechanism for approved publisher placements, such as a hosted placement unit or a documented publisher-side integration. It must:

1. Resolve only an approved placement belonging to an approved publisher application and an approved, funded, live campaign.
2. Return the campaign creative and destination in a controlled, documented format. A plain redirect URL is not a creative-rendering surface.
3. Keep advertiser and publisher identifiers opaque in public browser markup.
4. Respect campaign country, date, traffic-policy, placement-scope, consent and provider restrictions.
5. Provide a short-lived, signed render token scoped to one placement and one delivery response. Tokens must not contain member IDs or secrets.
6. Avoid counting a server response as an impression. The browser must confirm that the actual creative entered the visible viewport.

No such surface should be assumed to exist until it is implemented and tested end to end.

## Proposed impression definition

For a display placement, count one *qualified render impression* only when all of the following are true:

- The approved creative has successfully rendered in the publisher page.
- At least 50% of the creative's visible area remains in the viewport for at least one continuous second.
- The browser sends a valid beacon using the short-lived render token issued for that creative response.
- The token, placement and campaign are still eligible when the beacon is accepted.
- The event passes basic automated-traffic and rate-abuse checks.

This is a proposed WORKHUB measurement definition, not a claim of third-party accreditation or universal industry compliance. Video and other formats need separate definitions before they are measured.

A creative response, a page view, an attempted render, a click, and a qualified render impression must remain distinct event types.

## Deduplication and data minimization

- Generate a cryptographically random render token for each eligible delivery response; store only its hash server-side.
- Enforce a unique accepted impression per render token in the database, so beacon retries are idempotent.
- Expire unused render tokens quickly (proposed: 30 minutes) and reject expired, replayed, mismatched or revoked tokens.
- Do not use raw IP addresses, full user-agent strings, email addresses, member IDs or persistent cross-site identifiers as impression keys.
- If abuse controls require network signals, use short-lived keyed HMACs with a documented rotation and retention policy; do not store raw network data.
- Do not attempt to fingerprint devices or join impression events to member identities.
- Keep aggregate placement/campaign counts separate from click and conversion records.

A render token provides retry deduplication, not proof that a unique human saw the creative. Any additional uniqueness metric must be separately defined and labelled.

## Event storage and retention

A future impression event store should include only the minimum operational fields:

- event ID and unique render-token hash;
- placement ID and campaign ID;
- event timestamp;
- a coarse country code only where required and lawfully available;
- a bounded, enumerated event/validation outcome;
- optional coarse abuse classification without raw request payloads.

Use foreign keys and indexes for placement/time and campaign/time reporting. Enforce uniqueness at the database level. Retention must be approved before launch; proposed raw event retention is 90 days, with longer-term reporting based on aggregates only. This proposal requires privacy and legal review before implementation.

## Reporting rules

- Report impressions only from accepted qualified render events.
- Report clicks from existing `campaign_clicks` records, with their existing definition.
- Calculate click-through rate as clicks divided by impressions only when both metrics use the same placement, campaign, reporting window and compatible eligibility scope.
- Return CTR as unavailable—not zero—when impressions are missing or the denominator is zero.
- Do not compare click totals from a redirect-only placement against impressions from another delivery surface.
- Keep pending, confirmed, rejected and reversed conversions separate.
- Confirmed conversion value remains a reporting metric, not a payable, member reward, invoice or settlement instruction.
- Never use impressions or clicks alone to create a reward, payable, reserve release or settlement.

## Abuse and operational safeguards

Before production activation, implement and test:

- per-IP/network and per-placement rate limits without retaining raw IP addresses;
- bot and crawler classification with transparent exclusions;
- replay protection and database uniqueness;
- origin and publisher-domain allowlists where technically appropriate, without treating Origin or Referer as proof of a human view;
- campaign pause, closure, funding and eligibility checks at beacon acceptance;
- safe handling of ad blockers, script-disabled browsers and failed render callbacks;
- monitoring for sudden traffic spikes, repeated token use and anomalous impression-to-click ratios;
- audit records for admin configuration changes, without logging secrets or personal data.

Do not silently discard all suspicious traffic. Keep bounded reason codes and aggregate rejected-event counts for diagnostics, with no PII.

## Acceptance criteria for implementation

1. A real approved placement creative can be rendered on an approved publisher property in a test environment.
2. A server response alone creates zero impressions.
3. A visible creative that meets the stated threshold creates one impression.
4. Repeated beacons for one render token create exactly one accepted impression.
5. Invalid, expired, replayed, mismatched and revoked tokens are rejected.
6. Unapproved placements, publishers, campaigns and properties cannot generate accepted impressions.
7. Country, campaign date, traffic permission, funding and live launch controls are rechecked.
8. No raw IP, full user-agent, member ID, email or secret is stored in impression events.
9. Impressions and CTR remain absent/unavailable when delivery instrumentation is unavailable.
10. Tests prove impression ingestion cannot mutate wallets, rewards, payables, reserves, journals or settlements.

## Recommended implementation sequence

1. Approve the creative delivery format and publisher integration contract.
2. Build the hosted/renderable placement unit and signed render-token lifecycle.
3. Add the append-only, deduplicated impression event store and privacy-safe beacon endpoint.
4. Add isolated tests for visibility qualification, replay, eligibility and abuse controls.
5. Add placement-level impression and CTR reporting only after end-to-end validation.
6. Enable production collection only after privacy, provider-policy and publisher-contract review.

Until those steps are complete, publisher reports must continue to say **Impressions: Not tracked**.
