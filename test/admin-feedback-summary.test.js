"use strict";

const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

const routes = fs.readFileSync("workspace-routes.js", "utf8");
const dashboard = fs.readFileSync("public/owner/admin-workspace.js", "utf8");

test("feedback summary endpoint is restricted to authenticated admins", () => {
  assert.match(routes, /app\.get\("\/api\/admin\/feedback-summary",auth,admin/);
});

test("feedback summary returns aggregate counts without member identities or message bodies", () => {
  const start = routes.indexOf('app.get("/api/admin/feedback-summary"');
  const end = routes.indexOf("\n  });", start);
  assert.ok(start >= 0 && end > start);
  const endpoint = routes.slice(start, end);
  assert.match(endpoint, /opened_last_30_days/);
  assert.match(endpoint, /GROUP BY category/);
  assert.match(endpoint, /date_trunc\('week'/);
  assert.doesNotMatch(endpoint, /member_name|member_email|sender_member_id|support_ticket_messages|SELECT .*message/i);
});

test("admin settings displays feedback trends and loads them when opened", () => {
  assert.match(dashboard, /Feedback &amp; support pulse/);
  assert.match(dashboard, /api\/admin\/feedback-summary/);
  assert.match(dashboard, /loadFeedbackSummary\(\)/);
  assert.match(dashboard, /if\(n===7\)\{loadTickets\(\);loadFeedbackSummary\(\);loadAudit\(\);loadHealth\(\);\}/);
  assert.match(dashboard, /not a representative survey of all members/);
});


test("founder admin workspace uses WORKHUB brand tokens and responsive dashboard layout", () => {
  const adminUi = fs.readFileSync("public/owner/admin-workspace.js", "utf8");
  const adminPage = fs.readFileSync("public/owner/index.html", "utf8");
  assert.match(adminUi, /Founder workspace visual system/);
  assert.match(adminUi, /--aw-navy:#102B50/);
  assert.match(adminUi, /--aw-orange:#F47735/);
  assert.match(adminUi, /@media\(max-width:760px\)/);
  assert.match(adminUi, /overflow-x:auto/);
  assert.match(adminPage, /workhub-admin-login-design/);
  assert.match(adminPage, /Authorised administrators only/);
});
