"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  OUTREACH_STATUSES,
  validateOutreachDraft,
  outreachDeduplicationKey,
  transitionOutreachStatus,
  assertExternalSendingDisabled
} = require("../partnership-outreach-policy");

const validDraft = {
  organizationName: "Example Learning Foundation",
  organizationWebsite: "https://example.org/",
  country: "Kenya",
  category: "digital-skills",
  contactName: "Partnerships Team",
  contactEmail: "PARTNERSHIPS@example.org",
  sourceUrl: "https://example.org/contact",
  subject: "WORKHUB learning partnership",
  body: "Hello, we would like to explore a learning partnership."
};

test("outreach statuses are explicit and do not include an automated sending state", () => {
  assert.deepEqual(OUTREACH_STATUSES, [
    "researched", "draft_ready", "reviewed", "sent_by_founder",
    "replied", "follow_up_draft_ready", "closed", "do_not_contact"
  ]);
  assert.equal(OUTREACH_STATUSES.includes("sending"), false);
  assert.equal(OUTREACH_STATUSES.includes("sent_automatically"), false);
});

test("validates and normalizes a source-backed founder email draft", () => {
  const draft = validateOutreachDraft(validDraft);
  assert.equal(draft.contactEmail, "partnerships@example.org");
  assert.equal(draft.status, "draft_ready");
  assert.equal(draft.sourceUrl, "https://example.org/contact");
  assert.ok(Object.isFrozen(draft));
});

test("requires a verified source URL and public HTTPS organization website", () => {
  assert.throws(() => validateOutreachDraft({ ...validDraft, sourceUrl: "" }), /sourceUrl is required/);
  assert.throws(() => validateOutreachDraft({ ...validDraft, organizationWebsite: "http://example.org" }), /public HTTPS URL/);
  assert.throws(() => validateOutreachDraft({ ...validDraft, sourceUrl: "javascript:alert(1)" }), /public HTTPS URL/);
});

test("rejects malformed contact email and oversized draft content", () => {
  assert.throws(() => validateOutreachDraft({ ...validDraft, contactEmail: "not-an-email" }), /valid published business email/);
  assert.throws(() => validateOutreachDraft({ ...validDraft, body: "x".repeat(12001) }), /body is too long/);
});

test("prevents a draft from being created with a sent status", () => {
  assert.throws(() => validateOutreachDraft({ ...validDraft, status: "sent_by_founder" }), /cannot be created as already sent/);
});

test("deduplication key ignores email case and surrounding whitespace", () => {
  const first = outreachDeduplicationKey(validDraft);
  const second = outreachDeduplicationKey({
    ...validDraft,
    organizationName: " example learning foundation ",
    contactEmail: " partnerships@EXAMPLE.org "
  });
  assert.equal(first, second);
});

test("only founder confirmation can record a personally sent email", () => {
  assert.equal(transitionOutreachStatus("reviewed", "sent_by_founder", {
    role: "founder", confirmedByFounder: true
  }), "sent_by_founder");
  assert.throws(() => transitionOutreachStatus("reviewed", "sent_by_founder", {
    role: "admin", confirmedByFounder: true
  }), /Only the founder/);
  assert.throws(() => transitionOutreachStatus("reviewed", "sent_by_founder", {
    role: "founder", confirmedByFounder: false
  }), /Only the founder/);
});

test("blocks invalid and terminal do-not-contact transitions", () => {
  assert.throws(() => transitionOutreachStatus("draft_ready", "replied", { role: "founder" }), /not allowed/);
  assert.throws(() => transitionOutreachStatus("do_not_contact", "draft_ready", { role: "founder" }), /not allowed/);
});

test("external email sending remains disabled regardless of caller", () => {
  assert.throws(() => assertExternalSendingDisabled(), /founder must send every message personally/);
});
