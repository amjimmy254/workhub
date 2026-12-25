# WORKHUB AUTOPILOT — Level 3 bounded autonomy

## Objective
Establish a continuously improving engineering and operations programme for WORKHUB, with maximum independence inside explicit safety boundaries. Autonomy is not unrestricted production access.

## Current platform baseline
- Repository: `amjimmy254/workhub`
- Default branch: `main`
- Public site: `https://workhub.co.ke/`
- Production host: Render
- Runtime: Node.js 20+, Express, PostgreSQL
- Existing checks: GitHub Actions workflows under `.github/workflows/`; application tests run with `npm test`.

The repository already contains scheduled and CI workflows. Inspect and understand them before adding duplicate schedulers or changing their behavior.

## Operating cycle
1. **Observe:** review recent commits, pull requests, CI, dependency/security alerts where available, public-page availability, and known operational signals.
2. **Diagnose:** identify the highest-impact reliability, security, accessibility, usability, SEO, documentation, or product-trust issue.
3. **Prioritize:** choose one bounded change based on user impact, risk, and effort.
4. **Build:** work in a dedicated branch with focused changes and tests.
5. **Verify:** run applicable checks; never describe unrun checks as passing.
6. **Propose:** open a pull request with evidence, risk classification, and rollback notes.
7. **Release:** only low-risk Green changes may follow a verified, protected automatic release path. Amber and Red changes require the owner approval described in `AGENTS.md`.
8. **Learn:** monitor the outcome and use it to choose the next improvement.

## Permission model
- **Green:** read-only audits; documentation; accessibility; SEO; content quality; non-sensitive UI; tests; observability; isolated branches and PRs. Automatic release only where checks and repository protections enforce the policy.
- **Amber:** authentication, privacy, data handling, database/schema, provider integrations, callbacks, eligibility, business model, rewards, membership, wallet, ledger, reconciliation, payments, withdrawals, production configuration, infrastructure, and legal/provider representations. May prepare changes and tests in a branch; owner approval required before merge or production effect.
- **Red:** financial transactions or balance/ledger mutation; payout initiation; payment credential/destination changes; disabling safeguards; bypassing provider controls; legal/contract acceptance; secrets exposure; production data access or mutation outside a separately approved procedure. Never autonomous.

## Non-negotiable boundaries
- Work only in `amjimmy254/workhub`; do not touch AUREVEX or VAULT BREAK.
- Do not move WORKHUB away from Render or change its domain/DNS without explicit approval.
- Do not commit secrets or real personal data.
- Never use production credentials or production databases in tests.
- Never claim an integration, provider approval, payment capability, or deployment is verified without evidence.
- Preserve WORKHUB's positioning as a digital opportunities and practical-learning platform. Do not return to rewards-first or offerwall-first public messaging.
- No deposits, pay-to-join tasks, guaranteed earnings, or misleading income claims.
- Separate WORKHUB-created assignments from optional third-party partner experiences.
- Do not manufacture changes to make an automation run look productive.

## First implementation phases
1. Establish agent policy and permission boundaries.
2. Audit current workflows, tests, dependency posture, branch protections, and deployment behavior.
3. Build a verified Green-only CI/release path with required checks and rollback evidence.
4. Add reliable read-only uptime and application-health monitoring.
5. Add a daily prioritized engineering report.
6. Only then consider an AI coding agent with narrowly scoped GitHub permissions and no production secrets.

## Cycle report template
- Cycle timestamp and commit inspected
- Areas inspected and evidence
- Top findings, ordered by impact
- Selected task and why it was selected
- Files changed and PR URL (if any)
- Tests/checks run and exact results
- Risk category and data/security impact
- Deployment/rollback status
- Owner decisions needed
- Next recommended task

## Important implementation limitation
A scheduled report or health check is not itself an autonomous software engineer. Actual code-writing autonomy requires a separately configured agent runner, scoped GitHub credentials, test execution, and enforced release permissions. Do not imply that this capability exists until it has been configured and verified.
