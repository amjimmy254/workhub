const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ensureToroxAdvanceSchema,
  validateReserveFunding,
  MAX_MEMBER_ADVANCE_KES
} = require("../torox-advance-reserve");

const fundId = "123e4567-e89b-12d3-a456-426614174000";

test("Torox advance reserve is capped at KSh 500 per member advance", () => {
  assert.equal(MAX_MEMBER_ADVANCE_KES, 500);
});

test("reserve funding validation requires a UUID, whole KSh and evidence", () => {
  assert.deepEqual(validateReserveFunding({ fundId, amountKes: 250, evidenceReference: "BANK-REF-2026" }), {
    fundId, amountKes: 250, evidenceReference: "BANK-REF-2026"
  });
  for (const input of [
    { fundId: "bad", amountKes: 250, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 0, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 1.5, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 250, evidenceReference: "short" }
  ]) assert.throws(() => validateReserveFunding(input));
});

test("Torox advance schema creates constrained reserve, advance and evidence ledger tables", async () => {
  const statements = [];
  const pool = {
    async query(sql) {
      statements.push(String(sql).replace(/\\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    }
  };

  await ensureToroxAdvanceSchema(pool);

  assert.equal(statements.length, 8);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS torox_advance_reserve/);
  assert.match(statements[0], /outstanding_advances_kes <= funded_balance_kes/);
  assert.match(statements[1], /INSERT INTO torox_advance_reserve/);
  assert.match(statements[2], /CREATE TABLE IF NOT EXISTS torox_member_advances/);
  assert.match(statements[2], /provider_lead_id uuid NOT NULL UNIQUE/);
  assert.match(statements[2], /amount_kes > 0 AND amount_kes <= 500/);
  assert.match(statements[2], /idempotency_key text NOT NULL UNIQUE/);
  assert.match(statements[4], /CREATE TABLE IF NOT EXISTS torox_advance_ledger/);
  assert.match(statements[4], /reference text NOT NULL UNIQUE/);
  assert.match(statements[6], /source_fund_id uuid REFERENCES business_funds/);
  assert.match(statements[7], /torox_advance_ledger_source_fund_once_idx/);
});

test("schema setup propagates database failures instead of hiding them", async () => {
  const expected = new Error("database unavailable");
  const pool = { async query() { throw expected; } };
  await assert.rejects(ensureToroxAdvanceSchema(pool), error => error === expected);
});
