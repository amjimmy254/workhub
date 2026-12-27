"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { founderOnly, registerPartnershipOutreach } = require("../partnership-outreach-routes");
const {
  validateOutreachDraft,
  outreachDeduplicationKey,
  transitionOutreachStatus
} = require("../partnership-outreach-policy");

const validDraft = {
  organizationName: "Example Learning Partner",
  organizationWebsite: "https://example.org/",
  country: "Kenya",
  category: "Education",
  contactName: "Partnerships Team",
  contactEmail: "PARTNERSHIPS@example.org",
  sourceUrl: "https://example.org/contact",
  subject: "WORKHUB learning partnership",
  body: "Hello, we would like to explore a practical learning partnership."
};
const recordId = "123e4567-e89b-42d3-a456-426614174000";

function response() {
  return {
    statusCode: 200, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    set(name, value) { this.headers[name] = value; return this; },
    json(body) { this.body = body; return body; }
  };
}
function harness({ poolQuery, txImpl } = {}) {
  const routes = {};
  const app = {
    get(path, ...handlers) { routes["GET " + path] = handlers.at(-1); },
    post(path, ...handlers) { routes["POST " + path] = handlers.at(-1); },
    patch(path, ...handlers) { routes["PATCH " + path] = handlers.at(-1); }
  };
  const pool = { query: poolQuery || (async () => ({ rows: [], rowCount: 0 })) };
  const tx = txImpl || (async fn => fn({ query: pool.query }));
  registerPartnershipOutreach(app, { pool, auth(){}, admin(){}, json: (res, body, status=200) => res.status(status).set("Cache-Control","no-store").json(body), tx });
  return routes;
}

test("founder-only guard rejects missing or non-founder identities without caching", () => {
  const old = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = "founder@workhub.co.ke";
  const denied = response();
  founderOnly({ user: { email: "admin@workhub.co.ke" } }, denied, () => "next");
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.headers["Cache-Control"], "no-store");
  assert.equal(denied.body.error, "Founder-only access.");
  assert.equal(founderOnly({ user: { email: "FOUNDER@workhub.co.ke" } }, response(), () => "next"), "next");
  if (old === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = old;
});

test("draft validation normalizes contact email and requires sourced HTTPS details", () => {
  const draft = validateOutreachDraft(validDraft);
  assert.equal(draft.contactEmail, "partnerships@example.org");
  assert.equal(draft.status, "draft_ready");
  assert.throws(() => validateOutreachDraft({ ...validDraft, sourceUrl: "http://example.org/contact" }), /HTTPS/);
  assert.throws(() => validateOutreachDraft({ ...validDraft, status: "sent_by_founder" }), /already sent/);
});

test("duplicate key is stable across email and organization casing", () => {
  const first = outreachDeduplicationKey(validDraft);
  const second = outreachDeduplicationKey({ ...validDraft, organizationName: "EXAMPLE LEARNING PARTNER", contactEmail: "partnerships@example.org" });
  assert.equal(first, second);
});

test("sent status requires explicit founder confirmation and valid transition", () => {
  assert.throws(() => transitionOutreachStatus("reviewed", "sent_by_founder", { role: "founder", confirmedByFounder: false }), /founder/);
  assert.equal(transitionOutreachStatus("reviewed", "sent_by_founder", { role: "founder", confirmedByFounder: true }), "sent_by_founder");
  assert.throws(() => transitionOutreachStatus("researched", "sent_by_founder", { role: "founder", confirmedByFounder: true }), /not allowed/);
});

test("events endpoint validates UUID and returns 404 for missing records", async () => {
  const route = harness({ poolQuery: async () => ({ rows: [], rowCount: 0 }) })["GET /api/owner/partnership-outreach/:id/events"];
  const bad = response();
  await route({ params: { id: "not-an-id" } }, bad);
  assert.equal(bad.statusCode, 400);
  const missing = response();
  await route({ params: { id: recordId } }, missing);
  assert.equal(missing.statusCode, 404);
});

test("status endpoint rejects malformed and missing IDs before changing state", async () => {
  let queries = 0;
  const route = harness({ poolQuery: async () => { queries++; return { rows: [], rowCount: 0 }; } })["PATCH /api/owner/partnership-outreach/:id/status"];
  const bad = response();
  await route({ params: { id: "bad" }, body: { status: "reviewed" } }, bad);
  assert.equal(bad.statusCode, 400);
  assert.equal(queries, 0);
  const missing = response();
  await route({ params: { id: recordId }, body: { status: "reviewed" } }, missing);
  assert.equal(missing.statusCode, 404);
});

test("status transaction rolls back if audit event insert fails", async () => {
  const calls = [];
  const tx = async fn => {
    const db = { query: async sql => { calls.push(sql); if (sql.startsWith("SELECT")) return { rowCount: 1, rows: [{ id: recordId, status: "reviewed" }] }; if (sql.startsWith("UPDATE")) return { rowCount: 1, rows: [] }; throw Object.assign(new Error("audit failed"), { code: "XX000" }); } };
    try { await fn(db); } catch (error) { calls.push("ROLLBACK"); throw error; }
  };
  const route = harness({ txImpl: tx })["PATCH /api/owner/partnership-outreach/:id/status"];
  const res = response();
  await route({ params: { id: recordId }, body: { status: "sent_by_founder", confirmedByFounder: true }, user: { id: recordId } }, res);
  assert.equal(res.statusCode, 503);
  assert.doesNotMatch(JSON.stringify(res.body), /audit failed/);
  assert.ok(calls.includes("ROLLBACK"));
});

test("create route writes the draft and audit event inside one transaction", async () => {
  const statements = [];
  const route = harness({ txImpl: async fn => fn({ query: async (sql) => { statements.push(sql); return { rows: [], rowCount: 1 }; } }) })["POST /api/owner/partnership-outreach"];
  const res = response();
  await route({ body: validDraft, user: { id: recordId } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(statements.length, 2);
  assert.match(statements[0], /INSERT INTO workhub_partnership_outreach/);
  assert.match(statements[1], /INSERT INTO workhub_partnership_outreach_events/);
  assert.match(res.body.message, /No message was sent/);
});


test("database errors return generic messages without exposing SQL details", async () => {
  const dbError = Object.assign(new Error("relation private_table does not exist; SQL: SELECT secret"), { code: "XX000" });
  const create = harness({ txImpl: async () => { throw dbError; } })["POST /api/owner/partnership-outreach"];
  const createRes = response();
  await create({ body: validDraft, user: { id: recordId } }, createRes);
  assert.equal(createRes.statusCode, 503);
  assert.doesNotMatch(JSON.stringify(createRes.body), /private_table|SELECT secret|relation/);

  const update = harness({ txImpl: async () => { throw dbError; } })["PATCH /api/owner/partnership-outreach/:id/status"];
  const updateRes = response();
  await update({ params: { id: recordId }, body: { status: "reviewed" }, user: { id: recordId } }, updateRes);
  assert.equal(updateRes.statusCode, 503);
  assert.doesNotMatch(JSON.stringify(updateRes.body), /private_table|SELECT secret|relation/);
});
