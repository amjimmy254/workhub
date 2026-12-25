const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {
  registerRapidReach, generateRapidReachUid, verifyRapidReachHashes, isAllowedRapidReachIp, autoCreditRapidReach
} = require("../rapidoreach-routes");

const appId = "rr-app-123";
const appKey = "rr-app-key";
const transactionKey = "rr-transaction-key";
const memberId = "11111111-1111-4111-8111-111111111111";
const md5 = value => crypto.createHash("md5").update(value, "utf8").digest("hex");

test("generates the documented server-side RapidoReach UID", () => {
  const expected = memberId + "-" + appId + "-" + md5(memberId + "-" + appId + "-" + appKey);
  assert.equal(generateRapidReachUid(memberId, appId, appKey), expected);
});

test("rejects incomplete or invalid UID inputs", () => {
  assert.throws(() => generateRapidReachUid("not-a-member", appId, appKey));
  assert.throws(() => generateRapidReachUid(memberId, appId, ""));
});

test("verifies current RapidoReach offerHash using transactionId and AppKey", () => {
  const params = {
    transactionId: "rr-tx-001", offerInvitationId: "invite-1",
    txnHash: md5("rr-tx-001" + transactionKey),
    offerHash: md5("rr-tx-001" + appKey)
  };
  assert.equal(verifyRapidReachHashes(params, { appKey, transactionKey }), true);
  assert.equal(verifyRapidReachHashes({ ...params, currencyAmt: "9999" }, { appKey, transactionKey }), true);
  assert.equal(verifyRapidReachHashes({ ...params, txnHash: "bad" }, { appKey, transactionKey }), false);
  assert.equal(verifyRapidReachHashes({ ...params, offerHash: "bad" }, { appKey, transactionKey }), false);
  assert.equal(verifyRapidReachHashes(params, { appKey, transactionKey: "" }), false);
});

test("accepts legacy offerHash signed with offerInvitationId", () => {
  const params = {
    transactionId: "rr-tx-legacy",
    offerInvitationId: "invite-legacy-77",
    txnHash: md5("rr-tx-legacy" + transactionKey),
    offerHash: md5("invite-legacy-77" + appKey)
  };
  assert.equal(verifyRapidReachHashes(params, { appKey, transactionKey }), true);
  assert.equal(verifyRapidReachHashes({ ...params, offerHash: md5("wrong" + appKey) }, { appKey, transactionKey }), false);
});

test("accepts legacy oidHash invitation signature", () => {
  const params = {
    transactionId: "rr-tx-002",
    txnHash: md5("rr-tx-002" + transactionKey),
    offerInvitationId: "invite-44",
    oidHash: md5("invite-44" + appKey)
  };
  assert.equal(verifyRapidReachHashes(params, { appKey, transactionKey }), true);
});

test("acknowledges signed quota-full and termination callbacks without payout fields or user mapping", async () => {
  const old = {
    RAPIDOREACH_APP_KEY: process.env.RAPIDOREACH_APP_KEY,
    RAPIDOREACH_TRANSACTION_KEY: process.env.RAPIDOREACH_TRANSACTION_KEY
  };
  process.env.RAPIDOREACH_APP_KEY = appKey;
  process.env.RAPIDOREACH_TRANSACTION_KEY = transactionKey;
  try {
    const handlers = {};
    const app = { get(path, ...args) { handlers["GET " + path] = args[args.length - 1]; },
      post(path, ...args) { handlers["POST " + path] = args[args.length - 1]; } };
    const pool = { query: async () => { throw new Error("screenout must not query member mapping"); } };
    registerRapidReach(app, { pool, tx: async () => { throw new Error("screenout must not open a transaction"); },
      auth: (req,res,next) => next(), ledger: async () => {} });
    const handler = handlers["GET /api/providers/rapidoreach/callback"];
    const makeRes = () => ({ statusCode: 200, status(n) { this.statusCode=n; return this; },
      type() { return this; }, send(value) { this.body=value; return this; } });
    for (const [i, status] of ["F", "P", "QUOTAFULL", "TERMINATION"].entries()) {
      const transactionId = "rr-screenout-" + i;
      const res = makeRes();
      await handler({ method: "GET", ip: "62.171.147.161", query: {
        transactionId, status,
        txnHash: md5(transactionId + transactionKey),
        offerHash: md5(transactionId + appKey)
      } }, res);
      assert.equal(res.statusCode, 200, status);
      assert.equal(res.body, "1", status);
    }
  } finally {
    if (old.RAPIDOREACH_APP_KEY === undefined) delete process.env.RAPIDOREACH_APP_KEY;
    else process.env.RAPIDOREACH_APP_KEY = old.RAPIDOREACH_APP_KEY;
    if (old.RAPIDOREACH_TRANSACTION_KEY === undefined) delete process.env.RAPIDOREACH_TRANSACTION_KEY;
    else process.env.RAPIDOREACH_TRANSACTION_KEY = old.RAPIDOREACH_TRANSACTION_KEY;
  }
});

