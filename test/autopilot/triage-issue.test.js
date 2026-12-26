"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseTaskIssue, triageIssue } = require("../../scripts/autopilot/triage-issue");

const body = `### Problem or opportunity
Improve help-page heading clarity.

### Expected outcome
Headings are descriptive and ordered.

### Risk category
Green — docs, accessibility, non-sensitive UI, tests, read-only observability

### Scope and exclusions
Help page copy only; no sensitive areas.

### Validation required
Run npm test and inspect the rendered page.

### Safety confirmation
- [x] This task does not require secrets, real member data, or production database access.
- [x] I understand Amber work needs owner approval before merge or production effect.
- [x] This task is only for the WORKHUB repository.
`;

test("parses the structured GitHub task form into a WORKHUB policy input", () => {
  assert.deepEqual(parseTaskIssue({ body }), {
    repository: "amjimmy254/workhub",
    problem: "Improve help-page heading clarity.",
    outcome: "Headings are descriptive and ordered.",
    risk: "Green",
    scope: "Help page copy only; no sensitive areas.",
    validation: "Run npm test and inspect the rendered page.",
    safetyConfirmed: true,
  });
});

test("triages a complete Green task without granting execution or merge permission", () => {
  assert.equal(triageIssue({ body }).decision, "GREEN_CANDIDATE");
});

test("blocks an incomplete issue or missing safety confirmations", () => {
  assert.equal(triageIssue({ body: "### Problem or opportunity\nMissing fields" }).decision, "BLOCKED");
  assert.equal(triageIssue({ body: body.replace("- [x] This task is only for the WORKHUB repository.", "- [ ] This task is only for the WORKHUB repository.") }).decision, "BLOCKED");
});

test("routes Amber and Red submissions to their respective safe outcomes", () => {
  assert.equal(triageIssue({ body: body.replace("Green — docs", "Amber — auth") }).decision, "OWNER_APPROVAL_REQUIRED");
  assert.equal(triageIssue({ body: body.replace("Green — docs", "Red — financial transactions") }).decision, "PROHIBITED");
});
