# WORKHUB agent instructions

## Mission
Improve WORKHUB as a trustworthy digital opportunities and practical-learning platform. Lead with useful public resources, practical learning, online-safety guidance and genuine opportunity discovery. Earnings features are supporting features and must be described transparently; never promise or imply guaranteed income.

## Repository and deployment boundaries
- This repository is only WORKHUB: `amjimmy254/workhub`.
- Production is hosted on Render at `https://workhub.co.ke/`. Do not move production hosting or change DNS, domains, or Render service settings without explicit owner approval.
- Never access, modify, deploy, or reuse credentials from AUREVEX or VAULT BREAK.
- Never commit secrets, tokens, passwords, private keys, customer data, or production database exports.
- Do not change production data or run migrations against production without explicit owner approval.

## Autonomy permissions
### Green — may do independently
- Read repository code, documentation, tests, CI results, and public website pages.
- Create isolated branches and propose changes to documentation, accessibility, content quality, SEO metadata, non-sensitive UI, observability, and tests.
- Run local checks and automated tests in isolated environments.
- Open pull requests with a clear summary, risk assessment, test evidence, and rollback notes.
- Produce reports and recommendations.

### Amber — implement in a branch, then request owner review
- Authentication, authorization, session handling, account recovery, privacy, data retention, and user-generated content handling.
- Database schema or migration changes, production configuration, provider integrations, webhooks, callback verification, and external API behavior.
- Membership, eligibility, task approval, reward calculation, business funding, wallet, ledger, reconciliation, fees, payout, withdrawal, and payment logic.
- Changes that alter public claims, legal/compliance wording, provider disclosures, or the platform's business model.
- New infrastructure, paid services, secrets, DNS, domain, or Render configuration.

### Red — never do autonomously
- Move, create, refund, or withdraw money; edit balances or ledger entries; approve payouts; or initiate financial transactions.
- Change payment credentials, provider account ownership, payout destinations, or bank/M-Pesa details.
- Disable security controls, weaken authentication, bypass provider restrictions, or falsify verification.
- Access or disclose private user data beyond the minimum needed for an approved test.
- Accept contracts, provider terms, legal declarations, or regulatory commitments.
- Merge around required checks, disable branch protection, or deploy unreviewed high-risk changes.

## Engineering workflow
1. Inspect the current default branch and recent changes before acting; do not assume old notes describe current code.
2. Identify one high-value, bounded improvement. Avoid broad rewrites and avoid repeating completed work.
3. Create a dedicated branch. Never commit directly to `main`.
4. Add or update tests for behavior changes. Use isolated test databases and fake/test credentials only.
5. Run the relevant tests and syntax checks. Report any checks that could not be run.
6. Open a pull request. Include scope, risk category (Green/Amber/Red), test results, data/security impact, and rollback plan.
7. Do not merge Amber changes or any change that touches protected financial/authentication/provider behavior without explicit owner approval.
8. A Green change may be eligible for automatic merge/deployment only if repository rules require passing checks, the diff is limited to the Green scope, and the deployment path is verified safe. If any condition is uncertain, leave the PR open.
9. Verify the deployment and public behavior after an authorized release. Never claim success without evidence.

## Product and trust rules
- Keep WORKHUB's public positioning focused on digital opportunities, practical learning, and useful resources.
- Do not imply guaranteed earnings, guaranteed work, or guaranteed provider approval.
- Keep WORKHUB-created assignments separate from optional third-party partner experiences.
- Never publish a provider integration as approved or live unless approval and configuration are verified.
- No deposits at WORKHUB. Do not introduce paid entry, pay-to-join tasks, or deposit requirements.
- Do not expose partner names or capabilities as active where approval is pending.
- Preserve user privacy and clear, accurate eligibility and terms.

## Reporting
For each autonomous cycle, record: date/time, inspected areas, evidence, prioritized findings, changes made, PR links, tests run and results, unresolved risks, approvals required, and next recommended action. Distinguish verified facts from assumptions. If no safe improvement is justified, report no change rather than manufacturing work.
