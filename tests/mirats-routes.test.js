const test = require("node:test");
const assert = require("node:assert/strict");
const { MIRATS_STATUS_CODES, miratsConfigStatus } = require("../mirats-routes");

const validEnv = {
  WORKHUB_MIRATS_APPROVED: "true",
  WORKHUB_MIRATS_ENABLED: "true",
  MIRATS_REDIRECT_BASE_URL: "https://app.miratsquanto.com/project/example",
  MIRATS_REDIRECT_SECRET: "test-secret-not-real",
  MIRATS_SURVEY_LAUNCH_URL: "https://surveys.example.test/launch"
};

test("Mirats status codes match the provider's documented outcomes", () => {
  assert.deepEqual(MIRATS_STATUS_CODES, {
    complete: 10,
    terminate: 20,
    qualityTerminate: 30,
    quotaFull: 40
  });
});

test("Mirats remains unavailable by default", () => {
  const status = miratsConfigStatus({});
  assert.equal(status.status, "pending_approval");
  assert.equal(status.ready, false);
  assert.equal(status.canLaunch, false);
  assert.equal(status.approved, false);
  assert.equal(status.enabled, false);
});

test("approval alone does not enable Mirats without required configuration", () => {
  const status = miratsConfigStatus({ WORKHUB_MIRATS_APPROVED: "true" });
  assert.equal(status.status, "configuration_required");
  assert.equal(status.ready, false);
  assert.equal(status.canLaunch, false);
  assert.ok(status.missing.includes("MIRATS_REDIRECT_SECRET"));
  assert.ok(status.missing.includes("MIRATS_SURVEY_LAUNCH_URL"));
});

test("rejects non-HTTPS or non-Mirats redirect hosts", () => {
  const status = miratsConfigStatus({
    ...validEnv,
    MIRATS_REDIRECT_BASE_URL: "https://evil.example/project"
  });
  assert.equal(status.ready, false);
  assert.ok(status.missing.includes("MIRATS_REDIRECT_BASE_URL"));
});

test("complete-looking configuration still cannot launch before revenue verification exists", () => {
  const status = miratsConfigStatus(validEnv);
  assert.equal(status.status, "configured");
  assert.equal(status.ready, true);
  assert.equal(status.canLaunch, false);
  assert.match(status.message, /revenue-verification flow/i);
});
