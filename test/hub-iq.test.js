const test = require("node:test");
const assert = require("node:assert/strict");
const {
  answerMember,
  answerAdmin,
  normalise,
  DEFAULT_MEMBER_DAILY_LIMIT,
  DEFAULT_ADMIN_DAILY_LIMIT
} = require("../hub-iq-routes");

test("HUB IQ uses a bounded rule-based question normaliser", () => {
  assert.equal(normalise("  HELLO, WorkHub!  "), "hello workhub");
});

test("HUB IQ explains its role without claiming to be a generative model", async () => {
  const result = await answerMember("What can you do?", { id: "member-1" }, { query: async () => ({ rows: [] }) });
  assert.equal(result.intent, "about");
  assert.match(result.answer, /free rule-based assistant/i);
});

test("HUB IQ reads only the signed-in member's supplied earnings snapshot", async () => {
  const result = await answerMember("How much have I earned?", {
    id: "member-1",
    earnings_balance: "125",
    pending_earnings: "30",
    lifetime_earned: "400"
  }, { query: async () => ({ rows: [] }) });
  assert.equal(result.intent, "earnings");
  assert.match(result.answer, /KSh 125/);
  assert.match(result.answer, /KSh 30/);
  assert.match(result.answer, /KSh 400/);
});

test("HUB IQ recommends only tasks returned as open by the database", async () => {
  const pool = { query: async () => ({ rowCount: 1, rows: [
    { id: "task-1", title: "Verify a public directory", department: "Research", difficulty: "Basic", reward_amount: "50", capacity: 5, claimed_count: 2 }
  ] }) };
  const result = await answerMember("What tasks can I do?", { id: "member-1" }, pool);
  assert.equal(result.intent, "task_finder");
  assert.match(result.answer, /Verify a public directory/);
  assert.match(result.answer, /3 places left/);
});

test("HUB IQ admits when a question is outside its rules", async () => {
  const result = await answerMember("Can you predict tomorrow's lottery?", { id: "member-1" }, { query: async () => ({ rows: [] }) });
  assert.equal(result.intent, "unknown");
  assert.match(result.answer, /don't have a verified rule/i);
});

test("HUB IQ admin reports are read-only", async () => {
  const pool = { query: async () => ({ rows: [{ draft_tasks: 2, published_tasks: 7, pending_submissions: 3 }] }) };
  const result = await answerAdmin("How many submissions are pending?", pool);
  assert.equal(result.intent, "admin_tasks");
  assert.match(result.answer, /read-only/i);
  assert.match(result.answer, /submissions awaiting review: 3/i);
});

test("HUB IQ daily limits are finite and role-specific", () => {
  assert.equal(DEFAULT_MEMBER_DAILY_LIMIT, 20);
  assert.equal(DEFAULT_ADMIN_DAILY_LIMIT, 100);
});
