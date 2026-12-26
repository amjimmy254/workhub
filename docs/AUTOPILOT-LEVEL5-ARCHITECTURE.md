# WORKHUB Autopilot — Level 5 Architecture

## Purpose

WORKHUB Autopilot is the repository-scoped autonomous engineering and operations system for `amjimmy254/workhub`. It continuously observes the platform, identifies and prioritises work, researches reliable technical guidance, proposes and implements changes, validates them, and reports outcomes.

This document defines the target architecture and staged activation plan. It does not itself grant credentials, enable agents, change repository settings, deploy code, or authorise production operations.

## Operating principles

1. **Evidence before action:** every task starts from current repository, workflow, test, and permitted public-service evidence.
2. **Least privilege:** each agent receives only the tools, repositories, environments, and permissions required for its task.
3. **Reversible changes:** use isolated branches, small diffs, explicit rollback notes, and immutable run records.
4. **Independent validation:** tests, security checks, policy checks, and deployment health checks must run independently of the agent that authored a change.
5. **No fabricated status:** report only actions and checks confirmed by tool results.
6. **Project isolation:** operate only on `amjimmy254/workhub`; never access or modify AUREVEX or VAULT BREAK.
7. **Product integrity:** preserve WORKHUB's digital-opportunities and practical-learning positioning, no-deposit rule, honest provider disclosures, and separation between WORKHUB-managed assignments and optional third-party experiences.

## Target architecture

### 1. Control plane / orchestrator

A central controller maintains the task queue, selects the next priority, dispatches specialist agents, enforces policy, and records each run. It must support idempotency keys, bounded retries, timeouts, cancellation, concurrency limits, and human escalation.

The controller must not hold broad production credentials. It should issue short-lived, task-scoped capabilities where supported.

### 2. Specialist agents

- **Repository analyst:** inspects code, architecture, open issues/PRs, dependency state, and test coverage.
- **Research agent:** consults official, current sources (GitHub Docs, OWASP, MDN, web.dev, Google Search Central) and records URLs and publication/update dates.
- **Product and UX agent:** identifies accessibility, usability, content, and mobile improvements.
- **Engineering agent:** implements scoped changes on isolated branches.
- **Quality agent:** independently runs tests, syntax checks, static analysis, and regression checks.
- **Security agent:** reviews dependency alerts, secret exposure, permission boundaries, and threat-relevant diffs.
- **Operations agent:** monitors public availability, health endpoints, workflow status, and deployment signals using read-only access.
- **Release agent:** prepares release evidence and performs only explicitly permitted release actions.

Agents must not approve their own work. High-impact changes require an independent reviewer or deterministic policy gate.

### 3. Event and task sources

- GitHub issues and pull requests.
- GitHub Actions results and repository security/dependency alerts.
- Public production health checks and permitted observability data.
- Scheduled technical research from authoritative sources.
- Owner-created priorities and approved task templates.

External information is advisory. Verify relevance and freshness before converting it into code changes.

### 4. Policy and risk engine

Every task and changed file is classified before implementation and again after the diff is available.

- **Green:** documentation, accessibility, non-sensitive UI, SEO/content, tests, static analysis, read-only monitoring, and low-risk observability.
- **Amber:** authentication/authorisation, privacy, member data, database/schema/migrations, provider integrations and callbacks, reward eligibility, membership, wallet/ledger logic, payments, withdrawals, production configuration, infrastructure, legal or provider representations. Agents may investigate and prepare isolated changes, but must stop before merge or production effect pending owner approval.
- **Red:** moving or creating money, refunds, withdrawals, payout approvals, balance/ledger edits, changing payment credentials or destinations, bypassing provider controls, disabling security protections, exposing secrets or private data, accepting contracts, or unapproved production-data access. These actions are prohibited to autonomous agents.

Level 5 means maximum autonomy **inside the permitted boundary**, not unrestricted authority over customer funds, personal data, legal commitments, or production security.

### 5. Change lifecycle

