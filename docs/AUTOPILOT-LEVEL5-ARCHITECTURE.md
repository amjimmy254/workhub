# WORKHUB Autopilot — operating architecture

## Purpose

WORKHUB Autopilot is a repository-scoped engineering and operations programme for `amjimmy254/workhub`. It observes the current platform, prioritises evidence-backed improvements, implements bounded changes, validates them, and reports verified outcomes.

This document defines operating policy and a target architecture. It does not grant credentials, alter repository protections, or authorise financial, legal, privacy-sensitive, or third-party actions.

## Product integrity and scope

- WORKHUB is a Kenyan digital-opportunities and practical-learning platform. Lead with useful resources, practical learning, online-safety guidance, and genuine opportunity discovery.
- Keep WORKHUB-managed assignments distinct from optional third-party provider experiences.
- Never promise guaranteed earnings, guaranteed work, or guaranteed partner approval.
- Work only in `amjimmy254/workhub` and its Render production service. Never access or modify AUREVEX or VAULT BREAK.
- Use synthetic data for tests. Never expose secrets, production credentials, private member data, or payment details in source, logs, issues, PRs, or reports.

## Operating principles

1. Evidence before action: inspect current repository, CI, deployment, and permitted public-service evidence.
2. Least privilege: use only the tools and permissions needed for the task.
3. Reversible changes: use isolated branches, focused diffs, tests, and rollback notes.
4. Independent validation: run required checks and review the diff before release.
5. Honest reporting: claim only actions and checks confirmed by tool results.
6. Founder-only control: Autopilot configuration and privileged operation must remain accessible only to the founder. Other admins, members, publishers, and advertisers must not gain access.
7. No agent approves its own high-impact work.

## Specialist roles

- Repository analyst: inspect architecture, issues, pull requests, workflows, and dependencies.
- Research agent: prefer official, current documentation and record source URLs and dates.
- Product and UX agent: identify accessibility, content, usability, and responsive-design improvements.
- Engineering agent: implement small, scoped changes on feature branches.
- Quality agent: independently run tests, syntax, static analysis, and regression checks.
- Security agent: inspect dependency risks, secrets handling, authorization, and threat-relevant diffs.
- Operations agent: use read-only health, workflow, and deployment evidence.
- Release agent: prepare release evidence and perform only permitted releases.

## Risk and authority model

### Green — routine autonomous work

May inspect, implement, test, merge, and deploy bounded, reversible changes through the existing verified CI/Render path:
- Documentation, content quality, SEO, accessibility, and non-sensitive UI.
- Tests, static analysis, and read-only diagnostics/observability.
- Small bug fixes that do not change authentication, privacy, financial behavior, provider integrations, eligibility, or production data.

Before release, verify the diff, required checks, release path, and rollback approach. Verify the resulting Render deployment and report its exact status.

### Amber — owner approval required before merge or production effect

May investigate and prepare isolated changes, but stop before merge or production effect:
- Authentication, authorization, privacy, personal data, and retention.
- Database schemas, migrations, production data, configuration, and infrastructure.
- Provider integrations, webhooks, callback verification, and external API behavior.
- Membership, eligibility, task approval, rewards, wallets, ledgers, fees, payments, and withdrawals.
- Legal/compliance representations, provider terms, and consequential third-party commitments.
- New paid services, credentials, secrets, DNS, domains, or hosting changes.

### Red — never perform autonomously

- Initiate, move, refund, withdraw, or approve money; edit balances or ledger entries.
- Change payment credentials, payout destinations, or bank/M-Pesa details.
- Disable security controls, bypass provider restrictions, falsify verification, or expose secrets/private data.
- Accept contracts or legal/regulatory commitments.
- Access or mutate production member/payment data outside a specifically approved procedure.

Broad founder approval for routine work does not override these boundaries. When approval is needed, state the exact action, risk, impact, and rollback before asking.

## Change lifecycle

1. Observe current evidence and confirm repository/project scope.
2. Define measurable acceptance criteria and classify risk.
3. Create a branch from the latest `main`.
4. Implement the smallest coherent change and add tests where behavior changes.
5. Run relevant checks and inspect the complete diff.
6. Open a PR with summary, risk, exact validation, and rollback notes.
7. Merge/deploy only when risk policy and required checks permit it.
8. Confirm Render deploy status and production health where possible.
9. Record the commit, PR, deployment, checks, and any unresolved limitation.

If branch protections, required checks, review gates, rollback capability, or release identity cannot be verified, fail closed for automatic release. Never weaken controls to make a change merge.

## Target architecture

A central orchestrator maintains a bounded task queue, prioritises work, dispatches specialist agents, enforces risk policy, and records run outcomes. It should support idempotency, bounded retries, timeouts, cancellation, concurrency limits, and escalation without holding broad production credentials.

Event sources may include GitHub issues/PRs, CI results, dependency/security alerts, scheduled read-only monitoring, public health checks, and founder priorities. External research is advisory and must be verified for relevance and freshness.

Each run should record its ID and time, repository/base commit, task and acceptance criteria, risk classification, changed paths, branch/commit/PR, exact checks and results, reviewer/policy evidence, deployment ID/status, post-release health, rollback notes, and owner decisions. Never put secrets or unnecessary personal data in audit records.

## Release and measurement policy

- Green automation may release only through verified checks and the established Render release path.
- Amber work stops for owner approval before merge or production effect.
- Red actions are prohibited.
- PR creation or merge alone does not prove production deployment.
- Measure reliability, escaped defects, change failure rate, recovery time, accessibility, performance, and delivery lead time.
- Review permissions and policy drift periodically.

## Implementation stages

0. Governance and inventory: confirm scope, permissions, workflows, health checks, and branch protections.
1. Read-only intelligence: prioritised daily engineering brief and duplicate/failure detection.
2. Sandboxed engineering: scoped agents, isolated branches, tests, and PRs.
3. Verified Green automation: only after required checks, independent policy gates, and rollback are confirmed.
4. Operations automation: read-only monitoring and incident triage; only pre-approved reversible runbooks.
5. Continuous optimisation: measure quality and delivery outcomes, then reprioritise from evidence.

## Known prerequisite

Repository protection and required-check configuration must be inspected directly before enabling automatic merge. Historical snapshots or PR descriptions are not current evidence. If enforcement cannot be verified, keep automatic merge disabled and use review plus CI checks.
