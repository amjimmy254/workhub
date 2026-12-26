"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateTaskManifest } = require("../../scripts/autopilot/manifest-validator");

const task = {
  repository: "amjimmy254/workhub",
  risk: "Green",
  problem: "Improve the public help page headings.",
  outcome: "Headings are clear and correctly ordered.",
  scope: "Public help-page copy only.",
  validation: "Run focused tests and inspect the page.",
  safetyConfirmed: true,
};

function manifest(paths = ["public/help.html"]) {
  return { schemaVersion: 1, repository: "amjimmy254/workhub", task, paths };
}

test("accepts a bounded Green manifest as a dry-run plan only", () => {
  assert.deepEqual(validateTaskManifest(manifest()), {
    valid: true,
    mode: "DRY_RUN",
    decision: "GREEN_CANDIDATE",
    paths: ["public/help.html"],
    execution: false,
    merge: false,
    deployment: false,
    reason: "Manifest is structurally valid for planning only. No files were read, changed, executed, merged, or deployed.",
  });
});

test("fails closed for invalid manifest shape, schema, repository, or policy", () => {
  assert.equal(validateTaskManifest(null).valid, false);
  assert.equal(validateTaskManifest({ ...manifest(), schemaVersion: 2 }).valid, false);
  assert.equal(validateTaskManifest({ ...manifest(), repository: "amjimmy254/aurevex" }).valid, false);
  assert.equal(validateTaskManifest({ ...manifest(), task: { ...task, risk: "Amber" } }).decision, "OWNER_APPROVAL_REQUIRED");
  assert.equal(validateTaskManifest({ ...manifest(), task: { ...task, safetyConfirmed: false } }).valid, false);
});

test("rejects absolute, traversal, Windows, empty, and duplicate paths", () => {
  for (const path of ["/etc/passwd", "../server.js", "public/../server.js", "C:/temp/file.js", "public\\help.html", "public//help.html", ""]) {
    assert.equal(validateTaskManifest(manifest([path])).valid, false, path);
  }
  assert.equal(validateTaskManifest(manifest(["public/help.html", "public/help.html"])).valid, false);
});

test("rejects sensitive and production-critical paths", () => {
  for (const path of [
    "server.js",
    "public/index.html",
    ".env",
    ".github/workflows/agent.yml",
    "scripts/auth/session.js",
    "routes/wallet.js",
    "migrations/001.sql",
    "services/provider/callback.js",
    "config/production.json",
    ".github/actions/deploy/action.yml",
    "public/join.html",
    "public/signup.html",
    "package.json",
    "scripts/admin/users.js",
  ]) {
    assert.equal(validateTaskManifest(manifest([path])).valid, false, path);
  }
});

test("limits the plan to ten unique paths", () => {
  assert.equal(validateTaskManifest(manifest(Array.from({ length: 10 }, (_, i) => `public/page-${i}.html`))).valid, true);
  assert.equal(validateTaskManifest(manifest(Array.from({ length: 11 }, (_, i) => `public/page-${i}.html`))).valid, false);
});
