"use strict";

const FAILED_CONCLUSIONS = new Set(["failure", "cancelled", "timed_out", "action_required"]);
const ACTIVE_STATUSES = new Set(["queued", "in_progress", "waiting", "pending"]);

function validateReportConfig({ repository, token }) {
  if (repository !== "amjimmy254/workhub") {
    throw new Error(`Refusing to inspect out-of-scope repository: ${repository || "missing"}`);
  }
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new Error("GITHUB_TOKEN is required");
  }
  return true;
}

function summarizeWorkflowRuns(workflowRuns, limit = 12) {
  const runs = Array.isArray(workflowRuns) ? workflowRuns.slice(0, limit) : [];
  return {
    inspected: runs.length,
    failed: runs.filter((run) => FAILED_CONCLUSIONS.has(run?.conclusion)).length,
    active: runs.filter((run) => ACTIVE_STATUSES.has(run?.status)).length,
  };
}

function formatWorkflowRun(run) {
  const name = run?.name || run?.workflow_id || "Unnamed workflow";
  const status = run?.status || "unknown";
  const conclusion = run?.conclusion || "not concluded";
  const event = run?.event || "unknown event";
  const createdAt = run?.created_at || "unknown date";
  const url = typeof run?.html_url === "string" ? run.html_url : "#";
  return `- [${name}](${url}) — ${status}/${conclusion}; ${event}; ${createdAt}`;
}

module.exports = { validateReportConfig, summarizeWorkflowRuns, formatWorkflowRun };
