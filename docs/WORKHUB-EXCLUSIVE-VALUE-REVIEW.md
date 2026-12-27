# WORKHUB Exclusive Value Strategy — Founder Proposal Review

**Status:** Proposed product direction; not a launch specification  
**Reviewed:** 27 December 2026

## Executive decision

The six proposed ideas are strategically strong, but they are not equally ready. The strongest defensible proposition is not that users are forced to visit WORKHUB; it is that WORKHUB becomes the trusted place where they can discover locally relevant opportunities, build the skills and evidence to pursue them, manage their applications and participate in genuine partner programmes.

Build in this order:

1. Connect the existing Verified Opportunities Centre to the existing private opportunity tracker.
2. Add practical, reviewed skill challenges that produce portfolio evidence.
3. Build a structured opportunity and online-safety reporting workflow with human review.
4. Improve consent-based matching and partner campaigns only as verified supply and operational capacity exist.
5. Develop a member network after privacy, moderation and employer verification foundations are ready.

Do not build all six as simultaneous large features. The sequence protects trust, reduces operational burden and creates measurable value sooner.

## Assessment of the six proposals

### 1. Kenya-specific verified opportunity feed — highest priority

**Decision: Proceed in stages.**

This can become a meaningful differentiator if WORKHUB owns a reliable curation and verification process, not merely a list of links. Cover jobs, internships, scholarships, apprenticeships, training, competitions and genuine partner-funded projects, with separate labels for each type.

Every individual listing should have:
- Named organization and opportunity type.
- Original source and official application/participation route.
- Eligibility, location/remote status and required deliverables.
- Closing date and timezone, where relevant.
- Any application or participation cost, with unknown costs clearly marked.
- Verification state, evidence note and last-checked date.
- A report/correction route and a defined expiry/recheck process.

Keep the distinction between a trusted official source directory and a WORKHUB-reviewed individual listing. Do not imply that a portal's presence means its vacancies are currently open or verified. Do not invent partner activities or claim exclusivity unless a signed/confirmed partner arrangement actually provides it.

**Success measures:** freshness, sampled listing accuracy, expired-listing removal time, member saves and meaningful next steps.

### 2. Personal workspace and submission tracking — high priority, build on what exists

**Decision: Improve existing capability, do not duplicate it.**

The repository already has a private opportunity tracker and application statuses. Its current status model includes saved, preparing, applied, interview, offer, rejected, withdrawn and closed. A separate feature that promises real-time pending/under-review/approved/rejected/paid states should only be used for WORKHUB-managed tasks where those review and payment events actually exist.

Separate two workflows clearly:
- **External applications:** WORKHUB records the member's own progress; it cannot claim to know the employer's review state unless the employer supplies that information through an authorized integration.
- **WORKHUB-managed assignments/campaigns:** WORKHUB may show submitted, under review, approved/rejected and reward/payment states only when backed by existing authorized review and ledger events. Never infer paid status from approval.

Submission uploads require explicit privacy and security review: file type/size limits, malware handling, private object access, retention/deletion, consent and role-limited reviewer access. Do not expose submissions or personal notes to other members or partners by default.

**Success measures:** save-to-action rate, application status updates, completed submissions and member-reported usefulness.

### 3. Live local safety intelligence — valuable, but operationally sensitive

**Decision: Test cautiously with a small, moderated pilot.**

A Kenyan scam and online-safety centre could be valuable if it combines official public advisories, documented scam patterns and carefully reviewed user reports. A user-submitted report is an allegation, not proof. Do not publish accusations naming a person, business, phone number or organization without a documented verification and legal review process.

A safe first version can include:
- Educational red-flag guides and verified public advisories.
- A structured private report form that asks for minimum necessary information.
- Human triage, duplicate detection and a correction/appeal process.
- Aggregated, anonymized pattern summaries only after review.
- Clear dates, sources, confidence and limitations.

Do not promise that a URL checker can detect every scam, guarantee a link is safe, or replace browser/security protections. A future link-check tool would need a safe server-side design that prevents SSRF, blocks private/internal IP ranges and dangerous schemes, limits redirects and response size, avoids executing page scripts, and does not leak submitted URLs or personal data to third parties without informed consent. Treat unknown links as unknown, not safe.

**Success measures:** report triage time, verified advisory accuracy, correction rate and user understanding of red flags.

### 4. Practical skill challenges with platform review — strong differentiator

**Decision: Proceed after a small curriculum and reviewer pilot.**

This is a strong way to turn learning into evidence of ability. Start with a small number of useful, locally relevant challenges, such as spreadsheet budgeting, safe online-job assessment, professional communication, basic data analysis, digital marketing and portfolio projects.

Each challenge should state the learning outcome, instructions, permitted tools, rubric, expected effort, submission format, reviewer process and resubmission rules. Give feedback tied to the rubric. Award badges or completion records only when criteria are met; do not call them accredited certificates or imply employer recognition unless independently established.

Use transparent review turnaround expectations and reviewer quality checks. Avoid turning unpaid user submissions into commercial work for third parties. If an activity creates value for a partner, define the commercial terms and member reward/consent before launch.

