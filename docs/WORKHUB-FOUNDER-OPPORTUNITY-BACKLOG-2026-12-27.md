# WORKHUB founder opportunity backlog — 27 December 2026

**Purpose:** Keep the product roadmap grounded in existing implementation and newly verified partner/opportunity research. This is an internal planning record, not a claim that proposed features, partnerships or revenue are live.

## Product roadmap status from repository inspection

| Roadmap area | Current evidence | Status | Recommended next step |
|---|---|---|---|
| Opportunity Tracker | Member workspace navigation and authenticated tracker routes support saved opportunities, deadlines and application statuses. | Implemented baseline | Improve the hand-off from each official opportunity source into the member tracker without duplicating records; test deadline clarity and mobile form usability. |
| Personalized Learning Paths | Public learning-path catalogue and member Academy course routes exist. Public/member route coverage is tested. | Implemented baseline; content quality improved in PR #372 | Keep course notes aligned and add verified further-reading references and learning outcomes course by course. |
| Digital Portfolio Builder | Public portfolio builder, guide and starter template exist; member workspace exposes portfolio access. | Implemented baseline | Connect portfolio evidence to learning outcomes and application preparation only after reviewing existing member data and privacy implications. |
| Verified Opportunities Centre | Public page lists official source portals; individual listings are explicitly not advertised as WORKHUB-verified. Editorial standard defines provenance and recheck intervals. | Source discovery implemented; individual verified catalogue not yet populated | Highest product priority: verify a small number of individual listings from primary sources, with exact eligibility, location, deadline, URL, last checked and status. Do not publish until evidence is complete. |
| Career Coach | HUB IQ assistant, CV resources and interview-preparation guide exist. No complete evidence-backed coaching workflow was found in this inspection. | Partial foundation | Add guided CV/job-description comparison, interview practice and skills-gap next steps using user-controlled inputs. Treat AI output as a draft; do not guarantee selection. Review data handling before accepting CV uploads. |
| Employer Recruitment Portal | Publisher and advertiser onboarding/dashboard flows exist, but they are not a complete employer vacancy verification and applicant-management workflow. | Not yet a dedicated employer portal | Design a separate verified employer workflow: employer identity review, role/pay/location/hours, Fair Work checks, application consent, moderation and scam reporting. Authentication and personal-data changes require approval. |
| WORKHUB Community | Progress/challenges and recognition leaderboards exist. No moderated member discussion or peer-learning group feature was found. | Partial engagement features only | Defer open community until moderation, reporting, safeguarding, privacy, retention and support ownership are designed. |
| Skills Assessment & Certificates | Academy has lesson progress, quizzes, assignments and self-directed completion records. Current completion wording is not an accredited qualification. | Implemented learning checks; credential verification remains limited | Improve assessment explanations and project rubrics. Add verifiable credentials only after assessment integrity, identity, privacy and credential claims are reviewed. |
| Partner Intelligence Dashboard | Partner dashboard and analytics presentation exist. | Implemented baseline | Improve definitions and consented reporting only where source data supports it; never expose member-level data or invent attribution. |
| Daily Opportunity Digest | No digest workflow was identified in the inspected public/member UI and routes. | Not yet implemented | Defer until verified listings and member interest preferences are reliable. Later offer opt-in email/in-app digests with frequency controls and unsubscribe/preference management. |

## Ranked execution plan

### P0 — finish and validate Academy delivery
- PR #372 adds substantive notes to 24 public lessons across eight courses and 29 member lessons across ten tracks, plus optional offline downloads.
- Keep this release under regression monitoring. Continue content QA for authoritative references, course outcomes, meaningful quizzes and public/member parity.
- Do not call the curriculum fully complete: this release expands lesson notes, but a systematic source-reference and course-outcome review remains.

### P1 — turn the Opportunity Centre into a trustworthy workflow
- Add a small individual-listing pilot only when each listing meets docs/individual-opportunity-catalogue-standard.md.
- Start with a limited number of official opportunities and record the primary-source evidence, exact requirements, location, deadline/timezone, application URL, first/last checked dates and recheck owner.
- Connect each listing to the existing Opportunity Tracker and the relevant WORKHUB learning or portfolio resource.
- Keep the directory's explicit statement that it does not currently advertise any individual listing as verified until that changes with evidence.

### P2 — connect career readiness tools
- Build on the existing HUB IQ, CV resources, interview guide and portfolio builder.
- A guided workflow should help a member interpret an opportunity, identify requirements, tailor truthful CV evidence, practise interview questions and save the application in the tracker.
- Keep AI advice reviewable, label uncertainty, and avoid collecting or storing CV documents until privacy and retention implications have been approved.

### P3 — evaluate employer participation
- Research Inuka by Fuzu as a possible route for genuine paid digital-ready roles, not as a place to route offerwall activities.
- Only consider employer onboarding when WORKHUB has a real, clearly paid role or a legitimate employer client and can meet the Fair Work Pledge. Do not submit speculative roles.
- A separate employer portal requires an Amber design/security/privacy review before implementation.

