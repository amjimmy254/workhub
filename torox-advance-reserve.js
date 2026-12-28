"use strict";

const crypto = require("node:crypto");
const MAX_MEMBER_ADVANCE_KES = 500;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateToroxSettlementMatch(lead, settlement) {
  return Boolean(lead && lead.provider === "torox" && lead.status === "provider_confirmed" &&
    settlement && settlement.status === "converted" && settlement.business_fund_id &&
    /torox/i.test(String(settlement.provider_name || "")));
}

function validateToroxTransactionEvidence(lead, submittedReference, evidenceReference) {
  const expected = String(lead?.provider_transaction_id || "").trim();
  const submitted = String(submittedReference || "").trim();
  const evidence = String(evidenceReference || "").trim();
  return Boolean(expected && submitted === expected && evidence.length >= 8 && evidence.length <= 180);
}

function validateReserveFunding(input = {}) {
  const fundId = String(input.fundId || "").trim();
  const amountKes = Number(input.amountKes);
  const evidenceReference = String(input.evidenceReference || "").trim();
  if (!UUID_RE.test(fundId)) throw new Error("Select a valid general business-fund record.");
  if (!Number.isSafeInteger(amountKes) || amountKes < 1 || amountKes > 10000000) {
    throw new Error("Reserve funding must be a whole KSh amount between 1 and 10,000,000.");
  }
  if (evidenceReference.length < 8 || evidenceReference.length > 180) {
    throw new Error("Provide an evidence reference between 8 and 180 characters.");
  }
  return { fundId, amountKes, evidenceReference };
}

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
  await pool.query("INSERT INTO torox_advance_reserve(singleton) VALUES(true) ON CONFLICT(singleton) DO NOTHING");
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
      recovery_settlement_id uuid REFERENCES provider_settlements(id) ON DELETE RESTRICT,
      reversal_review_at timestamptz,
      reserve_released_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("ALTER TABLE torox_member_advances ADD COLUMN IF NOT EXISTS recovery_settlement_id uuid REFERENCES provider_settlements(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE torox_member_advances ADD COLUMN IF NOT EXISTS reversal_review_at timestamptz");
  await pool.query("ALTER TABLE torox_member_advances ADD COLUMN IF NOT EXISTS reserve_released_at timestamptz");
  await pool.query("CREATE INDEX IF NOT EXISTS torox_member_advances_member_status_idx ON torox_member_advances(member_id,status,created_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_advance_ledger (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      entry_type text NOT NULL CHECK (entry_type IN ('reserve_funding','advance_reservation','advance_credit','advance_recovery','advance_release','reversal_loss')),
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
  await pool.query("ALTER TABLE torox_advance_ledger DROP CONSTRAINT IF EXISTS torox_advance_ledger_entry_type_check");
  await pool.query("ALTER TABLE torox_advance_ledger ADD CONSTRAINT torox_advance_ledger_entry_type_check CHECK(entry_type IN ('reserve_funding','advance_reservation','advance_credit','advance_recovery','advance_release','reversal_loss'))");
  await pool.query("ALTER TABLE torox_advance_ledger ADD COLUMN IF NOT EXISTS source_fund_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS torox_advance_ledger_source_fund_once_idx ON torox_advance_ledger(source_fund_id) WHERE source_fund_id IS NOT NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS torox_advance_ledger_created_idx ON torox_advance_ledger(created_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_settlement_allocations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_lead_id uuid NOT NULL UNIQUE REFERENCES provider_leads(id) ON DELETE RESTRICT,
      settlement_id uuid NOT NULL REFERENCES provider_settlements(id) ON DELETE RESTRICT,
      provider_transaction_id text NOT NULL UNIQUE,
      evidence_reference text NOT NULL CHECK(length(evidence_reference) BETWEEN 8 AND 180),
      recorded_by uuid REFERENCES members(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS torox_settlement_allocations_settlement_idx ON torox_settlement_allocations(settlement_id,created_at DESC)");
}

function registerToroxAdvanceAdmin(app, { pool, auth, admin, tx, json, ledger }) {
  app.get("/api/admin/torox/advance-reserve", auth, admin, async (req, res) => {
    const [reserve, funds, advances, ledger] = await Promise.all([
      pool.query("SELECT funded_balance_kes,outstanding_advances_kes,lifetime_funded_kes,updated_at FROM torox_advance_reserve WHERE singleton=true"),
      pool.query("SELECT id,source_name,external_reference,available_amount,funding_scope,created_at FROM business_funds WHERE funding_scope='general' AND available_amount>0 ORDER BY created_at DESC LIMIT 100"),
      pool.query("SELECT a.id,a.member_id,a.provider_lead_id,a.amount_kes,a.status,a.created_at,a.credited_at,a.recovered_at,l.provider_transaction_id,l.task_name FROM torox_member_advances a JOIN provider_leads l ON l.id=a.provider_lead_id ORDER BY a.created_at DESC LIMIT 100"),
      pool.query("SELECT id,entry_type,amount_kes,reference,evidence_reference,source_fund_id,advance_id,created_at FROM torox_advance_ledger ORDER BY created_at DESC LIMIT 100")
    ]);
    const r = reserve.rows[0] || { funded_balance_kes: 0, outstanding_advances_kes: 0, lifetime_funded_kes: 0 };
    const funded = Number(r.funded_balance_kes || 0);
    const outstanding = Number(r.outstanding_advances_kes || 0);
    return json(res, {
      reserve: {
        fundedBalanceKes: funded,
        outstandingAdvancesKes: outstanding,
        availableBalanceKes: Math.max(0, funded - outstanding),
        lifetimeFundedKes: Number(r.lifetime_funded_kes || 0),
        updatedAt: r.updated_at || null,
        memberAdvanceCapKes: MAX_MEMBER_ADVANCE_KES,
        advancesEnabled: false
      },
      eligibleGeneralFunds: funds.rows,
      advances: advances.rows,
      ledger: ledger.rows
    });
  });

  app.post("/api/admin/torox/advance-reserve/fund", auth, admin, async (req, res) => {
    let input;
    try {
      input = validateReserveFunding(req.body);
    } catch (error) {
      return json(res, { error: error.message }, 400);
    }
    try {
      const result = await tx(async db => {
        const fund = await db.query(
          "SELECT id,source_name,external_reference,available_amount,funding_scope FROM business_funds WHERE id=$1 FOR UPDATE",
          [input.fundId]
        );
        if (!fund.rowCount) throw Object.assign(new Error("The selected fund was not found."), { status: 404 });
        const source = fund.rows[0];
        if (source.funding_scope !== "general") {
          throw Object.assign(new Error("Only unrestricted general business funds can support the Torox reserve. Advertiser and campaign funds are not eligible."), { status: 403 });
        }
        if (Number(source.available_amount) < input.amountKes) {
          throw Object.assign(new Error("The selected general fund does not have enough unallocated balance."), { status: 409 });
        }
        const reserve = await db.query("SELECT funded_balance_kes,outstanding_advances_kes FROM torox_advance_reserve WHERE singleton=true FOR UPDATE");
        if (!reserve.rowCount) throw new Error("Torox reserve account is not initialized.");
        const updatedFund = await db.query(
          "UPDATE business_funds SET available_amount=available_amount-$1 WHERE id=$2 AND funding_scope='general' AND available_amount >= $1 RETURNING id",
          [input.amountKes, input.fundId]
        );
        if (!updatedFund.rowCount) throw Object.assign(new Error("General fund balance changed. Refresh and try again."), { status: 409 });
        await db.query(
          "UPDATE torox_advance_reserve SET funded_balance_kes=funded_balance_kes+$1,lifetime_funded_kes=lifetime_funded_kes+$1,updated_at=now() WHERE singleton=true",
          [input.amountKes]
        );
        const reference = "TOROX-RESERVE-" + crypto.randomUUID();
        const entry = await db.query(
          "INSERT INTO torox_advance_ledger(entry_type,amount_kes,reference,evidence_reference,source_fund_id,details) VALUES('reserve_funding',$1,$2,$3,$4,$5::jsonb) RETURNING id,reference,amount_kes,created_at",
          [input.amountKes, reference, input.evidenceReference, input.fundId, JSON.stringify({ sourceName: source.source_name, sourceExternalReference: source.external_reference, recordedBy: req.user.id })]
        );
        await db.query(
          "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'torox_advance_reserve_funded','torox_advance_reserve',$2,$3::jsonb)",
          [req.user.id, entry.rows[0].id, JSON.stringify({ amountKes: input.amountKes, fundId: input.fundId, evidenceReference: input.evidenceReference, ledgerReference: reference })]
        );
        return { entry: entry.rows[0], remainingGeneralFundKes: Number(source.available_amount) - input.amountKes };
      });
      return json(res, { message: "Reserve funding allocation recorded. No external payment was initiated.", ...result }, 201);
    } catch (error) {
      console.error("WORKHUB_TOROX_RESERVE_FUNDING_FAILED", { code: error.code || null, status: error.status || 500 });
      return json(res, { error: error.message || "Reserve funding could not be recorded." }, error.status || 500);
    }
  });
  
  // Reservation only: this endpoint never credits a member wallet.
  app.post("/api/admin/torox/advance-reserve/reserve", auth, admin, async (req, res) => {
    const leadId = String(req.body?.providerLeadId || "").trim();
    const requestedAmount = Number(req.body?.amountKes);
    if (!UUID_RE.test(leadId) || !Number.isSafeInteger(requestedAmount) || requestedAmount < 1 || requestedAmount > MAX_MEMBER_ADVANCE_KES) {
      return json(res, { error: "Select a valid Torox lead and a whole-KSh reservation between 1 and 500." }, 400);
    }
    try {
      const result = await tx(async db => {
        const leadResult = await db.query("SELECT id,provider,provider_transaction_id,member_id,status,provider_reward_value,provider_reward_currency,task_name FROM provider_leads WHERE id=$1 FOR UPDATE", [leadId]);
        const lead = leadResult.rows[0];
        if (!lead) throw Object.assign(new Error("Provider lead not found."), { status: 404 });
        if (lead.provider !== "torox" || lead.status !== "provider_confirmed" || !String(lead.provider_transaction_id || "").trim()) {
          throw Object.assign(new Error("Only a provider-confirmed Torox conversion with a transaction reference can be reserved."), { status: 409 });
        }
        if (!["kes","ksh"].includes(String(lead.provider_reward_currency || "").toLowerCase()) || Math.round(Number(lead.provider_reward_value || 0)) !== requestedAmount) {
          throw Object.assign(new Error("Reservation must exactly match the Torox-reported KSh member reward."), { status: 409 });
        }
        const member = await db.query("SELECT id FROM members WHERE id=$1 FOR UPDATE", [lead.member_id]);
        if (!member.rowCount) throw Object.assign(new Error("Member account not found."), { status: 404 });
        const existing = await db.query("SELECT id,status,amount_kes FROM torox_member_advances WHERE provider_lead_id=$1", [lead.id]);
        if (existing.rowCount) return { alreadyReserved: true, advance: existing.rows[0] };
        const exposure = await db.query("SELECT COALESCE(SUM(amount_kes),0)::bigint AS outstanding_kes FROM torox_member_advances WHERE member_id=$1 AND status IN ('reserved','credited')", [lead.member_id]);
        const memberOutstanding = Number(exposure.rows[0]?.outstanding_kes || 0);
        if (memberOutstanding + requestedAmount > MAX_MEMBER_ADVANCE_KES) {
          throw Object.assign(new Error("This reservation would exceed the member's KSh 500 outstanding-advance limit."), { status: 409 });
        }
        const reserve = await db.query("SELECT funded_balance_kes,outstanding_advances_kes FROM torox_advance_reserve WHERE singleton=true FOR UPDATE");
        if (!reserve.rowCount) throw new Error("Torox reserve account is not initialized.");
        const available = Number(reserve.rows[0].funded_balance_kes) - Number(reserve.rows[0].outstanding_advances_kes);
        if (available < requestedAmount) throw Object.assign(new Error("The Torox reserve does not have enough available funds."), { status: 409 });
        const idempotencyKey = "torox-advance:" + lead.id;
        const inserted = await db.query(
          "INSERT INTO torox_member_advances(provider_lead_id,member_id,amount_kes,status,idempotency_key) VALUES($1,$2,$3,'reserved',$4) RETURNING id,provider_lead_id,member_id,amount_kes,status,created_at",
          [lead.id, lead.member_id, requestedAmount, idempotencyKey]
        );
        const advance = inserted.rows[0];
        await db.query("UPDATE torox_advance_reserve SET outstanding_advances_kes=outstanding_advances_kes+$1,updated_at=now() WHERE singleton=true", [requestedAmount]);
        await db.query(
          "INSERT INTO torox_advance_ledger(entry_type,amount_kes,advance_id,reference,details) VALUES('advance_reservation',$1,$2,$3,$4::jsonb)",
          [requestedAmount, advance.id, "TOROX-ADVANCE-RESERVE:" + lead.id, JSON.stringify({ providerLeadId: lead.id, providerTransactionId: lead.provider_transaction_id, memberId: lead.member_id, recordedBy: req.user.id })]
        );
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'torox_advance_reserved','torox_member_advance',$2,$3::jsonb)", [req.user.id, advance.id, JSON.stringify({ providerLeadId: lead.id, amountKes: requestedAmount })]);
        return { alreadyReserved: false, advance, reserveAvailableKes: available - requestedAmount };
      });
      return json(res, { message: result.alreadyReserved ? "This Torox lead already has an advance reservation. No duplicate was created." : "Advance reserved only. The member has not been paid.", ...result }, result.alreadyReserved ? 200 : 201);
    } catch (error) {
      console.error("WORKHUB_TOROX_ADVANCE_RESERVATION_FAILED", { code: error.code || null, status: error.status || 500 });
      return json(res, { error: error.message || "Advance reservation could not be created." }, error.status || 500);
    }
  });

  // Explicit admin action: credit only an existing, funded reservation.
  app.post("/api/admin/torox/advance-reserve/:id/credit", auth, admin, async (req, res) => {
    const advanceId = String(req.params.id || "").trim();
    if (!UUID_RE.test(advanceId)) return json(res, { error: "Select a valid advance reservation." }, 400);
    try {
      const result = await tx(async db => {
        const advanceResult = await db.query("SELECT * FROM torox_member_advances WHERE id=$1 FOR UPDATE", [advanceId]);
        const advance = advanceResult.rows[0];
        if (!advance) throw Object.assign(new Error("Advance reservation not found."), { status: 404 });
        if (advance.status === "credited") return { alreadyCredited: true, advance };
        if (advance.status !== "reserved") throw Object.assign(new Error("Only a reserved advance can be credited."), { status: 409 });
        const lead = (await db.query("SELECT id,status,provider,member_id,provider_transaction_id FROM provider_leads WHERE id=$1 FOR UPDATE", [advance.provider_lead_id])).rows[0];
        if (!lead || lead.provider !== "torox" || lead.status !== "provider_confirmed" || lead.member_id !== advance.member_id) {
          throw Object.assign(new Error("The Torox conversion is no longer eligible for an advance."), { status: 409 });
        }
        const reserve = (await db.query("SELECT funded_balance_kes,outstanding_advances_kes FROM torox_advance_reserve WHERE singleton=true FOR UPDATE")).rows[0];
        if (!reserve || Number(reserve.outstanding_advances_kes) < Number(advance.amount_kes) || Number(reserve.funded_balance_kes) < Number(reserve.outstanding_advances_kes)) {
          throw Object.assign(new Error("Reserve accounting does not cover this advance. No wallet credit was made."), { status: 409 });
        }
        const wallet = (await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE", [advance.member_id])).rows[0];
        if (!wallet) throw Object.assign(new Error("Member wallet not found."), { status: 404 });
        const amount = Number(advance.amount_kes);
        const nextBalance = Number(wallet.earnings_balance) + amount;
        const reference = "torox-advance-credit:" + advance.id;
        await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3", [nextBalance, nextBalance, wallet.id]);
        await ledger(db, { memberId: advance.member_id, walletId: wallet.id, bucket: "earnings", type: "provider_task_reward", amount, balance: nextBalance, reference, description: "Approved Torox advance: " + (lead.provider_transaction_id || advance.provider_lead_id) });
        const updated = await db.query("UPDATE torox_member_advances SET status='credited',wallet_transaction_reference=$1,credited_at=now(),updated_at=now() WHERE id=$2 AND status='reserved' RETURNING id,member_id,provider_lead_id,amount_kes,status,wallet_transaction_reference,credited_at", [reference, advance.id]);
        if (!updated.rowCount) throw Object.assign(new Error("Advance status changed. No credit was completed."), { status: 409 });
        await db.query("INSERT INTO torox_advance_ledger(entry_type,amount_kes,advance_id,reference,details) VALUES('advance_credit',$1,$2,$3,$4::jsonb)", [amount, advance.id, "TOROX-ADVANCE-CREDIT:" + advance.id, JSON.stringify({ walletReference: reference, creditedBy: req.user.id })]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'torox_advance_credited','torox_member_advance',$2,$3::jsonb)", [req.user.id, advance.id, JSON.stringify({ amountKes: amount, walletReference: reference })]);
        return { alreadyCredited: false, advance: updated.rows[0] };
      });
      return json(res, { message: result.alreadyCredited ? "This advance was already credited; no duplicate wallet credit was made." : "Torox advance credited to the member wallet from the funded reserve.", ...result }, result.alreadyCredited ? 200 : 201);
    } catch (error) {
      console.error("WORKHUB_TOROX_ADVANCE_CREDIT_FAILED", { code: error.code || null, status: error.status || 500 });
      return json(res, { error: error.message || "Torox advance credit failed." }, error.status || 500);
    }
  });


  // Reconcile an already-credited advance only against a converted Torox settlement.
  app.post("/api/admin/torox/advance-reserve/:id/reconcile", auth, admin, async (req, res) => {
    const advanceId = String(req.params.id || "").trim();
    const settlementId = String(req.body?.settlementId || "").trim();
    if (!UUID_RE.test(advanceId) || !UUID_RE.test(settlementId)) return json(res, { error: "Select a valid advance and converted settlement." }, 400);
    try {
      const result = await tx(async db => {
        const advance = (await db.query("SELECT * FROM torox_member_advances WHERE id=$1 FOR UPDATE", [advanceId])).rows[0];
        if (!advance) throw Object.assign(new Error("Advance not found."), { status: 404 });
        if (advance.status === "recovered") return { alreadyRecovered: true, advance };
        if (advance.status !== "credited") throw Object.assign(new Error("Only a credited advance can be reconciled against provider funds."), { status: 409 });
        const lead = (await db.query("SELECT * FROM provider_leads WHERE id=$1 FOR UPDATE", [advance.provider_lead_id])).rows[0];
        if (!lead || lead.provider !== "torox" || lead.status !== "provider_confirmed" || lead.member_id !== advance.member_id) throw Object.assign(new Error("Torox lead is not eligible for settlement reconciliation."), { status: 409 });
        const settlement = (await db.query("SELECT * FROM provider_settlements WHERE id=$1 FOR UPDATE", [settlementId])).rows[0];
        if (!validateToroxSettlementMatch(lead, settlement)) throw Object.assign(new Error("Settlement must be converted, linked to a verified KSh fund and labelled Torox."), { status: 409 });
        const providerTransactionReference = String(req.body?.providerTransactionReference || "").trim();
        const evidenceReference = String(req.body?.evidenceReference || "").trim();
        if (!validateToroxTransactionEvidence(lead, providerTransactionReference, evidenceReference)) throw Object.assign(new Error("Enter the exact Torox transaction ID and an evidence reference (8–180 characters) confirming it belongs to this settlement."), { status: 409 });
        const existingAllocation = await db.query("SELECT id FROM torox_settlement_allocations WHERE provider_lead_id=$1 OR provider_transaction_id=$2", [lead.id, lead.provider_transaction_id]);
        if (existingAllocation.rowCount) throw Object.assign(new Error("This Torox transaction has already been allocated to a settlement."), { status: 409 });
        const amount = Number(advance.amount_kes);
        const settings = (await db.query("SELECT provider_kes_per_usd,provider_member_share_percent,provider_owner_share_percent FROM workhub_finance_settings WHERE singleton=true FOR SHARE")).rows[0];
        const rate = Number(settings?.provider_kes_per_usd ?? 130);
        const memberShare = Number(settings?.provider_member_share_percent ?? 43);
        const ownerShare = Number(settings?.provider_owner_share_percent ?? 57);
        const payoutUsd = Number(lead.provider_payout_usd);
        if (!Number.isFinite(payoutUsd) || payoutUsd <= 0 || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(memberShare) || !Number.isFinite(ownerShare) || Math.abs(memberShare + ownerShare - 100) > 0.0001) throw Object.assign(new Error("Provider payout or finance settings are invalid; reconciliation stopped."), { status: 409 });
        const grossKes = Math.round(payoutUsd * rate);
        const reward = Math.round(Number(lead.provider_reward_value || 0));
        const ownerShareKes = grossKes - reward;
        const hubstarContribution = Math.floor(ownerShareKes * 0.10);
        const totalFundDebit = reward + hubstarContribution;
        if (reward !== amount || reward < 1 || reward > grossKes || ownerShareKes < 0) throw Object.assign(new Error("Advance amount does not match the provider-reported member reward; reconciliation stopped."), { status: 409 });
        if (Number(settlement.allocated_kes || 0) + grossKes > Number(settlement.kes_amount || 0)) throw Object.assign(new Error("Settlement has insufficient unallocated KSh for the full provider payout."), { status: 409 });
        const fund = (await db.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE", [settlement.business_fund_id])).rows[0];
        if (!fund || Number(fund.available_amount || 0) < totalFundDebit) throw Object.assign(new Error("The linked business fund does not have enough unallocated KSh for the member reward and HUBSTAR contribution."), { status: 409 });
        const reserve = (await db.query("SELECT funded_balance_kes,outstanding_advances_kes FROM torox_advance_reserve WHERE singleton=true FOR UPDATE")).rows[0];
        if (!reserve || Number(reserve.outstanding_advances_kes) < amount) throw Object.assign(new Error("Reserve exposure is inconsistent; reconciliation stopped."), { status: 409 });
        const fundDebit = await db.query("UPDATE business_funds SET available_amount=available_amount-$1 WHERE id=$2 AND available_amount >= $1 RETURNING id", [totalFundDebit, fund.id]);
        if (!fundDebit.rowCount) throw Object.assign(new Error("Business fund balance changed; reconciliation stopped without completing."), { status: 409 });
        await db.query("UPDATE provider_settlements SET allocated_kes=allocated_kes+$1 WHERE id=$2", [grossKes, settlement.id]);
        const reserveRecovery = await db.query("UPDATE torox_advance_reserve SET funded_balance_kes=funded_balance_kes+$1,outstanding_advances_kes=outstanding_advances_kes-$1,updated_at=now() WHERE singleton=true AND outstanding_advances_kes >= $1 RETURNING funded_balance_kes,outstanding_advances_kes", [amount]);
        if (!reserveRecovery.rowCount) throw Object.assign(new Error("Reserve replenishment could not be recorded safely; reconciliation stopped."), { status: 409 });
        const updated = await db.query("UPDATE torox_member_advances SET status='recovered',recovery_settlement_id=$1,recovered_at=now(),updated_at=now() WHERE id=$2 AND status='credited' RETURNING id,member_id,provider_lead_id,amount_kes,status,recovery_settlement_id,recovered_at", [settlement.id, advance.id]);
        if (!updated.rowCount) throw Object.assign(new Error("Advance changed during reconciliation."), { status: 409 });
        await db.query("INSERT INTO torox_settlement_allocations(provider_lead_id,settlement_id,provider_transaction_id,evidence_reference,recorded_by) VALUES($1,$2,$3,$4,$5)", [lead.id, settlement.id, lead.provider_transaction_id, evidenceReference, req.user.id]);
        if (hubstarContribution > 0) await db.query("INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reference,details) VALUES('commission_contribution',$1,$2,$3,$4,$5::jsonb)", [hubstarContribution, lead.id, fund.id, "hubstar-contribution:" + lead.id, JSON.stringify({ settlementId: settlement.id, ownerShareKes, allocationPercent: 10, reconciledAdvance: true })]);
        const paidLead = await db.query("UPDATE provider_leads SET status='paid',reward_kes=$1,funding_id=$2,settlement_id=$3,paid_by=$4,paid_at=now(),provider_kes_per_usd=$5,member_share_percent=$6,owner_share_percent=$7,owner_share_kes=$8,updated_at=now() WHERE id=$9 AND status='provider_confirmed' RETURNING id", [reward, fund.id, settlement.id, req.user.id, rate, memberShare, ownerShare, ownerShareKes, lead.id]);
        if (!paidLead.rowCount) throw Object.assign(new Error("Provider lead changed during reconciliation; transaction rolled back."), { status: 409 });
        await db.query("INSERT INTO torox_advance_ledger(entry_type,amount_kes,advance_id,reference,evidence_reference,details) VALUES('advance_recovery',$1,$2,$3,$4,$5::jsonb)", [amount, advance.id, "TOROX-ADVANCE-RECOVERY:" + advance.id, evidenceReference, JSON.stringify({ settlementId: settlement.id, businessFundId: fund.id, reconciledBy: req.user.id, grossKes, memberRewardKes: reward, ownerShareKes, hubstarContributionKes: hubstarContribution, kesPerUsd: rate })]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'torox_advance_recovered','torox_member_advance',$2,$3::jsonb)", [req.user.id, advance.id, JSON.stringify({ amountKes: amount, grossKes, ownerShareKes, hubstarContributionKes: hubstarContribution, settlementId: settlement.id, fundId: fund.id })]);
        return { alreadyRecovered: false, advance: updated.rows[0] };
      });
      return json(res, { message: result.alreadyRecovered ? "Advance was already reconciled." : "Advance reconciled against converted Torox settlement funds; member was not paid a second time.", ...result });
    } catch (error) {
      console.error("WORKHUB_TOROX_ADVANCE_RECONCILE_FAILED", { code: error.code || null, status: error.status || 500 });
      return json(res, { error: error.message || "Advance reconciliation failed." }, error.status || 500);
    }
  });

  // Reversal review never debits the member wallet automatically.
  app.post("/api/admin/torox/advance-reserve/:id/reversal-review", auth, admin, async (req, res) => {
    const advanceId = String(req.params.id || "").trim();
    if (!UUID_RE.test(advanceId)) return json(res, { error: "Select a valid advance." }, 400);
    try {
      const result = await tx(async db => {
        const advance = (await db.query("SELECT * FROM torox_member_advances WHERE id=$1 FOR UPDATE", [advanceId])).rows[0];
        if (!advance) throw Object.assign(new Error("Advance not found."), { status: 404 });
        if (advance.status === "reversal_review") return { alreadyReviewed: true, advance };
        if (!["reserved","credited","recovered"].includes(advance.status)) throw Object.assign(new Error("Only an open or previously reconciled Torox advance can enter reversal review."), { status: 409 });
        const lead = (await db.query("SELECT id,provider,status,member_id FROM provider_leads WHERE id=$1 FOR UPDATE", [advance.provider_lead_id])).rows[0];
        if (!lead || lead.provider !== "torox" || !["provider_reversed","reversal_after_payment"].includes(lead.status)) throw Object.assign(new Error("The provider lead has no recorded Torox reversal."), { status: 409 });
        const reserve = (await db.query("SELECT outstanding_advances_kes FROM torox_advance_reserve WHERE singleton=true FOR UPDATE")).rows[0];
        const amount = Number(advance.amount_kes);
        if (advance.status === "reserved" && !advance.reserve_released_at) {
          if (!reserve || Number(reserve.outstanding_advances_kes) < amount) throw Object.assign(new Error("Reserve exposure is inconsistent; review stopped."), { status: 409 });
          await db.query("UPDATE torox_advance_reserve SET outstanding_advances_kes=outstanding_advances_kes-$1,updated_at=now() WHERE singleton=true", [amount]);
          await db.query("UPDATE torox_member_advances SET reserve_released_at=now() WHERE id=$1", [advance.id]);
          await db.query("INSERT INTO torox_advance_ledger(entry_type,amount_kes,advance_id,reference,details) VALUES('advance_release',$1,$2,$3,$4::jsonb)", [amount, advance.id, "TOROX-ADVANCE-RELEASE:" + advance.id, JSON.stringify({ reason: "provider_reversal_before_credit", reviewedBy: req.user.id })]);
        }
        if (advance.status === "recovered") {
          await db.query("INSERT INTO torox_advance_ledger(entry_type,amount_kes,advance_id,reference,details) VALUES('reversal_loss',$1,$2,$3,$4::jsonb)", [amount, advance.id, "TOROX-ADVANCE-POST-RECOVERY-REVERSAL:" + advance.id, JSON.stringify({ reason: "provider_reversal_after_settlement_reconciliation", reviewedBy: req.user.id, walletDebitPerformed: false })]);
        }
        const updated = await db.query("UPDATE torox_member_advances SET status='reversal_review',reversal_review_at=now(),updated_at=now() WHERE id=$1 RETURNING id,member_id,provider_lead_id,amount_kes,status,reserve_released_at,reversal_review_at", [advance.id]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'torox_advance_reversal_review','torox_member_advance',$2,$3::jsonb)", [req.user.id, advance.id, JSON.stringify({ amountKes: amount, wasCredited: advance.status === "credited", walletDebitPerformed: false })]);
        return { alreadyReviewed: false, advance: updated.rows[0], walletDebitPerformed: false };
      });
      return json(res, { message: "Torox reversal recorded for admin review. No automatic member-wallet debit was made.", ...result });
    } catch (error) {
      console.error("WORKHUB_TOROX_ADVANCE_REVERSAL_REVIEW_FAILED", { code: error.code || null, status: error.status || 500 });
      return json(res, { error: error.message || "Reversal review failed." }, error.status || 500);
    }
  });

}

module.exports = {
  ensureToroxAdvanceSchema,
  registerToroxAdvanceAdmin,
  validateReserveFunding,
  validateToroxSettlementMatch,
  validateToroxTransactionEvidence,
  MAX_MEMBER_ADVANCE_KES
};