**Success measures:** challenge starts/completions, rubric quality, resubmission improvement, portfolio evidence and member-reported skill confidence.

### 5. Verified member network and matching — defer until safeguards exist

**Decision: Defer broad public profiles; prepare a consent-based pilot later.**

A network effect is possible when members can demonstrate real skills and employers can find relevant candidates. It also creates risks of harassment, scraping, discrimination, fake credentials, unwanted contact and exposure of personal information.

Before launch, require:
- Explicit opt-in to a public or employer-visible profile.
- Member-controlled visibility and contact preferences.
- No public exposure of application history, private notes, phone numbers, email addresses or uploaded documents by default.
- Evidence-based skill labels with clear criteria and expiry/revocation rules where appropriate.
- Verified employer accounts and role-based access.
- Reporting, blocking, moderation, appeals and anti-scraping controls.
- Fair, explainable matching; avoid sensitive-trait inference and discriminatory ranking.

Start with a member-controlled shareable portfolio, then test a small employer discovery pilot with consent. Do not expose a member to recruiters merely because they registered.

**Success measures:** opt-in rate, relevant introductions, response quality, member satisfaction and safety reports.

### 6. Exclusive partner campaigns — commercially promising, dependent on real supply

**Decision: Proceed only when funded, approved campaigns and transparent terms exist.**

Member-only access can create a reason to return, but exclusivity must be real and documented. Do not market a campaign as exclusive if it is publicly available elsewhere or if WORKHUB has no confirmed permission to restrict access.

Before a campaign is listed, confirm:
- Partner identity and authority.
- Written campaign scope, eligible geography and audience.
- Funding, reward pool, WORKHUB fee/commission and payment timing.
- Task instructions, qualification rules, caps, fraud controls and review/appeal process.
- Data collected, purpose, retention, sharing and deletion terms.
- Campaign start/end dates, support responsibility and dispute handling.
- Provider terms and any required disclosures.

Keep member-facing reward conditions clear. Never promise earnings or guaranteed acceptance. Do not count partner funding, pending invoices or member reward liabilities as WORKHUB profit. Existing campaign finance, wallet and payout systems are sensitive: changes to these flows require explicit founder approval.

**Success measures:** funded campaign availability, qualified participation, completion/approval rates, partner repeat rate, collected contribution margin and support/dispute rates.

## The integrated experience WORKHUB should own

The six ideas become more defensible when they work together:

**Discover → Verify → Prepare → Submit → Track → Demonstrate → Connect.**

A member discovers an opportunity with transparent source evidence, checks eligibility, completes a relevant skill challenge, saves the opportunity, records their application or submits a WORKHUB-managed deliverable, tracks the actual status, adds permitted evidence to a portfolio and optionally opts into legitimate employer or partner matching.

This connected workflow—not an individual chatbot, badge, directory or campaign—is the product advantage.

## Recommended delivery sequence

### Phase 1 — connect existing features
- Map the current public opportunity source directory, member tracker, Academy, portfolio builder and WORKHUB-managed task submission flows.
- Identify which fields and actions already exist; do not duplicate tracker or submission systems.
- Define a listing verification checklist and review ownership.
- Add a safe save-to-tracker path only if the current UI does not already provide one.
- Ensure external application statuses are member-reported and not presented as employer-confirmed.

### Phase 2 — skill challenge pilot
- Select a small curriculum with practical, assessable outcomes.
- Define rubrics, reviewer guidance, resubmission and quality assurance.
- Link completed work to member-controlled portfolio evidence.
- Pilot with consent and measure usefulness before expanding.

### Phase 3 — safety intelligence pilot
- Publish source-backed education and advisories first.
- Add private reports and moderation only when staffing, policy, privacy and escalation processes are ready.
- Do not launch an automated scam verdict or public accusation directory as a shortcut.

### Phase 4 — partner supply and network
- Validate genuine funded campaigns and partner agreements.
- Pilot employer discovery with member opt-in and verified employer access.
- Expand only when support, moderation, privacy and commercial economics are demonstrated.

## Non-negotiable guardrails

- No fake listings, fake exclusivity, fake verification, invented partner activity or fabricated member outcomes.
- No guaranteed job, scholarship, earnings, safety or application-success claims.
- No public exposure of member submissions, application histories or personal contact information by default.
- No upload, review, notification, matching or link-checking feature without appropriate privacy/security review.
- No third-party script, data sharing, vendor connection, paid service, partner contact or production integration without the required founder approval.
- No financial, wallet, payout, reward calculation or ledger changes under routine Green-scope authority.
- No use of user-submitted accusations as verified public facts.
- No claims of accreditation, government endorsement or employer recognition without evidence.

## Immediate next action

Before coding a new feature, produce a route-and-component map of what already exists across `public/opportunities.html`, `public/index.html`, `public/workspace-ui.js`, the opportunity tracker routes, task submission routes, Academy and portfolio builder. Then identify one small Green-scope gap in the discovery-to-tracker journey and validate it. Any change involving member submission files, employer visibility, review permissions, new database fields, notifications, safety-report data or campaign finance must be separately assessed and approved before implementation.