### P4 — partner-backed learning distribution
- Explore ICT Authority/Smart Academy and local training institutions as possible learner-resource or co-designed training collaborators.
- Start with public links to verified free/subsidised training and a short non-binding concept note. No outreach is authorised by this research record.
- Any commercial collaboration needs written scope, eligibility, intellectual-property, privacy, cost and payment terms.

### P5 — retention and community
- Consider a member-controlled opportunity digest only after listing freshness and interest preferences are trustworthy.
- Defer peer discussion/community until moderation and safeguarding capacity is demonstrable.

## Newly researched opportunity leads — 27 December 2026

1. **Inuka by Fuzu — free member resource and conditional employer route.** Inuka is described as a free programme for eligible Kenyan youth aged 18–35, with practical learning, career guidance and matching to verified digital-ready roles. It does not guarantee employment. Approved employers can submit fair, clearly paid digital-ready roles, subject to programme review and the Fair Work Pledge. WORKHUB can immediately surface it as an official member resource; employer participation is a later option only if genuine qualifying roles exist. Official pages: https://inuka.fuzu.com/ · https://inuka.fuzu.com/terms · https://inuka.fuzu.com/employers · https://inuka.fuzu.com/fair-work-pledge.

2. **ICT Authority partnerships — potential institutional collaboration.** ICTA invites proposals for joint programmes, co-financing and technology collaborations aligned to the Digital Masterplan. WORKHUB could propose verified opportunity discovery, online-safety education, learner readiness and a measurable digital-skills distribution pilot. This is a prospect, not a grant or an approved partnership. Official page: https://icta.go.ke/partnerships.

3. **Smart Academy partner training — immediate learner value.** The official platform describes free partner-backed training, subsidised training and paid in-person courses. Its FY2026/27 schedule lists several upcoming free virtual training sessions; course dates, registration and availability must be rechecked at the official portal before an individual listing is published. Official pages: https://www.smartacademy.go.ke/ · https://www.smartacademy.go.ke/partner-training/ · https://www.smartacademy.go.ke/choodrik/2026/09/ICTA-Annual-Training-Schedule-FY2026-2027-20260926.pdf.

4. **Technical University of Mombasa Enterprises Limited — local training institution lead.** Smart Academy's partner-training directory lists TUM Enterprises as a public university partner based in Mombasa with Mombasa, Lamu and Kwale coverage. This suggests a locally relevant route to explore learner support or training collaboration; it does not establish a direct TUM partnership with WORKHUB. Official directory: https://www.smartacademy.go.ke/partner-training/.

5. **Mzizi School ERP — conditional B2B referral revenue.** Current published terms state 10% of eligible subscription fees actually received during a referred school's first 12 months, with payment within 30 days after the month-end of receipt. Referrals require the school's contact person's consent and the programme is free to join. Suitable only if WORKHUB can make genuine, consent-based introductions to schools. Official terms: https://www.mzizi.co.ke/affiliate-terms.html.

6. **Cloud School System — education-sector partner route.** Its official programme accepts applications from individuals and registered businesses with education-sector connections; its team handles demos and onboarding. The commission amount is not public and earnings are not guaranteed. Ask for full written terms and confirm WORKHUB's eligibility before any application. Official page: https://cloudschool.co.ke/partner-programme/.

7. **Coursera and edX — later-stage education affiliate options.** Coursera currently publishes baseline commissions of 15–45% on eligible purchases within a 30-day window; edX publishes starting commissions of 10% for non-coupon affiliates and 5% for coupon/discount sites. These are not expected earnings or guaranteed approvals. Verify Kenya payout/tax eligibility, audience thresholds, content fit and network terms before applying. Official pages: https://www.coursera.org/about/affiliates · https://www.edx.org/affiliate-program.

## Commercial and trust guardrails

- These opportunities are prospects or member resources, not approved WORKHUB partnerships. No applications, outreach, emails, account registrations, contracts, paid services, tracking scripts or provider integrations were created.
- Never count advertised commission rates as revenue. Actual revenue depends on approval, qualifying referrals, attribution, conversion, refunds, tax, payment terms and collected funds.
- Do not send school or member contact data to any partner without consent and a lawful basis.
- Do not submit third-party offerwall activities as jobs or employer vacancies.
- No member should be charged to access a job, interview, shortlist or Inuka participation.
- Keep WORKHUB learning-first and opportunity-first; rewards remain secondary.

## Measurement and decision gates

- Opportunity catalogue: number of listings with complete primary-source evidence, freshness compliance, corrections and expired-listing removal.
- Member outcomes: saved opportunities, application progress, learning tasks completed and portfolio evidence created, measured only from approved aggregate analytics.
- Partner pipeline: qualified prospect, eligibility confirmed, terms received, founder-approved application, approval, signed terms, first collected commission.
- Growth: qualified source visits, registration, activation and returning members. Do not claim improvement without a baseline and reliable analytics.
- Revenue: separate actual collected revenue and contribution margin from forecasts, unpaid commissions and partner marketing claims.
