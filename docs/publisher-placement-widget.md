# WORKHUB publisher placement widget (v1)

## What it does

The first-party widget displays a simple, text-based sponsored opportunity card on a publisher's verified website. It shows the approved campaign name, the defined action summary and a link through WORKHUB's existing click-tracking redirect.

The widget is intentionally small and does not load third-party scripts, use cookies, fingerprint visitors, or collect impression events. It uses text-only DOM insertion for campaign-provided text.

## Issuing the embed code

An administrator creates a publisher campaign placement through the existing placement workflow. The API response now includes a one-time `embedCode` field alongside the one-time tracking token. The admin workspace displays the embed code in its placement creation confirmation.

The code is valid only after the placement has been approved and only when embedded on an HTTPS origin matching an approved, verified publisher property associated with the placement's publisher application. The campaign must also remain approved, funded, live, within its dates, under its conversion cap and eligible for publisher traffic.

The token is shown once. Store and share it through an approved secure channel. Do not publish it in public documentation, source repositories or screenshots. If it is lost, an administrator must create a replacement placement through the controlled process; the original token cannot be recovered from its stored hash.

## Publisher installation

Paste the one-line script embed into the page location where the sponsored card should appear:

```html
<script async src="https://workhub.co.ke/placement-widget.js" data-placement-token="YOUR_ONE_TIME_TOKEN"></script>
```

Replace the example token with the exact code issued by WORKHUB. Do not edit the script URL or token. Use only on the verified HTTPS publisher domain. The widget renders a card immediately before the script element.

## Eligibility and privacy

- The browser request must include an HTTPS `Origin` matching a verified publisher property.
- The placement, publisher application, campaign, funding and live launch controls are checked server-side.
- The placement destination must also be on the verified publisher domain or a subdomain.
- Country targeting and campaign conversion cap are checked before content is returned.
- The click goes through the existing `/r/:token` route; clicks are recorded using existing tracking behavior.
- Campaign text is inserted with `textContent`, never as HTML.
- The widget does not set cookies or send credentials.
- No member identity or raw IP address is added to widget responses.

## Measurement boundary

The widget does **not** record impressions or claim that a human viewed the card. It does not observe viewport visibility, and its response or successful render must not be counted as an impression. Publisher reports must continue to show impressions as not tracked until a separate, tested, privacy-reviewed impression beacon is implemented.

## Current limitations

- v1 is a simple text card, not an image/video creative manager.
- Creative assets, brand approval, accessibility variants, responsive format options and advertiser creative review remain future work.
- A placement's embed code is issued to the administrator once at creation; secure publisher delivery/rotation and self-service code retrieval are not yet implemented.
- The publisher's property and the placement's destination domain must be verified and approved before the widget returns campaign data.
