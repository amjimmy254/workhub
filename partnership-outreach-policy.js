"use strict";

const OUTREACH_STATUSES = Object.freeze([
  "researched",
  "draft_ready",
  "reviewed",
  "sent_by_founder",
  "replied",
  "follow_up_draft_ready",
  "closed",
  "do_not_contact"
]);

const TRANSITIONS = Object.freeze({
  researched: ["draft_ready", "do_not_contact"],
  draft_ready: ["reviewed", "researched", "do_not_contact"],
  reviewed: ["draft_ready", "sent_by_founder", "do_not_contact"],
  sent_by_founder: ["replied", "follow_up_draft_ready", "closed", "do_not_contact"],
  replied: ["follow_up_draft_ready", "closed", "do_not_contact"],
  follow_up_draft_ready: ["reviewed", "closed", "do_not_contact"],
  closed: ["researched"],
  do_not_contact: []
});

const MAX_LENGTHS = Object.freeze({
  organizationName: 160,
  contactName: 160,
  contactEmail: 254,
  category: 80,
  country: 100,
  subject: 180,
  body: 12000
});

function cleanText(value, field, required = false) {
  const text = String(value ?? "").trim();
  if (required && !text) throw new Error(field + " is required.");
  if (text.length > (MAX_LENGTHS[field] || 2000)) {
    throw new Error(field + " is too long.");
  }
  return text;
}

function safeHttpsUrl(value, field, required = false) {
  const raw = String(value ?? "").trim();
  if (!raw) {
    if (required) throw new Error(field + " is required.");
    return "";
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(field + " must be a valid HTTPS URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error(field + " must be a public HTTPS URL without credentials.");
  }
  return url.toString();
}

function normalizeEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(email)) {
    throw new Error("Enter a valid published business email address.");
  }
  return email;
}

function validateOutreachDraft(input = {}) {
  const draft = {
    organizationName: cleanText(input.organizationName, "organizationName", true),
    organizationWebsite: safeHttpsUrl(input.organizationWebsite, "organizationWebsite", true),
    country: cleanText(input.country, "country"),
    category: cleanText(input.category, "category", true),
    contactName: cleanText(input.contactName, "contactName"),
    contactEmail: normalizeEmail(input.contactEmail),
    sourceUrl: safeHttpsUrl(input.sourceUrl, "sourceUrl", true),
    subject: cleanText(input.subject, "subject", true),
    body: cleanText(input.body, "body", true),
    status: input.status || "draft_ready"
  };
  if (!OUTREACH_STATUSES.includes(draft.status)) {
    throw new Error("Unknown partnership outreach status.");
  }
  if (draft.status === "sent_by_founder") {
    throw new Error("A new draft cannot be created as already sent.");
  }
  return Object.freeze(draft);
}

function outreachDeduplicationKey(input = {}) {
  const email = normalizeEmail(input.contactEmail);
  const organization = cleanText(input.organizationName, "organizationName", true)
    .toLocaleLowerCase("en");
  const subject = cleanText(input.subject, "subject").toLocaleLowerCase("en");
  return [organization, email, subject].join("|");
}

function transitionOutreachStatus(currentStatus, nextStatus, actor = {}) {
  if (!OUTREACH_STATUSES.includes(currentStatus) || !OUTREACH_STATUSES.includes(nextStatus)) {
    throw new Error("Unknown partnership outreach status.");
  }
  if (!TRANSITIONS[currentStatus].includes(nextStatus)) {
    throw new Error("This partnership outreach status transition is not allowed.");
  }
  if (nextStatus === "sent_by_founder" &&
      (actor.role !== "founder" || actor.confirmedByFounder !== true)) {
    throw new Error("Only the founder can confirm that an email was sent personally.");
  }
  return nextStatus;
}

function assertExternalSendingDisabled() {
  throw new Error("External partnership email sending is disabled. The founder must send every message personally.");
}

module.exports = {
  OUTREACH_STATUSES,
  validateOutreachDraft,
  outreachDeduplicationKey,
  transitionOutreachStatus,
  assertExternalSendingDisabled
};
