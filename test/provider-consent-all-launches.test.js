"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { registerProviders } = require("../provider-routes");
const { registerRapidReach } = require("../rapidoreach-routes");
const { registerTheoremReach } = require("../theoremreach-routes");

const memberId = "11111111-1111-4111-8111-111111111111";
const json = (res, data, status = 200) => ({ status, data });

function providerHandlers() {
  const handlers = {};
  const app = {
    get(path, ...stack) { handlers["GET " + path] = stack[stack.length - 1]; },
    post(path, ...stack) { handlers["POST " + path] = stack[stack.length - 1]; }
  };
  registerProviders(app, {
    pool: { query: async () => { throw new Error("database must not be touched"); } },
    auth: (_req, _res, next) => next(),
    admin: (_req, _res, next) => next(),
    tx: async fn => fn({ query: async () => { throw new Error("transaction must not start"); } }),
    json, ledger: {}, id: () => "test"
  });
  return handlers;
}

function partnerHandlers(register) {
  const handlers = {};
  const app = {
    get(path, ...stack) { handlers["GET " + path] = stack[stack.length - 1]; },
    post(path, ...stack) { handlers["POST " + path] = stack[stack.length - 1]; }
  };
  register(app, {
    pool: { query: async () => { throw new Error("database must not be touched"); } },
    tx: async fn => fn({ query: async () => { throw new Error("transaction must not start"); } }),
    auth: (_req, _res, next) => next(),
    ledger: async () => {}
  });
  return handlers;
}

const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(data) { return { status: this.statusCode, data }; },
  set() { return this; }
});

test("BitLabs, Monlix and PubScale launches reject missing or false consent before database access", async () => {
  const h = providerHandlers();
  const routes = [
    "POST /api/my/bitlabs-wall",
    "POST /api/my/provider-offers/:offerId/launch",
    "POST /api/my/pubscale-offers/:offerId/launch"
  ];
  for (const route of routes) {
    for (const body of [{}, { consentAccepted: false }]) {
      const result = await h[route]({ body, user: { id: memberId }, params: { offerId: "offer-1" } }, response());
      assert.equal(result.status, 400, route);
      assert.match(result.data.error, /consent/i, route);
    }
  }
});

test("RapidoReach survey launch requires explicit consent before provider configuration or database access", async () => {
  const h = partnerHandlers(registerRapidReach);
  const handler = h["POST /api/my/rapidoreach-wall"];
  for (const body of [{}, { consentAccepted: false }]) {
    const res = response();
    await handler({ body, user: { id: memberId } }, res);
    assert.equal(res.statusCode, 400);
  }
});

test("TheoremReach survey launch requires explicit consent before provider configuration or database access", async () => {
  const h = partnerHandlers(registerTheoremReach);
  const handler = h["POST /api/my/theoremreach-wall"];
  for (const body of [{}, { consentAccepted: false }]) {
    const res = response();
    await handler({ body, user: { id: memberId } }, res);
    assert.equal(res.statusCode, 400);
  }
});

test("BitLabs, Monlix and PubScale member launch UI requires visible provider-specific consent", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const source = fs.readFileSync(path.join(process.cwd(), "public/workspace-ui.js"), "utf8");
  for (const [id, provider] of [
    ["whBitLabsConsent", "BitLabs"],
    ["whMonlixConsent", "Monlix"],
    ["whPubScaleConsent", "PubScale"]
  ]) {
    assert.match(source, new RegExp(id));
    assert.match(source, new RegExp("https://"+({BitLabs:"bitlabs\\.in/privacy-policy",Monlix:"monlix\\.com/privacy-policy",PubScale:"pubscale\\.com/privacy-policy"}[provider])));
  }
  assert.match(source, /if\(!bitLabsConsent\?\.checked\)/);
  assert.match(source, /if\(!monlixConsent\?\.checked\)/);
  assert.match(source, /if\(!pubScaleConsent\?\.checked\)/);
  assert.match(source, /whMonlixConsent.*consent in Partner offers and surveys/s);
  assert.match(source, /whPubScaleConsent.*consent in Partner offers and surveys/s);
});


test("Watch activity launches use a user-initiated secure popup and preserve provider consent", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const source = fs.readFileSync(path.join(process.cwd(), "public/workspace-ui.js"), "utf8");
  const start = source.indexOf('host.querySelectorAll("[data-watch-launch]")');
  const end = source.indexOf("\\n", start);
  const handler = source.slice(start, end < 0 ? undefined : end);
  assert.ok(start >= 0, "watch launch handler exists");
  assert.match(handler, /window\\.open\\("about:blank","_blank"\\)/);
  assert.match(handler, /popup\\.opener=null/);
  assert.match(handler, /await item\\.launch\\(\\)/);
  assert.match(handler, /popup\\.location\\.replace\\(x\\.url\\)/);
  assert.match(handler, /!\\/^https:/);
  assert.match(handler, /whMonlixConsent/);
  assert.match(handler, /whPubScaleConsent/);
  assert.ok(handler.indexOf('window.open("about:blank"') < handler.indexOf("await item.launch()"), "popup must be opened before awaiting the provider API");
});
