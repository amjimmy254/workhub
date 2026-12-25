"use strict";

const fs = require("node:fs");
const { evaluateAgentTask } = require("./task-policy");

function section(body, heading) {
  const lines = body.split(/\\r?\\n/);
  const headingIndex = lines.findIndex((line) => line.trim().toLowerCase() === `### ${heading}`.toLowerCase());
  if (headingIndex < 0) return "";
  const contentLines = [];
  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    if (/^###\\s+/.test(lines[index])) break;
    contentLines.push(lines[index]);
  }
  return contentLines.join("\\n").trim();
}

function parseTaskIssue(issue) {
  const body = typeof issue?.body === "string" ? issue.body : "";
  const riskText = section(body, "Risk category");
  const risk = /Amber/i.test(riskText) ? "Amber" : /Red/i.test(riskText) ? "Red" : /Green/i.test(riskText) ? "Green" : "";
  const safetySection = section(body, "Safety confirmation");
  const normalizedSafety = safetySection.toLowerCase();
  const safetyConfirmed = [
    "- [x] this task does not require secrets, real member data, or production database access.",
    "- [x] i understand amber work needs owner approval before merge or production effect.",
    "- [x] this task is only for the workhub repository.",
  ].every((confirmation) => normalizedSafety.includes(confirmation));

  return {
    repository: "amjimmy254/workhub",
    problem: section(body, "Problem or opportunity"),
    outcome: section(body, "Expected outcome"),
    risk,
    scope: section(body, "Scope and exclusions"),
    validation: section(body, "Validation required"),
    safetyConfirmed,
  };
}

function triageIssue(issue) {
  return evaluateAgentTask(parseTaskIssue(issue));
}

if (require.main === module) {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) throw new Error("GITHUB_EVENT_PATH is required.");
  const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
  const result = triageIssue(event.issue);
  const summary = [
    "# WORKHUB Autopilot task triage",
    "",
    `- Issue: #${event.issue?.number ?? "unknown"}`,
    `- Decision: **${result.decision}**`,
    `- Reason: ${result.reason}`,
    "",
    "This workflow only classifies the submission. It does not execute code, approve work, merge a pull request, or deploy.",
  ].join("\\n");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\\n");
  if (result.decision === "PROHIBITED" || result.decision === "BLOCKED") {
    console.log(`Task triage: ${result.decision} — ${result.reason}`);
  } else {
    console.log(`Task triage: ${result.decision} — ${result.reason}`);
  }
}

module.exports = { parseTaskIssue, triageIssue };
