"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { founderOnly } = require("../partnership-outreach-routes");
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

test("founder-only guard rejects missing or non-founder identities", () => {
  const old = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = "founder@workhub.co.ke";
  const responses = [];
  const res = {
    status(code) { responses.push(code); return this; },
    set(name, value) { responses.push([name, value]); return this; },
    json(body) { responses.push(body); return body; }
  };
  const denied = founderOnly({ user: { email: "admin@workhub.co.ke" } }, res, () => "next");
  assert.deepEqual(denied, { error: "Founder-only access." });
  assert.deepEqual(responses[0], 403);
  assert.deepEqual(responses[1], ["Cache-Control", "no-store"]);
  assert.equal(founderOnly({ user: { email: "FOUNDER@workhub.co.ke" } }, { status(){return this;}, set(){return this;}, json(){return null;} }, () => "next"), "next");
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