test("stores a verified completion once and acknowledges duplicate callbacks", async () => {
  const keys = ["RAPIDOREACH_APP_ID", "RAPIDOREACH_APP_KEY", "RAPIDOREACH_TRANSACTION_KEY",
    "WORKHUB_RAPIDOREACH_APPROVED", "WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED", "WORKHUB_RAPIDOREACH_AUTO_CREDIT"];
  const old = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, {
    RAPIDOREACH_APP_ID: appId, RAPIDOREACH_APP_KEY: appKey,
    RAPIDOREACH_TRANSACTION_KEY: transactionKey,
    WORKHUB_RAPIDOREACH_APPROVED: "true",
    WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_RAPIDOREACH_AUTO_CREDIT: "false"
  });
  try {
    const handlers = {};
    const app = { get(path, ...args) { handlers["GET " + path] = args[args.length - 1]; },
      post(path, ...args) { handlers["POST " + path] = args[args.length - 1]; } };
    const leads = new Map();
    let inserts = 0;
    const pool = { query: async (sql, args = []) => sql.includes("FROM provider_offer_clicks")
      ? { rows: [{ member_id: memberId, offer_id: "rapidoreach-wall", offer_name: "RapidoReach survey offerwall" }] }
      : { rows: [] } };
    const tx = async fn => fn({ query: async (sql, args = []) => {
      if (sql.includes("SELECT id FROM members")) return { rows: [{ id: memberId }] };
      if (sql.includes("SELECT * FROM provider_leads")) return { rows: leads.has(args[0]) ? [leads.get(args[0])] : [] };
      if (sql.includes("INSERT INTO provider_leads")) {
        inserts++;
        leads.set(args[0], { id: "lead-1", member_id: args[1], status: "provider_confirmed" });
        return { rows: [] };
      }
      return { rows: [] };
    }});
    registerRapidReach(app, { pool, tx, auth: (req,res,next) => next(), ledger: async () => {} });
    const rapidReachUid = generateRapidReachUid(memberId, appId, appKey);
    const params = {
      transactionId: "rr-completion-001", userId: rapidReachUid, endUserId: memberId, status: "COMPLETE",
      currencyAmt: "70", amt: "1.00", offerInvitationId: "offer-1",
      txnHash: md5("rr-completion-001" + transactionKey),
      offerHash: md5("rr-completion-001" + appKey)
    };
    const makeRes = () => ({ statusCode: 200, status(n) { this.statusCode=n; return this; },
      type() { return this; }, send(value) { this.body=value; return this; } });
    const handler = handlers["GET /api/providers/rapidoreach/callback"];
    const testEvent = {
      ...params,
      transactionId: "TEST-rr-completion-001",
      test: "1",
      txnHash: md5("TEST-rr-completion-001" + transactionKey),
      offerHash: md5("TEST-rr-completion-001" + appKey)
    };
    const testResponse = makeRes();
    await handler({ method: "GET", ip: "62.171.147.161", query: testEvent }, testResponse);
    assert.equal(testResponse.statusCode, 200);
    assert.equal(testResponse.body, "1");
    assert.equal(inserts, 0, "test callbacks must not create provider leads or credits");

    const debugBypass = makeRes();
    await handler({ method: "GET", ip: "62.171.147.161", query: { ...params, debug: "true", txnHash: "invalid" } }, debugBypass);
    assert.equal(debugBypass.statusCode, 403, "debug flag must not bypass hash verification");

    const first = makeRes();
    await handler({ method: "GET", ip: "62.171.147.161", query: params }, first);
    assert.equal(first.statusCode, 200);
    assert.equal(first.body, "1");
    const second = makeRes();
    await handler({ method: "GET", ip: "62.171.147.161", query: params }, second);
    assert.equal(second.statusCode, 200);
    assert.equal(second.body, "1");
    assert.equal(inserts, 1);
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});


