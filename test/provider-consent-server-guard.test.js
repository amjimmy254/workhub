"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerProviders } = require("../provider-routes");

function captureCpagripLaunch() {
  let handler;
  const app = {
    get() {},
    post(path, ...handlers) {
      if (path === "/api/my/cpagrip-wall") handler = handlers[handlers.length - 1];
    }
  };
  registerProviders(app, {
    pool: { query: async () => { throw new Error("database should not be reached"); } },
    auth: (_req, _res, next) => next(),
    admin: (_req, _res, next) => next(),
    tx: async fn => fn({ query: async () => ({ rows: [], rowCount: 0 }) }),
    json: (res, data, status = 200) => ({ status, data }),
    ledger: {},
    id: () => "test"
  });
  assert.equal(typeof handler, "function");
  return handler;
}

test("CPAGrip launch rejects missing consent before touching the database", async () => {
  const handler = captureCpagripLaunch();
  const result = await handler({ body: {}, user: { id: "11111111-1111-4111-8111-111111111111" } }, {});
  assert.equal(result.status, 400);
  assert.match(result.data.error, /provide consent/i);
});

test("CPAGrip launch rejects false consent before touching the database", async () => {
  const handler = captureCpagripLaunch();
  const result = await handler({ body: { consentAccepted: false }, user: { id: "11111111-1111-4111-8111-111111111111" } }, {});
  assert.equal(result.status, 400);
  assert.match(result.data.error, /provide consent/i);
});
