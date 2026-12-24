# WORKHUB provider approval and cash-reward compatibility

Internal operating document. Last reviewed: 24 December 2026.

## The product we are presenting

WORKHUB is a digital loyalty and opportunities platform for adults. Members independently choose optional partner-hosted experiences. WORKHUB does not pay for clicks outside a provider's wall, assign a named third-party offer as a job, set completion quotas, buy installs/completions, or disguise rewarded traffic as organic. A separate WORKHUB assignment board is not a route for assigning provider offers.

Members see KSh-denominated balances and may request M-Pesa withdrawals when the payout feature is enabled. A provider's permission to issue virtual currency does **not** automatically establish permission for WORKHUB to redeem that currency for cash. We need written permission for the actual cash-redeemable model before enabling each provider.

## Provider decision matrix

| Provider | Publicly documented position reviewed | WORKHUB decision |
|---|---|---|
| BitLabs | Its publisher terms say publishers may incentivize surveys and rewarded activities, including monetary rewards, subject to applicable law. Its terms also reserve integrity checks and withholding for invalid conversions. | **Best policy fit to pursue.** Its publisher terms explicitly permit monetary incentives for surveys and rewarded activities, subject to applicable law. Still require publisher approval for workhub.co.ke/Kenya, provider credentials, confirmation that paid-entry/deposit offers are excluded, and review of the actual M-Pesa cash-reward flow. Do not infer approval from general terms alone. |
| CPAlead | Its current rules allow users to choose offerwall offers and earn cash or points exchangeable for cash when the individual offer allows that reward. It expressly prohibits hiring/recruiting people to complete specific offers as assigned tasks, including through microwork/task sites. | **Potentially compatible with a voluntary offerwall, not assigned offer tasks.** User reported publisher approval for the free performance path on 23 Dec 2026; this does not mean each offer or the WORKHUB placement is approved. Maintain the $25/14-day performance condition and follow each offer's reward rules. |
| RapidoReach | Its publisher requirements identify verified loyalty/rewards platforms with transparent reward-redemption catalogs as accepted traffic. The public material reviewed does not conclusively say that every cash-redeemable KSh wallet is permitted. | **Not compatible by default.** RapidoReach’s current public publisher material says respondents earn in-app rewards that can only be redeemed in the app they are using. Keep both legacy and Offers V2 launches blocked unless RapidoReach grants a written exception explicitly permitting WORKHUB’s KSh cash redemption. |
| Monlix | Public publisher material describes offerwalls, surveys, rewarded activities and reward platforms; its integration documentation describes publisher-defined virtual currency. The reviewed public material does not explicitly settle cash redemption to M-Pesa. | **Candidate pending written cash-redemption permission and publisher approval.** |
| PubScale | Public material describes offerwall monetization, principally for games and engaged users. The public terms/material reviewed do not conclusively authorize a third-party web rewards site with KSh cash redemption. | **Candidate pending written approval for the WORKHUB property, Kenyan web traffic and cash-redemption model.** |
| CPAGrip | Public terms describe affiliate programs and publisher media. The reviewed public terms do not conclusively authorize WORKHUB's exact cash-redeemable offerwall model or Kenyan placement. | **Do not launch until incentive traffic, Kenya, cash redemption and exclusion of paid-entry/purchase offers are all confirmed in writing.** |
| TheoremReach | Publisher terms describe virtual-currency incentives. They also restrict combining its survey offers with other offers/information in an aggregate offerwall unless TheoremReach specifically approves it in writing. | **Hold.** Require written permission for cash redemption and for the combined WORKHUB offer catalog before launch. |
| CPX Research | Current publisher terms prohibit incentives including cash, points and prizes to attract visitors and generate commissions, and separately discuss virtual currency and user tracking disclosures. The reviewed text does not establish permission for WORKHUB's cash-redeemable KSh wallet. | **Do not enable for cash-redeemable rewards without an explicit written exception/addendum.** Past application review or a technical integration is not permission. |
| TimeWall | WORKHUB's placement was previously reported as submitted/pending. The public material reviewed here did not settle the cash-redemption question. | **Pending placement approval and written confirmation of cash-redemption permission.** |
| Moonetix | Public publisher pages explicitly discuss rewards sites and publisher-defined currencies, but the material reviewed does not conclusively authorize cash redemption to M-Pesa. The WORKHUB integration was previously retired. | **Keep retired** unless a new written approval explicitly covers WORKHUB's cash-redemption model. Preserve historical records; do not reactivate the old integration. |

## Official policy references reviewed

- BitLabs / Prodege publisher terms: https://dashboard.bitlabs.ai/termsOfService
- BitLabs end-user privacy notice: https://bitlabs.ai/offerwall-privacy-policy
- CPAlead network rules: https://www.cpalead.com/en/rules
- CPAlead offerwall documentation: https://www.cpalead.com/en/offerwall/documentation
- RapidoReach publisher research/reward model: https://www.rapidoreach.com/research
- RapidoReach privacy notice: https://www.rapidoreach.com/privacypolicy
- TheoremReach publisher terms: https://info.theoremreach.com/terms-of-service/
- TheoremReach participant terms: https://info.theoremreach.com/user-terms-of-use/
- TheoremReach privacy notice: https://info.theoremreach.com/privacy-policy/
- CPX Research publisher terms: https://cpx-research.com/en/terms.php
- CPAGrip publisher terms: https://www.cpagrip.com/terms.php
- CPAGrip offerwall description: https://www.cpagrip.com/tools-offer-walls.php
- Monlix publisher FAQ: https://docs.monlix.com/docs/faq
- Monlix publisher offerwall page: https://monlix.com/publishers

