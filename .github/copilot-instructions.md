# WORKHUB Copilot instructions

These instructions apply only to `amjimmy254/workhub`.

## Product direction
- WORKHUB is a Kenyan digital-opportunities and practical-learning platform.
- Lead with public resources, practical learning, online-safety guidance, and genuine opportunity discovery.
- Distinguish WORKHUB-managed assignments from optional third-party experiences.
- Never promise guaranteed income, guaranteed work, or provider approval.
- Do not introduce deposits or pay-to-join tasks, or hide material eligibility, reward, or redemption terms.

## Engineering workflow
- Inspect current code, tests, workflows, and conventions before editing.
- Make the smallest coherent change and add tests for behavior changes.
- Work on isolated branches from current `main`; never commit directly to `main`.
- Open focused PRs with summary, risk, validation evidence, and rollback notes.
- Report only checks actually run and results actually returned.
- Preserve existing integrations and behavior outside the task scope.

## Autonomy boundaries
- Green: docs, content, accessibility, SEO, non-sensitive UI, tests, static analysis, read-only diagnostics, and small non-sensitive bug fixes. These may progress through verified CI and the established Render release path.
- Amber: authentication/authorization, privacy/member data, database/schema changes, provider integrations, eligibility, rewards, wallets/ledgers, payments/withdrawals, production configuration, infrastructure, and legal/provider representations. Prepare a branch/PR, but stop before merge or production effect for founder approval.
- Red: moving money, editing balances or ledger entries, changing payment credentials or payout destinations, bypassing security/provider controls, exposing secrets/private data, accepting legal commitments, or unapproved production-data access. Never perform these autonomously.

## Founder-only controls
- Founder Autopilot controls and privileged operational interfaces must be inaccessible to other admins, members, publishers, and advertisers.
- Do not send partnership outreach or other external messages automatically. Prepare drafts for the founder to review and send.
- Never claim that an action, approval, deployment, or production check succeeded without evidence.

## Scope and data handling
- Work only in WORKHUB. Never access or modify AUREVEX or VAULT BREAK.
- Never print or commit credentials, tokens, passwords, private keys, or production data.
- Use synthetic data for tests. Do not request production database dumps or real member data.
- Do not add paid services, credentials, or infrastructure without founder approval.

## Completion report
State what changed, files touched, risk classification, tests/checks and exact outcomes, PR/commit/deployment status, production verification, and any remaining blocker or rollback consideration.
