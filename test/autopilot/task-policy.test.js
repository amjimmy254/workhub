"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAgentTask } = require("../../scripts/autopilot/task-policy");

const greenTask = {
  repository: "amjimmy254/workhub",
  risk: "Green",
  problem: "Improve help-page heading clarity.",
  outcome: "Headings are descriptive and ordered.",
  scope: "Help page copy only; no account or payment areas.",
  validation: "Run npm test and inspect the rendered page.",
  safetyConfirmed: true,
};

test("allows a fully specified WORKHUB Green task only as an isolated PR candidate", () => {
  assert.deepEqual(evaluateAgentTask(greenTask), {
    decision: "GREEN_CANDIDATE",
    reason: "Eligible for isolated implementation and PR checks only; this is not merge or deployment approval.",
  });
});

test("fails closed for wrong repository, missing fields, or missing safety confirmation", () => {
  assert.equal(evaluateAgentTask(null).decision, "BLOCKED");
  assert.equal(evaluateAgentTask({ ...greenTask, repository: "amjimmy254/aurevex" }).decision, "BLOCKED");
  assert.equal(evaluateAgentTask({ ...greenTask, repository: "" }).decision, "BLOCKED");
  assert.equal(evaluateAgentTask({ ...greenTask, outcome: " " }).decision, "BLOCKED");
  assert.equal(evaluateAgentTask({ ...greenTask, safetyConfirmed: false }).decision, "BLOCKED");
  assert.equal(evaluateAgentTask({ ...greenTask, risk: "unknown" }).decision, "BLOCKED");
});

test("routes explicitly Amber or sensitive work to owner approval", () => {
  assert.equal(evaluateAgentTask({ ...greenTask, risk: "Amber" }).decision, "OWNER_APPROVAL_REQUIRED");
  assert.equal(evaluateAgentTask({ ...greenTask, scope: "Change wallet UI and ledger processing." }).decision, "OWNER_APPROVAL_REQUIRED");
});

test("prohibits Red tasks even if the submitter selects Green", () => {
  assert.equal(evaluateAgentTask({ ...greenTask, risk: "Red" }).decision, "PROHIBITED");
  assert.equal(evaluateAgentTask({ ...greenTask, outcome: "Change payout destination." }).decision, "PROHIBITED");
  assert.equal(evaluateAgentTask({ ...greenTask, scope: "Bypass provider review." }).decision, "PROHIBITED");
});
