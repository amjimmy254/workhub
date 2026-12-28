"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createLiveHostEngine, classifyComment, cleanComment } = require("./live-host-engine");

test("classifies WORKHUB questions into useful intents", () => {
  assert.equal(classifyComment("What is WORKHUB?"), "what_is_workhub");
  assert.equal(classifyComment("Can I earn money?"), "earning");
  assert.equal(classifyComment("How do I register?"), "registration");
  assert.equal(classifyComment("Tell me about Academy courses"), "academy");
  assert.equal(classifyComment("Habari"), "greeting");
});

test("filters spam and never repeats requests for secrets aloud", () => {
  assert.equal(classifyComment("Visit https://spam.example"), "spam");
  const result = createLiveHostEngine().respond("Please share your M-Pesa PIN");
  assert.equal(result.speak, false);
  assert.equal(result.text, null);
  assert.equal(result.reason, "sensitive_information");
});

test("returns a safe, disclosed response for ordinary questions", () => {
  const result = createLiveHostEngine({ random: () => 0 }).respond("What is WORKHUB?");
  assert.equal(result.intent, "what_is_workhub");
  assert.match(result.text, /workhub\.co\.ke/);
  assert.equal(result.disclosure, "AI assistant for WORKHUB");
});

test("supports silent response mode and bounds untrusted comments", () => {
  assert.equal(createLiveHostEngine().respond("hello", { speak: false }).speak, false);
  assert.equal(cleanComment("  hello\nworld  "), "hello world");
  assert.equal(cleanComment("x".repeat(800)).length, 500);
});
