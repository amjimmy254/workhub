"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateReportConfig, summarizeWorkflowRuns, formatWorkflowRun } = require("../scripts/autopilot/report-helpers");

test("summarizes failed and active workflow runs without counting successful runs", () => {
  const summary = summarizeWorkflowRuns([
    { status: "completed", conclusion: "success" },
    { status: "completed", conclusion: "failure" },
    { status: "completed", conclusion: "action_required" },
    { status: "in_progress", conclusion: null },
    { status: "queued", conclusion: null },
  ]);
  assert.deepEqual(summary, { inspected: 5, failed: 2, active: 2 });
});

test("limits the inspected window and handles missing or malformed input", () => {
  assert.deepEqual(summarizeWorkflowRuns([{ status: "completed", conclusion: "success" }], 0), {
    inspected: 0, failed: 0, active: 0,
  });
  assert.deepEqual(summarizeWorkflowRuns(null), { inspected: 0, failed: 0, active: 0 });
});

test("formats workflow runs with safe fallbacks for missing metadata", () => {
  assert.equal(
    formatWorkflowRun({ name: "Node tests", status: "completed", conclusion: "success", event: "pull_request", created_at: "2026-12-25", html_url: "https://github.com/example/run/1" }),
    "- [Node tests](https://github.com/example/run/1) — completed/success; pull_request; 2026-12-25"
  );
  assert.equal(formatWorkflowRun({}), "- [Unnamed workflow](#) — unknown/not concluded; unknown event; unknown date");
});

test("allows only the WORKHUB repository and requires a non-empty token", () => {
  assert.equal(validateReportConfig({ repository: "amjimmy254/workhub", token: "test-token" }), true);
  assert.throws(
    () => validateReportConfig({ repository: "someone/other-repo", token: "test-token" }),
    /out-of-scope repository/
  );
  assert.throws(
    () => validateReportConfig({ repository: "amjimmy254/workhub", token: "" }),
    /GITHUB_TOKEN is required/
  );
  assert.throws(
    () => validateReportConfig({ repository: "amjimmy254/workhub", token: null }),
    /GITHUB_TOKEN is required/
  );
});