The policy review is a screening assessment, not legal advice and not a substitute for the provider's written approval of WORKHUB's exact website, country, traffic sources and cash-redemption model. Re-check the current terms immediately before each launch.

### CPAlead implementation note

The publisher account was reported by WORKHUB's owner as approved for the free performance path on 23 December 2026, with a $25 earned-revenue target within 14 days. The current repository does not contain a CPAlead-specific offerwall route or CPAlead postback handler. Account approval therefore does not mean the integration is ready. If CPAlead is implemented, use its approved offerwall placement and server-to-server postback, keep offers voluntary and member-selected, and do not attach CPAlead offers to WORKHUB-created task quotas or referral incentives without written permission.

## Other WORKHUB loyalty incentives that must be disclosed

The member workspace currently displays platform-level loyalty rewards, including a daily cash check-in reward (KSh 5, with a KSh 20 weekly streak reward) and a KSh 20 referral reward that is conditional on an eligible referred member's provider completion, settlement and reversal period. These are WORKHUB-side incentives, not rewards paid directly by the offer provider.

Before submitting or activating a provider, disclose these mechanics and ask whether they are permitted alongside that provider's offerwall. In particular, ask whether a referral reward triggered by a referred member's provider-confirmed conversion is allowed. If the provider prohibits either mechanic, disable or isolate the affected incentive for that provider before launch. Do not omit these mechanics from an approval application. Verify that any cash bonus displayed to members is funded and actually credited according to the published terms.

## Launch checklist for every provider

Do not set the provider's launch/approval environment flags until the following are documented:

1. The provider has approved the exact property: https://workhub.co.ke/.
2. The provider accepts Kenya web traffic and the actual acquisition sources WORKHUB uses.
3. The provider explicitly permits a voluntary, member-selected offerwall on a rewards/loyalty platform.
4. The provider explicitly permits rewards to be redeemed for KSh cash and withdrawn through M-Pesa (or clearly approves WORKHUB's disclosed cash-conversion flow).
5. All paid-entry, deposit, purchase, subscription and other prohibited offers can be filtered or disabled.
6. Any provider-specific placement, offer aggregation, branding, privacy, tracking and consent requirements are met.
7. Provider credentials and signed postbacks are configured and tested; reversals are tested.
8. Provider settlement is actually received and reconciled before member rewards become withdrawable.

A provider dashboard toggle, API key, callback test, verbal statement, or general marketing page is not a substitute for written permission where the terms are unclear.

## Provider-specific code safeguards

The current approval branch adds separate server-side gates for:
- Monlix publisher approval and cash-redemption approval.
- PubScale publisher approval and cash-redemption approval.
- BitLabs publisher approval, cash-redemption approval and free-only offer confirmation.
- RapidoReach legacy and Offers V2 publisher/placement approval plus cash-redemption approval.
- TheoremReach publisher approval, cash-redemption approval and written approval to combine its surveys with other offers.
- CPAGrip incentive approval, Kenya approval, cash-redemption approval and no-paid-entry confirmation.

These gates do not grant provider approval. They prevent a credentials-only configuration from making a provider wall launchable. They do not alter wallet balances, payment history, settlement records or withdrawal calculations.

## Standard written-confirmation request

Subject: Publisher policy confirmation — WORKHUB Kenya digital loyalty platform

Hello,

We operate WORKHUB (https://workhub.co.ke/), a web-based digital loyalty and opportunities platform for adults in Kenya.

Members create their own accounts and independently choose whether to open your hosted offerwall. They select offers themselves and follow your campaign requirements. We do not pay for clicks on tracking links outside the offerwall, assign specific third-party offers as jobs, set offer-completion quotas, buy installs or completions, or use bots, proxies or automated traffic.

WORKHUB displays rewards in a KSh wallet. After your validation and our settlement/funding checks, eligible rewards may be withdrawn by members through M-Pesa. We also operate a separate, independently funded assignments area; those assignments are not used to direct users to complete named offers from your network. The WORKHUB member workspace also has separate platform-level loyalty incentives, including a daily check-in cash bonus and a conditional referral reward after a referred member's eligible provider conversion is confirmed and settled. These are funded and administered by WORKHUB, not by your network. Please confirm whether these mechanics are allowed alongside your offerwall; we can disable or isolate them for your placement if required.

Before enabling your service, please confirm in writing:

1. Is workhub.co.ke approved for Kenya-based web traffic and this voluntary, member-selected rewards placement?
2. Does your policy permit our KSh cash-redeemable reward model, including eventual M-Pesa withdrawal, rather than only non-cash virtual currency?
3. Are there offer categories, paid-entry/purchase actions, subscriptions, deposits or placements we must exclude?
4. May your surveys/offers appear in a catalog alongside other providers and separate WORKHUB opportunities, or must your placement be standalone?
5. What traffic sources, user-age rules, consent wording, disclosures and fraud controls do you require?
6. Is there a minimum traffic or activity threshold, and what written approval or placement identifier should we retain?

We will keep your integration disabled until these points are resolved.

Kind regards,
WORKHUB Publisher Team
support@workhub.co.ke