test("reverses only available earnings and records the unpaid remainder once", async () => {
  const keys = ["RAPIDOREACH_APP_KEY", "RAPIDOREACH_TRANSACTION_KEY", "WORKHUB_RAPIDOREACH_AUTO_CREDIT"];
  const old = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { RAPIDOREACH_APP_KEY: appKey, RAPIDOREACH_TRANSACTION_KEY: transactionKey,
    WORKHUB_RAPIDOREACH_AUTO_CREDIT: "false" });
  try {
    const handlers = {};
    const app = { get(path, ...args) { handlers["GET " + path] = args[args.length - 1]; },
      post(path, ...args) { handlers["POST " + path] = args[args.length - 1]; } };
    const lead = { id: "lead-paid-1", member_id: memberId, status: "paid", reward_kes: 70,
      funding_id: "fund-1", settlement_id: "settlement-1" };
    const wallet = { id: "wallet-1", earnings_balance: 20, available_balance: 20 };
    let reversalRow = null, walletUpdates = 0, fundRestores = 0, ledgerEntries = [];
    const rapidReachUid = generateRapidReachUid(memberId, appId, appKey);
    const pool = { query: async sql => sql.includes("FROM provider_offer_clicks")
      ? { rows: [{ member_id: memberId, offer_id: "rapidoreach-wall", offer_name: "RapidoReach survey offerwall" }] }
      : { rows: [] } };
    const tx = async fn => fn({ query: async (sql, args = []) => {
      if (sql.includes("SELECT id FROM members")) return { rows: [{ id: memberId }] };
      if (sql.includes("SELECT * FROM provider_leads")) return { rows: [lead] };
      if (sql.includes("SELECT * FROM provider_reward_reversals")) return { rows: reversalRow ? [reversalRow] : [] };
      if (sql.includes("SELECT * FROM wallets")) return { rows: [wallet] };
      if (sql.includes("SELECT id,amount_kes,business_fund_id,released_at,reversed_at FROM hubstar_pool_ledger")) return { rows: [] };
      if (sql.includes("INSERT INTO provider_reward_reversals")) {
        reversalRow = { provider_lead_id: args[0], original_reward_kes: args[2],
          recovered_from_wallet_kes: args[3], outstanding_member_kes: args[4] };
        return { rows: [] };
      }
      if (sql.includes("UPDATE wallets SET earnings_balance")) { walletUpdates++; return { rows: [] }; }
      if (sql.includes("UPDATE business_funds SET available_amount=available_amount+")) { fundRestores++; return { rows: [] }; }
      return { rows: [] };
    }});
    registerRapidReach(app, { pool, tx, auth: (req,res,next) => next(),
      ledger: async (db, entry) => { ledgerEntries.push(entry); } });
    const transactionId = "rr-reversal-001";
    const params = { transactionId, userId: rapidReachUid, endUserId: memberId, status: "R", currencyAmt: "-70", amt: "1.00",
      txnHash: md5(transactionId + transactionKey), offerHash: md5(transactionId + appKey) };
    const makeRes = () => ({ statusCode: 200, status(n) { this.statusCode=n; return this; },
      type() { return this; }, send(value) { this.body=value; return this; } });
    const handler = handlers["GET /api/providers/rapidoreach/callback"];
    for (let i = 0; i < 2; i++) {
      const res = makeRes();
      await handler({ method: "GET", ip: "62.171.147.161", query: params }, res);
      assert.equal(res.statusCode, 200);
    }
    assert.equal(walletUpdates, 1, "duplicate reversal must not debit the wallet twice");
    assert.equal(fundRestores, 1, "recovered wallet funds must be restored once");
    assert.equal(ledgerEntries.length, 1);
    assert.equal(ledgerEntries[0].amount, -20);
    assert.equal(reversalRow.original_reward_kes, 70);
    assert.equal(reversalRow.recovered_from_wallet_kes, 20);
    assert.equal(reversalRow.outstanding_member_kes, 50);
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});


test("custom RapidoReach IP configuration cannot remove documented provider IPs", () => {
  assert.equal(isAllowedRapidReachIp({ ip: "62.171.147.161" }, { RAPIDOREACH_ALLOWED_IPS: "203.0.113.10" }), true);
  assert.equal(isAllowedRapidReachIp({ ip: "203.0.113.10" }, { RAPIDOREACH_ALLOWED_IPS: "203.0.113.10" }), true);
  assert.equal(isAllowedRapidReachIp({ ip: "198.51.100.20" }, { RAPIDOREACH_ALLOWED_IPS: "203.0.113.10" }), false);
});


test("automatic credit refuses corrupt or unsafe wallet balances without posting any financial mutations", async () => {
  const keys = ["WORKHUB_RAPIDOREACH_APPROVED", "WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED", "WORKHUB_RAPIDOREACH_AUTO_CREDIT"];
  const old = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, {
    WORKHUB_RAPIDOREACH_APPROVED: "true",
    WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_RAPIDOREACH_AUTO_CREDIT: "true"
  });
  try {
    let writes = 0;
    const db = { query: async (sql) => {
      if (sql.includes("FROM provider_leads")) return { rows: [{
        id: "lead-corrupt-wallet", member_id: memberId, status: "provider_confirmed",
        provider_payout_usd: 1, provider_reward_value: 50
      }] };
      if (sql.includes("FROM workhub_finance_settings")) return { rows: [{ provider_kes_per_usd: 130 }] };
      if (sql.includes("FROM provider_settlements")) return { rows: [{
        settlement_id: "settlement-1", kes_amount: 1000, allocated_kes: 0,
        fund_id: "fund-1", available_amount: 1000
      }] };
      if (sql.includes("FROM wallets")) return { rows: [{
        id: "wallet-corrupt", earnings_balance: "not-a-number", available_balance: 10
      }] };
      writes++;
      return { rows: [] };
    }};
    const credited = await autoCreditRapidReach(db, "rr-corrupt-wallet", async () => { writes++; });
    assert.equal(credited, false);
    assert.equal(writes, 0, "invalid wallet balance must stop before any settlement, fund, wallet, ledger or notification write");
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
