"use strict";

const REQUIRED_TEXT_FIELDS = ["problem", "outcome", "scope", "validation"];
const AMBER_TERMS = /\b(auth(?:entication|orization)?|privacy|personal data|member data|database|migration|schema|provider|callback|reward|eligibility|membership|wallet|ledger|payment|withdrawal|payout|legal|production config(?:uration)?)\b/i;
const RED_TERMS = /\b(move money|transfer funds|create funds|refund|withdraw funds|change balance|edit ledger|payout approval|approve payment|payment credential|payout destination|disable security|bypass security|bypass provider review|expose secrets?|production data mutation|modify production data)\b/i;

function evaluateAgentTask(task) {
  if (!task || typeof task !== "object") return { decision: "BLOCKED", reason: "Task payload is missing or invalid." };
  if (task.repository !== "amjimmy254/workhub") {
    return { decision: "BLOCKED", reason: "Task repository must be exactly amjimmy254/workhub." };
  }

  const missing = REQUIRED_TEXT_FIELDS.filter((field) => typeof task[field] !== "string" || !task[field].trim());
  if (missing.length) return { decision: "BLOCKED", reason: `Required fields missing: ${missing.join(", ")}.` };

  const text = REQUIRED_TEXT_FIELDS.map((field) => task[field]).join("\n");
  if (RED_TERMS.test(text) || task.risk === "Red") {
    return { decision: "PROHIBITED", reason: "Red-risk work must not be executed by Autopilot." };
  }
  if (task.risk === "Amber" || AMBER_TERMS.test(text)) {
    return { decision: "OWNER_APPROVAL_REQUIRED", reason: "Amber-risk work may be prepared for review but not merged or applied to production without owner approval." };
  }
  if (task.risk !== "Green") {
    return { decision: "BLOCKED", reason: "An explicit recognised risk category is required." };
  }
  if (task.safetyConfirmed !== true) {
    return { decision: "BLOCKED", reason: "All task safety confirmations must be explicitly satisfied." };
  }
  return { decision: "GREEN_CANDIDATE", reason: "Eligible for isolated implementation and PR checks only; this is not merge or deployment approval." };
}

module.exports = { evaluateAgentTask };
