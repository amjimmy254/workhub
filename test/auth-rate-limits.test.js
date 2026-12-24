"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createAuthRateLimiters } = require("../auth-rate-limits");

async function withServer(app, t) {
  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise(resolve => server.close(resolve));
  });
  return "http://127.0.0.1:" + server.address().port;
}

test("authentication rate limits return 429 after the configured limit", async t => {
  const app = express();
  const limiters = createAuthRateLimiters({ login: { windowMs: 60_000, limit: 2 } });
  app.post("/login", limiters.login, (req, res) => res.json({ ok: true }));
  const base = await withServer(app, t);
  const request = () => fetch(base + "/login", { method: "POST" });
  assert.equal((await request()).status, 200);
  assert.equal((await request()).status, 200);
  const blocked = await request();
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers.get("retry-after"));
  assert.match((await blocked.json()).error, /Too many sign-in attempts/i);
});

test("registration and login use separate rate-limit buckets", async t => {
  const app = express();
  const limiters = createAuthRateLimiters({
    register: { windowMs: 60_000, limit: 1 },
    login: { windowMs: 60_000, limit: 1 }
  });
  app.post("/register", limiters.register, (req, res) => res.json({ ok: true }));
  app.post("/login", limiters.login, (req, res) => res.json({ ok: true }));
  const base = await withServer(app, t);
  const post = path => fetch(base + path, { method: "POST" });
  assert.equal((await post("/register")).status, 200);
  assert.equal((await post("/register")).status, 429);
  assert.equal((await post("/login")).status, 200);
});
