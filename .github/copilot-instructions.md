# WORKHUB GitHub Copilot Instructions

These instructions apply only to the `amjimmy254/workhub` repository.

## Product direction
- WORKHUB is a digital opportunities and practical-learning platform.
- Lead with useful resources, practical learning, online-safety guidance, and genuine opportunity discovery.
- Keep WORKHUB-managed assignments distinct from optional third-party partner experiences.
- Never promise guaranteed earnings or imply that a provider integration is approved when it is not.
- Never introduce deposits, pay-to-join tasks, or misleading reward claims.
- Public marketing copy should not foreground payout methods; however, never hide material redemption terms from members, providers, reviewers, or legal disclosures.

## Engineering workflow
- Inspect existing architecture, tests, and conventions before editing.
- Make the smallest coherent change that solves a clearly stated issue.
- Work on a feature branch. Never commit directly to `main`.
- Add or update tests for behavior changes; run relevant checks and report exact results.
- Open a focused pull request with summary, risk level, validation evidence, and rollback notes.
- Do not claim a check passed unless its result is visible.
- Do not modify unrelated files or bundle unrelated refactors.

## Autonomy boundaries
### Green — may implement and propose
- Documentation, accessibility, non-sensitive UI polish, content quality, SEO, test coverage, read-only diagnostics, and observability.
- Isolated changes that do not alter security, personal data, money, eligibility, provider callbacks, or production infrastructure.

### Amber — prepare only; owner approval required before merge or production effect
- Authentication, authorization, privacy, personal data, database schemas/migrations, provider integrations and callbacks, reward eligibility, membership, wallet/ledger logic, payment processing, withdrawals, business-model rules, legal representations, and production configuration.
- Include threat/risk analysis, tests, and rollback steps in the PR.

### Red — never perform autonomously
- Move, create, refund, withdraw, or otherwise transact money.
- Change balances, ledger entries, payout approvals, payment credentials, or payout destinations.
- Disable security controls, bypass provider review, accept legal agreements, expose secrets, or access/mutate production data outside an explicitly approved procedure.
- Deploy to production, change Render/DNS/domain settings, or modify another project.

## Scope and secrets
- Do not work on AUREVEX, VAULT BREAK, or any repository other than WORKHUB.
- Do not print, commit, or place secrets in logs, issues, PRs, source files, or generated artifacts.
- Do not request production database dumps or real member data. Use synthetic test data.
- Do not add paid services, external API credentials, or new infrastructure without explicit owner approval.

## Completion report
For every task, state:
1. What changed and why.
2. Files touched.
3. Tests/checks run and their actual results.
4. Risk classification (Green, Amber, or Red) and why.
5. Any unresolved issue, approval requirement, or rollback consideration.
