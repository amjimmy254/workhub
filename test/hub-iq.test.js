const test = require("node:test");
const assert = require("node:assert/strict");
const {
  answerMember,
  answerAdmin,
  registerHubIq,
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


test("HUB IQ chat stores a successful exchange and returns the remaining allowance", async () => {
  const routes = {};
  const app = {
    get: (path, ...handlers) => { routes["GET " + path] = handlers[handlers.length - 1]; },
    post: (path, ...handlers) => { routes["POST " + path] = handlers[handlers.length - 1]; }
  };
  const statements = [];
  const client = { query: async (sql) => {
    statements.push(sql);
    if (sql.includes("COUNT(*)::int AS used")) return { rows: [{ used: 0 }] };
    return { rows: [] };
  } };
  registerHubIq(app, {
    pool: { query: async () => ({ rows: [] }) },
    auth: (_req, _res, next) => next(),
    json: (res, data, status = 200) => res.status(status).json(data),
    tx: async fn => fn(client)
  });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await routes["POST /api/hub-iq/chat"]({ body: { message: "hello" }, user: { id: "member-1", role: "member" } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.data.remaining, 19);
  assert.equal(statements.filter(sql => sql.includes("INSERT INTO hub_iq_messages")).length, 2);
  assert.ok(statements.some(sql => sql.includes("pg_advisory_xact_lock")));
});

test("HUB IQ rejects messages after the member daily limit without saving them", async () => {
  const routes = {};
  const app = {
    get: (path, ...handlers) => { routes["GET " + path] = handlers[handlers.length - 1]; },
    post: (path, ...handlers) => { routes["POST " + path] = handlers[handlers.length - 1]; }
  };
  const statements = [];
  const client = { query: async sql => {
    statements.push(sql);
    if (sql.includes("COUNT(*)::int AS used")) return { rows: [{ used: 20 }] };
    return { rows: [] };
  } };
  registerHubIq(app, {
    pool: { query: async () => ({ rows: [] }) },
    auth: (_req, _res, next) => next(),
    json: (res, data, status = 200) => res.status(status).json(data),
    tx: async fn => fn(client)
  });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await routes["POST /api/hub-iq/chat"]({ body: { message: "hello" }, user: { id: "member-1", role: "member" } }, res);
  assert.equal(res.code, 429);
  assert.equal(res.data.remaining, 0);
  assert.equal(statements.filter(sql => sql.includes("INSERT INTO hub_iq_messages")).length, 0);
});


test("HUB IQ earnings coach uses the signed-in member's submission statistics", async () => {
  const pool = { query: async () => ({ rows: [{ approved: 4, awaiting_review: 1, total: 5 }] }) };
  const result = await answerMember("How can I earn more?", { id: "member-1" }, pool);
  assert.equal(result.intent, "earnings_coach");
  assert.match(result.answer, /Approval rate so far: 80%/);
  assert.match(result.answer, /rewards are not guaranteed/i);
});

test("HUB IQ prepares an unsaved task draft using the requested category and difficulty", async () => {
  const result = await answerAdmin("Create an intermediate data entry task", { query: async () => ({ rows: [] }) });
  assert.equal(result.intent, "admin_task_creation");
  assert.match(result.answer, /NOT SAVED/);
  assert.match(result.answer, /Department: Data Operations/);
  assert.match(result.answer, /Suggested difficulty: intermediate/);
  assert.match(result.answer, /Reward per approved worker: \[Admin must set this.\]/);
});

test("HUB IQ submission check validates only formatting and records the exchange", async () => {
  const routes = {};
  const app = {
    get: (path, ...handlers) => { routes["GET " + path] = handlers[handlers.length - 1]; },
    post: (path, ...handlers) => { routes["POST " + path] = handlers[handlers.length - 1]; }
  };
  const statements = [];
  const client = { query: async (sql) => {
    statements.push(sql);
    if (sql.includes("COUNT(*)::int AS used")) return { rows: [{ used: 0 }] };
    if (sql.includes("SELECT t.title,t.instructions")) return { rowCount: 1, rows: [{ title: "Research task", instructions: { acceptanceCriteria: "Use two reliable sources." } }] };
    return { rows: [] };
  } };
  registerHubIq(app, {
    pool: { query: async () => ({ rows: [] }) },
    auth: (_req, _res, next) => next(),
    json: (res, data, status = 200) => res.status(status).json(data),
    tx: async fn => fn(client)
  });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await routes["POST /api/hub-iq/submission-check"]({
    body: { taskId: "123e4567-e89b-12d3-a456-426614174000", content: "This is a complete example submission.", evidenceUrl: "https://example.com/proof" },
    user: { id: "member-1", role: "member" }
  }, res);
  assert.equal(res.code, 200);
  assert.equal(res.data.ready, true);
  assert.match(res.data.answer, /formatting and completeness check only/i);
  assert.equal(statements.filter(sql => sql.includes("INSERT INTO hub_iq_messages")).length, 2);
});


test("HUB IQ history displays each question before its answer when transaction timestamps match", async () => {
  const routes = {};
  const app = {
    get: (path, ...handlers) => { routes["GET " + path] = handlers[handlers.length - 1]; },
    post: () => {}
  };
  let historySql = "";
  registerHubIq(app, {
    pool: { query: async sql => {
      if (sql.includes("SELECT id,role,message,intent,created_at")) {
        historySql = sql;
        return { rows: [
          { role: "assistant", message: "Here is the answer.", intent: "general" },
          { role: "user", message: "My question?", intent: "general" }
        ] };
      }
      return { rows: [{ used: 1 }] };
    } },
    auth: (_req, _res, next) => next(),
    json: (res, data, status = 200) => res.status(status).json(data),
    tx: async fn => fn({ query: async () => ({ rows: [] }) })
  });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await routes["GET /api/hub-iq/history"]({ user: { id: "member-1", role: "member" } }, res);
  assert.match(historySql, /ORDER BY created_at DESC, CASE role WHEN \$2 THEN 1 ELSE 0 END DESC/);
  assert.deepEqual(res.data.messages.map(message => message.role), ["user", "assistant"]);
  assert.equal(res.data.messages[0].message, "My question?");
  assert.equal(res.data.messages[1].message, "Here is the answer.");
});

test("HUB IQ recognises common misspellings and alternative task wording", () => {
  assert.match(normalise("I need to know my earnngs and widrawal"), /earnings.*withdrawal/);
  assert.match(normalise("show me available gigs"), /task/);
  assert.match(normalise("I cannot log in"), /login/);
});


test("HUB IQ responds conversationally to greetings for members and admins", async () => {
  const pool = { query: async () => ({ rows: [] }) };
  for (const phrase of ["Hi", "Good morning", "How are you?", "Niaje"]) {
    const member = await answerMember(phrase, { id: "member-1" }, pool);
    assert.equal(member.intent, "greeting");
    assert.match(member.answer, /how can i help/i);
    const admin = await answerAdmin(phrase, pool);
    assert.equal(admin.intent, "greeting");
  }
});

test("HUB IQ history only returns messages from the last 20 minutes", async () => {
  const routes = {};
  const app = { get: (path, ...handlers) => { routes["GET " + path] = handlers[handlers.length - 1]; }, post: () => {} };
  let historySql = "";
  registerHubIq(app, {
    pool: { query: async sql => {
      if (sql.includes("SELECT id,role,message,intent,created_at")) { historySql = sql; return { rows: [] }; }
      return { rows: [{ used: 2 }] };
    } },
    auth: (_req, _res, next) => next(),
    json: (res, data, status = 200) => res.status(status).json(data),
    tx: async fn => fn({ query: async () => ({ rows: [] }) })
  });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await routes["GET /api/hub-iq/history"]({ user: { id: "member-1", role: "member" } }, res);
  assert.match(historySql, /created_at >= now\(\) - interval '20 minutes'/);
  assert.equal(res.data.messages.length, 0);
  assert.equal(res.data.used, 2);
});
