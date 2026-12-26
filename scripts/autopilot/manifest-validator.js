"use strict";

const { evaluateAgentTask } = require("./task-policy");

const MAX_FILES = 10;
const PROTECTED_PATH = /(^|\/)(?:\.env(?:\..*)?|\.github|migrations?|database|db|secrets?|auth(?:entication|orization)?|accounts?|members?|wallet|ledger|payments?|withdrawals?|payouts?|providers?|callbacks?|config(?:uration)?|admin)(?:\/|(?:\.[^\/]*)?$)|(^|\/)(?:server\.js|package(?:-lock)?\.json|public\/(?:index|join|login|signup)\.html)$/i;

function validateTaskManifest(manifest) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return { valid: false, mode: "DRY_RUN", reason: "Manifest must be an object." };
  }
  if (manifest.schemaVersion !== 1) {
    return { valid: false, mode: "DRY_RUN", reason: "schemaVersion must be 1." };
  }
  if (manifest.repository !== "amjimmy254/workhub") {
    return { valid: false, mode: "DRY_RUN", reason: "Manifest repository must be exactly amjimmy254/workhub." };
  }

  const policy = evaluateAgentTask(manifest.task);
  if (policy.decision !== "GREEN_CANDIDATE") {
    return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: policy.reason };
  }

  if (!Array.isArray(manifest.paths) || manifest.paths.length < 1 || manifest.paths.length > MAX_FILES) {
    return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: `paths must contain between 1 and ${MAX_FILES} files.` };
  }

  const seen = new Set();
  for (const candidate of manifest.paths) {
    if (typeof candidate !== "string" || !candidate.trim()) {
      return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: "Every path must be a non-empty string." };
    }
    const path = candidate.trim();
    if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.includes("\\") || path.includes("\0") ||
        path.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) {
      return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: `Unsafe repository-relative path: ${path}.` };
    }
    if (PROTECTED_PATH.test(path)) {
      return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: `Protected path is outside the Green manifest allowlist: ${path}.` };
    }
    if (seen.has(path)) {
      return { valid: false, mode: "DRY_RUN", decision: policy.decision, reason: `Duplicate path: ${path}.` };
    }
    seen.add(path);
  }

  return {
    valid: true,
    mode: "DRY_RUN",
    decision: policy.decision,
    paths: [...seen],
    execution: false,
    merge: false,
    deployment: false,
    reason: "Manifest is structurally valid for planning only. No files were read, changed, executed, merged, or deployed.",
  };
}

module.exports = { validateTaskManifest };
