const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ensureToroxAdvanceSchema,
  MAX_MEMBER_ADVANCE_KES
} = require("../torox-advance-reserve");

test("Torox advance reserve is capped at KSh 500 per member advance", () => {
  assert.equal(MAX_MEMBER_ADVANCE_KES, 500);
});

test("Torox advance schema creates reserve, advance and ledger tables", async () => {
  const statements = [];
  const pool = {
    async query(sql) {
      statements.push(String(sql).replace(/\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    }
  };

  await ensureToroxAdvanceSchema(pool);

  assert.equal(statements.length, 6);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS torox_advance_reserve/);
  assert.match(statements[0], /outstanding_advances_kes <= funded_balance_kes/);
  assert.match(statements[1], /INSERT INTO torox_advance_reserve/);
  assert.match(statements[2], /CREATE TABLE IF NOT EXISTS torox_member_advances/);
  assert.match(statements[2], /provider_lead_id uuid NOT NULL UNIQUE/);
  assert.match(statements[2], /amount_kes > 0 AND amount_kes <= 500/);
  assert.match(statements[2], /idempotency_key text NOT NULL UNIQUE/);
  assert.match(statements[3], /CREATE INDEX IF NOT EXISTS torox_member_advances_member_status_idx/);
  assert.match(statements[4], /CREATE TABLE IF NOT EXISTS torox_advance_ledger/);
  assert.match(statements[4], /reference text NOT NULL UNIQUE/);
  assert.match(statements[4], /entry_type='reserve_funding' AND advance_id IS NULL/);
  assert.match(statements[5], /CREATE INDEX IF NOT EXISTS torox_advance_ledger_created_idx/);
});

test("schema setup propagates database failures instead of hiding them", async () => {
  const expected = new Error("database unavailable");
  const pool = { async query() { throw expected; } };

  await assert.rejects(ensureToroxAdvanceSchema(pool), error => error === expected);
});