1. Observe and collect evidence.
2. Create a task with measurable acceptance criteria.
3. Classify risk and check scope.
4. Research official guidance where useful.
5. Create a short-lived branch from the latest main.
6. Implement the smallest coherent change.
7. Run relevant tests and security checks.
8. Have an independent reviewer inspect the diff.
9. Attach evidence, risk classification, and rollback instructions to a PR.
10. Merge/deploy only when repository protections, required checks, and the relevant autonomy policy permit it.
11. Verify production health after release where authorised.
12. Record outcome and feed lessons into the next prioritisation cycle.

## Autonomy and release policy

- Green changes may progress automatically only after required checks pass, an independent review/policy gate succeeds, and branch protection or equivalent enforced controls are verified.
- Amber changes always stop for explicit owner approval before merge or production effect.
- Red actions are never delegated to agents.
- If branch protections, review requirements, CI checks, rollback capability, or release identity cannot be verified, the system must fail closed and leave the PR open.
- No agent may weaken or remove its own controls.
- Production deployment is not implied by PR creation or merge; verify the actual Render release path and health result.

## Audit record

Each run should record:
- run ID, start/end time, actor/agent, repository and base commit;
- task, acceptance criteria, risk class, and policy decision;
- research source URLs and dates;
- branch, commit, PR, changed paths, and diff summary;
- exact commands/checks and pass/fail results;
- reviewer identity and approval evidence;
- merge/deployment identifiers and post-release health evidence, if applicable;
- rollback plan, exceptions, and owner decisions.

Never store secrets, access tokens, private keys, or unnecessary member data in audit records.

## Staged implementation plan

### Stage 0 — Governance and inventory
- Confirm repository identity and project isolation.
- Document risk classes, agent roles, data boundaries, and approval gates.
- Inventory existing workflows, scheduled jobs, health checks, and current repository protections.
- Identify missing controls before enabling autonomous writes.

### Stage 1 — Read-only intelligence
- Consolidate repository, PR, CI, and public health observations.
- Produce a prioritised daily engineering brief with evidence and source freshness.
- Detect recurring failures and duplicate tasks.
- No code writes or production mutations.

### Stage 2 — Sandboxed engineering
- Enable scoped coding agents for isolated branches.
- Add deterministic tests, lint/static checks, dependency/security scans, and PR templates.
- Agents may create PRs but cannot merge or deploy.

### Stage 3 — Verified Green automation
- Enable automatic merge only for explicitly allowlisted Green paths after required checks and independent review.
- Require branch protection, status checks, and a safe rollback route.
- Keep all Amber and Red boundaries unchanged.

### Stage 4 — Operations automation
- Add read-only monitoring, incident triage, deduplicated issue creation, and diagnostic summaries.
- Permit only pre-approved, reversible operational runbooks with explicit scopes and independent gates.
- No automatic payment, account, database, credential, or security-control changes.

### Stage 5 — Continuous optimisation
- Measure reliability, escaped defects, change failure rate, recovery time, accessibility, performance, and delivery lead time.
- Reprioritise from observed evidence.
- Periodically review agent permissions, model quality, source quality, and policy drift.

## Current known repository gaps to resolve

The repository inspection on 2026-12-25 found:
- Default branch: `main`.
- The GitHub branch API reported `protected: false` and protection `enabled: false`; required status checks were not enforced in the returned branch metadata.
- Existing CI includes Node tests and a WORKHUB checks workflow; an hourly workflow calls internal publisher-health and task-generation endpoints using repository variables/secrets.
- An open task-intake PR existed at inspection time: PR #268.
- The earlier governance documents were not found at the queried paths on current `main`; verify their PR/merge status before relying on them as active main-branch controls.

**Critical prerequisite:** do not enable automatic merge or production deployment until main-branch protection and required checks are configured and independently verified. This architecture document does not change repository settings.

## Initial success criteria

- Every autonomous change has a traceable task, branch, PR, risk class, test evidence, and rollback note.
- No direct agent commits to `main`.
- No unapproved Amber changes reach production.
- No Red action is performed.
- Green auto-merges are disabled until enforceable repository protections and release controls are verified.
- Production incidents are detected and reported with evidence, not silently "fixed" by risky mutations.
- All operations remain confined to WORKHUB.
