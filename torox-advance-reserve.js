const MAX_MEMBER_ADVANCE_KES = 500;

async function ensureToroxAdvanceSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_advance_reserve (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
      funded_balance_kes bigint NOT NULL DEFAULT 0 CHECK (funded_balance_kes >= 0),
      outstanding_advances_kes bigint NOT NULL DEFAULT 0 CHECK (outstanding_advances_kes >= 0),
      lifetime_funded_kes bigint NOT NULL DEFAULT 0 CHECK (lifetime_funded_kes >= 0),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (outstanding_advances_kes <= funded_balance_kes)
    )
  `);
  await pool.query(`INSERT INTO torox_advance_reserve(singleton) VALUES(true) ON CONFLICT(singleton) DO NOTHING`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_member_advances (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_lead_id uuid NOT NULL UNIQUE REFERENCES provider_leads(id) ON DELETE RESTRICT,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      amount_kes bigint NOT NULL CHECK (amount_kes > 0 AND amount_kes <= 500),
      status text NOT NULL DEFAULT 'reserved'
        CHECK (status IN ('reserved','credited','recovered','reversal_review','written_off')),
      idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 12 AND 180),
      wallet_transaction_reference text UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(),
      credited_at timestamptz,
      recovered_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS torox_member_advances_member_status_idx ON torox_member_advances(member_id,status,created_at DESC)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_advance_ledger (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      entry_type text NOT NULL CHECK (entry_type IN ('reserve_funding','advance_reservation','advance_recovery','advance_release','reversal_loss')),
      amount_kes bigint NOT NULL CHECK (amount_kes > 0),
      advance_id uuid REFERENCES torox_member_advances(id) ON DELETE RESTRICT,
      reference text NOT NULL UNIQUE,
      evidence_reference text,
      details jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((entry_type='reserve_funding' AND advance_id IS NULL) OR
             (entry_type<>'reserve_funding' AND advance_id IS NOT NULL))
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS torox_advance_ledger_created_idx ON torox_advance_ledger(created_at DESC)`);
}

module.exports = { ensureToroxAdvanceSchema, MAX_MEMBER_ADVANCE_KES };
