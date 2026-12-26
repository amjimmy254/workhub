"use strict";

const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

const workflow = fs.readFileSync(".github/workflows/workhub-hourly.yml", "utf8");

test("hourly scheduler defaults to the canonical WORKHUB production URL", () => {
  assert.equal(
    (workflow.match(/vars\.WORKHUB_PUBLIC_URL \|\| 'https:\/\/workhub\.co\.ke'/g) || []).length,
    4
  );
  assert.doesNotMatch(workflow, /Missing repository variable WORKHUB_PUBLIC_URL/);
});

test("hourly scheduler continues to require the cron secret", () => {
  assert.match(workflow, /secrets\.WORKHUB_CRON_SECRET/);
  assert.match(workflow, /Missing repository secret WORKHUB_CRON_SECRET/);
  assert.match(workflow, /x-workhub-cron-secret: \$WORKHUB_CRON_SECRET/);
});

test("hourly scheduler enforces the account inactivity lifecycle", () => {
  assert.ok(workflow.includes("/api/internal/account-lifecycle/run"));
  assert.ok(workflow.includes("x-workhub-cron-secret: $WORKHUB_CRON_SECRET"));
});

test("account lifecycle sends inactivity and deletion warning emails", () => {
  const server = fs.readFileSync("server.js", "utf8");
  assert.match(server, /inactivity_warning_sent_at IS NULL/);
  assert.match(server, /interval '50 days'/);
  assert.match(server, /interval '60 days'/);
  assert.match(server, /deletion_warning_sent_at IS NULL/);
  assert.match(server, /interval '7 days'/);
  assert.match(server, /api\.resend\.com\/emails/);
  assert.match(server, /warningsSent/);
});

test("account activity resets the inactivity warning cycle", () => {
  const server = fs.readFileSync("server.js", "utf8");
  assert.match(server, /last_activity_at=now\(\),inactivity_warning_sent_at=NULL/);
  assert.match(server, /inactivity_warning_sent_at=NULL,deletion_warning_sent_at=NULL/);
});
