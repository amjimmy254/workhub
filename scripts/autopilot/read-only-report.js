#!/usr/bin/env node
/**
 * WORKHUB Autopilot — Stage 1 read-only repository intelligence.
 * Reads GitHub repository metadata, open PR metadata, and recent workflow runs.
 * Writes a local Markdown report only; it never mutates GitHub or production.
 */
const fs = require("node:fs/promises");

const owner = process.env.GITHUB_REPOSITORY_OWNER || "amjimmy254";
const repository = process.env.GITHUB_REPOSITORY || "amjimmy254/workhub";
const token = process.env.GITHUB_TOKEN;
const api = process.env.GITHUB_API_URL || "https://api.github.com";

if (!token) throw new Error("GITHUB_TOKEN is required");
if (repository !== "amjimmy254/workhub") {
  throw new Error(`Refusing to inspect out-of-scope repository: ${repository}`);
}

async function get(path) {
  const response = await fetch(`${api}/repos/${repository}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${response.status} for ${path}`);
  }
  return response.json();
}

const [repo, pulls, runs] = await Promise.all([
  get(""),
  get("/pulls?state=open&per_page=100"),
  get("/actions/runs?per_page=20"),
]);

const latestRuns = (runs.workflow_runs || []).slice(0, 12);
const failedRuns = latestRuns.filter((run) =>
  ["failure", "cancelled", "timed_out", "action_required"].includes(run.conclusion)
);
const queuedRuns = latestRuns.filter((run) =>
  ["queued", "in_progress", "waiting", "pending"].includes(run.status)
);

const lines = [
  "# WORKHUB Autopilot — Read-only intelligence report",
  "",
  `- Generated: ${new Date().toISOString()}`,
  `- Repository: ${repository}`,
  `- Default branch: ${repo.default_branch}`,
  `- Latest push: ${repo.pushed_at || "unknown"}`,
  `- Open pull requests: ${pulls.length}`,
  `- Recent workflow runs inspected: ${latestRuns.length}`,
  `- Recent failed/cancelled runs: ${failedRuns.length}`,
  `- Recent queued/in-progress runs: ${queuedRuns.length}`,
  "",
  "## Open pull requests",
  "",
];

if (!pulls.length) lines.push("No open pull requests.");
for (const pr of pulls) {
  lines.push(`- [#${pr.number} ${pr.title}](${pr.html_url}) — ${pr.draft ? "draft" : "ready for review"}; updated ${pr.updated_at}`);
}

lines.push("", "## Recent workflow runs", "");
if (!latestRuns.length) lines.push("No workflow runs returned.");
for (const run of latestRuns) {
  lines.push(`- [${run.name || run.workflow_id}](${run.html_url}) — ${run.status}/${run.conclusion || "not concluded"}; ${run.event}; ${run.created_at}`);
}

lines.push("", "## Attention items", "");
if (failedRuns.length) {
  lines.push(`- Review ${failedRuns.length} recent failed, cancelled, timed-out, or action-required workflow run(s).`);
}
if (queuedRuns.length) {
  lines.push(`- ${queuedRuns.length} recent workflow run(s) are still queued or active; inspect before drawing conclusions.`);
}
if (!failedRuns.length && !queuedRuns.length) {
  lines.push("- No failed or active runs were found in the inspected recent-run window. This is not a guarantee that all checks or production systems are healthy.");
}
lines.push(
  "- This report is repository metadata only. It does not inspect production databases, member records, payment systems, provider credentials, or live infrastructure.",
  "- This workflow is read-only: it does not merge PRs, create issues, modify settings, deploy, or change application data.",
  ""
);

await fs.mkdir("artifacts", { recursive: true });
await fs.writeFile("artifacts/workhub-autopilot-report.md", lines.join("\n"), "utf8");
console.log("Wrote artifacts/workhub-autopilot-report.md");
