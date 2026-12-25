"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAgentTask } = require("../../scripts/autopilot/task-policy");

const greenTask = {
  risk: "Green",
  problem: "Improve help-page heading clarity.",
  outcome: "Headings are descriptive and ordered.",
  scope: "Help page copy only; no account or payment areas.",
  validation: "Run npm test and inspect the rendered page.",
  safetyConfirmed: true,
};

test("allows a fully specified Green task only as an isolated PR candidate", () => {
  assert.deepEqual(evaluateAgentTask(greenTask), {
    decision: "GREEN_CANDIDATE",
    reason: "Eligible for isolated implementation and PR checks only; this is not merge or deployment approval.",
  });
});

test("fails closed when required task fields or safety confirmation are missing", () => {
  assert.equal(evaluateAgentTask(null).decision, "BLOCKED");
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
});
