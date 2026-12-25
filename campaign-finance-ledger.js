"use strict";

// Campaign business-finance ledger foundation.
// This module deliberately exposes no posting, reservation, release, refund,
// payable-accrual, wallet, or payout API. It only creates an empty schema and
// exports pure validation helpers for the later independently reviewed ledger.

const JOURNAL_TYPES = new Set([
  "funding_recognition",
  "campaign_reserve",
  "campaign_release",
  "publisher_payable_accrual",
  "publisher_payable_reversal",
  "advertiser_refund",
  "chargeback",
  "manual_adjustment"
]);

const ACCOUNT_TYPES = new Set(["asset", "liability", "equity", "revenue", "expense"]);

function validateBalancedJournal(amountKes, lines) {
  if (!Number.isSafeInteger(amountKes) || amountKes <= 0) {
    throw new Error("Journal amount must be a positive whole-KSh integer.");
  }
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new Error("A journal requires at least two lines.");
  }
  let debits = 0;
  let credits = 0;
  for (const line of lines) {
    const debit = line?.debitKes ?? 0;
    const credit = line?.creditKes ?? 0;
    if (!Number.isSafeInteger(debit) || !Number.isSafeInteger(credit) ||
        debit < 0 || credit < 0 || (debit === 0) === (credit === 0)) {
      throw new Error("Each journal line must contain either a positive debit or a positive credit.");
    }
    debits += debit;
    credits += credit;
    if (!Number.isSafeInteger(debits) || !Number.isSafeInteger(credits)) {
      throw new Error("Journal totals exceed the safe KSh integer range.");
    }
  }
  if (debits !== amountKes || credits !== amountKes) {
    throw new Error("Journal is not balanced to its stated amount.");
  }
  return { amountKes, debitTotalKes: debits, creditTotalKes: credits, balanced: true };
}


function validateJournalApproval(input) {
  const createdBy = String(input?.createdBy || "").trim();
  const approvedBy = String(input?.approvedBy || "").trim();
  const approvalReference = String(input?.approvalReference || "").trim();
  if (!createdBy || !approvedBy) throw new Error("Journal creator and independent finance approver are required.");
  if (createdBy === approvedBy) throw new Error("The journal creator cannot approve their own journal.");
  if (approvalReference.length < 8 || approvalReference.length > 300) {
    throw new Error("A verifiable finance approval evidence reference is required.");
  }
  if (input?.status && input.status !== "draft") {
    throw new Error("Finance approval must be recorded while the journal remains a draft.");
  }
  return Object.freeze({ createdBy, approvedBy, approvalReference, approved: true, financialBalancesChanged: false });
}

function validateJournalPosting(input) {
  const createdBy = String(input?.createdBy || "").trim();
  const approvedBy = String(input?.approvedBy || "").trim();
  const postedBy = String(input?.postedBy || "").trim();
  if (!createdBy || !approvedBy || !postedBy) throw new Error("Journal creator, approver and poster are required.");
  if (createdBy === approvedBy || createdBy === postedBy || approvedBy === postedBy) {
    throw new Error("Journal creator, approver and poster must be three different administrators.");
  }
  return Object.freeze({ createdBy, approvedBy, postedBy, postingAuthorized: true, financialBalancesChanged: false });
}

function validateCampaignAllocationRelease(input) {
  const createdBy = String(input?.createdBy || "").trim();
  const releasedBy = String(input?.releasedBy || "").trim();
  const releaseApprovedBy = String(input?.releaseApprovedBy || "").trim();
  const approvalReference = String(input?.releaseApprovalReference || "").trim();
  if (!createdBy || !releasedBy || !releaseApprovedBy) throw new Error("Allocation creator, release approver and releaser are required.");
  if (createdBy === releasedBy || createdBy === releaseApprovedBy || releasedBy === releaseApprovedBy) {
    throw new Error("Allocation creator, release approver and releaser must be three different administrators.");
  }
  if (approvalReference.length < 8 || approvalReference.length > 300) throw new Error("A verifiable reserve-release approval evidence reference is required.");
  return Object.freeze({ createdBy, releasedBy, releaseApprovedBy, approvalReference, releaseAuthorized: true, financialBalancesChanged: false });
}

function validateCampaignFundingAllocation(input) {
  const paymentStatus = String(input?.paymentStatus || "");
  const campaignId = String(input?.campaignId || "").trim();
  const paymentId = String(input?.paymentId || "").trim();
  const paymentFundId = String(input?.paymentBusinessFundId || "").trim();
  const campaignFundId = String(input?.campaignFundingId || "").trim();
  const amountKes = input?.allocationAmountKes;
  const invoiceBudgetKes = input?.invoiceRewardBudgetKes;
  const campaignBudgetKes = input?.campaignBudgetKes;
  if (paymentStatus !== "funded") throw new Error("Campaign allocation requires a provider-confirmed funded invoice.");
  if (!campaignId || !paymentId || !paymentFundId || !campaignFundId || paymentFundId !== campaignFundId) throw new Error("Campaign, invoice, and matching funding identifiers are required.");
  for (const [label, value] of [["allocation", amountKes], ["invoice reward budget", invoiceBudgetKes], ["campaign budget", campaignBudgetKes]]) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new Error(label + " must be a positive whole-KSh safe integer.");
  }
  if (amountKes > invoiceBudgetKes || amountKes > campaignBudgetKes) throw new Error("Allocation cannot exceed either the funded invoice reward budget or the campaign budget.");
  return Object.freeze({ campaignId, paymentId, businessFundId: campaignFundId, amountKes, currency: "KES", status: "proposed", financialBalancesChanged: false });
}


function prepareCampaignAllocationPreview(input) {
  const proposal = validateCampaignFundingAllocation(input);
  const existingInvoiceAllocationsKes = input?.existingInvoiceAllocationsKes ?? 0;
  const existingCampaignAllocationsKes = input?.existingCampaignAllocationsKes ?? 0;
  for (const [label, value] of [
    ["existing invoice allocations", existingInvoiceAllocationsKes],
    ["existing campaign allocations", existingCampaignAllocationsKes]
  ]) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(label + " must be a non-negative whole-KSh safe integer.");
    }
  }
  const invoiceRemainingKes = input.invoiceRewardBudgetKes - existingInvoiceAllocationsKes;
  const campaignRemainingKes = input.campaignBudgetKes - existingCampaignAllocationsKes;
  if (invoiceRemainingKes < proposal.amountKes || campaignRemainingKes < proposal.amountKes) {
    throw new Error("Requested allocation exceeds the remaining invoice or campaign budget.");
  }
  return Object.freeze({
    previewOnly: true,
    campaignId: proposal.campaignId,
    paymentId: proposal.paymentId,
    businessFundId: proposal.businessFundId,
    amountKes: proposal.amountKes,
    currency: "KES",
    invoiceRemainingAfterPreviewKes: invoiceRemainingKes - proposal.amountKes,
    campaignRemainingAfterPreviewKes: campaignRemainingKes - proposal.amountKes,
    wouldCreateAllocation: true,
    ledgerEntriesCreated: false,
    businessFundBalanceChanged: false,
    financialBalancesChanged: false,
    memberWalletsChanged: false,
    payoutCreated: false
  });
}

function validateCampaignAllocationTransition(currentStatus, nextStatus, actorMemberId, createdByMemberId) {
  const allowed = { proposed: new Set(["allocated", "cancelled"]), allocated: new Set(["released"]), released: new Set(), cancelled: new Set() };
  if (!allowed[currentStatus] || !allowed[currentStatus].has(nextStatus)) throw new Error("Invalid campaign funding allocation state transition.");
  if (nextStatus === "allocated" && createdByMemberId && actorMemberId === createdByMemberId) throw new Error("A different administrator must approve the campaign allocation.");
  if (!actorMemberId) throw new Error("An authenticated administrator is required.");
  return { currentStatus, nextStatus, allowed: true };
}

async function ensureCampaignFinanceLedgerSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_finance_accounts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      account_code text NOT NULL UNIQUE CHECK(length(account_code) BETWEEN 3 AND 80),
      account_name text NOT NULL CHECK(length(account_name) BETWEEN 3 AND 160),
      account_type text NOT NULL CHECK(account_type IN ('asset','liability','equity','revenue','expense')),
      currency char(3) NOT NULL DEFAULT 'KES' CHECK(currency='KES'),
      campaign_id uuid REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      is_control_account boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK(is_control_account = false OR campaign_id IS NULL)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_finance_journals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      journal_reference text NOT NULL UNIQUE,
      idempotency_key text NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 12 AND 180),
      journal_type text NOT NULL CHECK(journal_type IN (
        'funding_recognition','campaign_reserve','campaign_release',
        'publisher_payable_accrual','publisher_payable_reversal',
        'advertiser_refund','chargeback','manual_adjustment'
      )),
      status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','posted')),
      amount_kes bigint NOT NULL CHECK(amount_kes > 0),
      currency char(3) NOT NULL DEFAULT 'KES' CHECK(currency='KES'),
      campaign_id uuid REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      business_fund_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      source_type text NOT NULL CHECK(length(source_type) BETWEEN 2 AND 80),
      source_id text NOT NULL CHECK(length(source_id) BETWEEN 1 AND 180),
      external_reference text,
      reversal_of uuid UNIQUE REFERENCES campaign_finance_journals(id) ON DELETE RESTRICT,
      memo text NOT NULL CHECK(length(memo) BETWEEN 8 AND 1000),
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      approved_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      approved_at timestamptz,
      approval_reference text,
      posted_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      created_at timestamptz NOT NULL DEFAULT now(),
      posted_at timestamptz,
      CHECK((status='posted' AND posted_by IS NOT NULL AND posted_at IS NOT NULL) OR status<>'posted'),
      CHECK((approved_by IS NULL AND approved_at IS NULL AND approval_reference IS NULL) OR
            (approved_by IS NOT NULL AND approved_at IS NOT NULL AND length(trim(approval_reference)) BETWEEN 8 AND 300)),
      CHECK(approved_by IS NULL OR approved_by <> created_by),
      CHECK(reversal_of IS NULL OR journal_type IN ('publisher_payable_reversal','advertiser_refund','chargeback','manual_adjustment'))
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_finance_journals_campaign_idx ON campaign_finance_journals(campaign_id,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_finance_journals_fund_idx ON campaign_finance_journals(business_fund_id,created_at DESC)");
  await pool.query("ALTER TABLE campaign_finance_journals ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES members(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE campaign_finance_journals ADD COLUMN IF NOT EXISTS approved_at timestamptz");
  await pool.query("ALTER TABLE campaign_finance_journals ADD COLUMN IF NOT EXISTS approval_reference text");
  await pool.query(`
    DO $approval_migration$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='campaign_finance_journal_approval_complete') THEN
        ALTER TABLE campaign_finance_journals ADD CONSTRAINT campaign_finance_journal_approval_complete
          CHECK((approved_by IS NULL AND approved_at IS NULL AND approval_reference IS NULL) OR
                (approved_by IS NOT NULL AND approved_at IS NOT NULL AND length(trim(approval_reference)) BETWEEN 8 AND 300));
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='campaign_finance_journal_approval_separate') THEN
        ALTER TABLE campaign_finance_journals ADD CONSTRAINT campaign_finance_journal_approval_separate
          CHECK(approved_by IS NULL OR approved_by <> created_by);
      END IF;
    END $approval_migration$;
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_finance_journals_status_idx ON campaign_finance_journals(status,created_at DESC)");
  await pool.query(`
    CREATE OR REPLACE FUNCTION workhub_guard_campaign_finance_journal_approval()
    RETURNS trigger LANGUAGE plpgsql AS $function$
    BEGIN
      IF TG_OP='INSERT' THEN
        IF NEW.status <> 'draft' OR NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL OR NEW.approval_reference IS NOT NULL THEN
          RAISE EXCEPTION 'A journal must be created as an unapproved draft' USING ERRCODE='23514';
        END IF;
        RETURN NEW;
      END IF;
      IF OLD.approved_by IS NOT NULL THEN
        IF NEW.approved_by IS DISTINCT FROM OLD.approved_by OR
           NEW.approved_at IS DISTINCT FROM OLD.approved_at OR
           NEW.approval_reference IS DISTINCT FROM OLD.approval_reference THEN
          RAISE EXCEPTION 'Journal approval evidence is immutable' USING ERRCODE='55000';
        END IF;
        IF NEW.journal_reference IS DISTINCT FROM OLD.journal_reference OR
           NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
           NEW.journal_type IS DISTINCT FROM OLD.journal_type OR
           NEW.amount_kes IS DISTINCT FROM OLD.amount_kes OR
           NEW.currency IS DISTINCT FROM OLD.currency OR
           NEW.campaign_id IS DISTINCT FROM OLD.campaign_id OR
           NEW.business_fund_id IS DISTINCT FROM OLD.business_fund_id OR
           NEW.source_type IS DISTINCT FROM OLD.source_type OR
           NEW.source_id IS DISTINCT FROM OLD.source_id OR
           NEW.external_reference IS DISTINCT FROM OLD.external_reference OR
           NEW.reversal_of IS DISTINCT FROM OLD.reversal_of OR
           NEW.memo IS DISTINCT FROM OLD.memo OR
           NEW.created_by IS DISTINCT FROM OLD.created_by THEN
          RAISE EXCEPTION 'Approved journal details are immutable; create a new draft' USING ERRCODE='55000';
        END IF;
      END IF;
      IF OLD.approved_by IS NULL AND NEW.approved_by IS NOT NULL THEN
        IF OLD.status <> 'draft' OR NEW.status <> 'draft' OR NEW.approved_at IS NULL OR
           length(trim(COALESCE(NEW.approval_reference,''))) NOT BETWEEN 8 AND 300 OR
           NEW.approved_by=NEW.created_by THEN
          RAISE EXCEPTION 'Journal approval requires a separate approver, evidence and draft status' USING ERRCODE='23514';
        END IF;
      END IF;
      IF (NEW.approved_by IS NULL) <> (NEW.approved_at IS NULL) OR
         (NEW.approved_by IS NULL) <> (NEW.approval_reference IS NULL) THEN
        RAISE EXCEPTION 'Journal approval evidence must be complete' USING ERRCODE='23514';
      END IF;
      IF NEW.status='posted' AND (NEW.approved_by IS NULL OR NEW.approved_at IS NULL OR
         NEW.posted_by IS NULL OR NEW.posted_at IS NULL OR NEW.posted_by=NEW.created_by OR NEW.posted_by=NEW.approved_by) THEN
        RAISE EXCEPTION 'Posting requires creator, approver and poster to be three different administrators' USING ERRCODE='23514';
      END IF;
      RETURN NEW;
    END;
    $function$;
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_finance_journal_approval_guard ON campaign_finance_journals");
  await pool.query(`CREATE TRIGGER campaign_finance_journal_approval_guard BEFORE INSERT OR UPDATE ON campaign_finance_journals FOR EACH ROW EXECUTE FUNCTION workhub_guard_campaign_finance_journal_approval()`);
  // Campaign-specific allocations are separate from shared business_funds totals.
  // Schema only: this stage creates no allocation rows and moves no money.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_funding_allocations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL UNIQUE REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      payment_id uuid NOT NULL UNIQUE REFERENCES advertiser_campaign_payments(id) ON DELETE RESTRICT,
      business_fund_id uuid NOT NULL REFERENCES business_funds(id) ON DELETE RESTRICT,
      allocation_amount_kes bigint NOT NULL CHECK(allocation_amount_kes > 0),
      currency char(3) NOT NULL DEFAULT 'KES' CHECK(currency='KES'),
      status text NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','allocated','released','cancelled')),
      idempotency_key text NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 12 AND 180),
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      approved_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      created_at timestamptz NOT NULL DEFAULT now(),
      approved_at timestamptz,
      released_at timestamptz,
      CHECK(approved_by IS NULL OR created_by IS NULL OR approved_by <> created_by),
      CHECK((status='allocated' AND approved_by IS NOT NULL AND approved_at IS NOT NULL) OR status<>'allocated')
    )
  `);
  await pool.query("ALTER TABLE campaign_funding_allocations ADD COLUMN IF NOT EXISTS released_by uuid REFERENCES members(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE campaign_funding_allocations ADD COLUMN IF NOT EXISTS release_approved_by uuid REFERENCES members(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE campaign_funding_allocations ADD COLUMN IF NOT EXISTS release_approved_at timestamptz");
  await pool.query("ALTER TABLE campaign_funding_allocations ADD COLUMN IF NOT EXISTS release_approval_reference text");
  await pool.query(`
    DO $release_migration$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='campaign_funding_allocation_release_evidence_complete') THEN
        ALTER TABLE campaign_funding_allocations ADD CONSTRAINT campaign_funding_allocation_release_evidence_complete
          CHECK(status <> 'released' OR
            (released_at IS NOT NULL AND released_by IS NOT NULL AND release_approved_by IS NOT NULL AND
             release_approved_at IS NOT NULL AND length(trim(release_approval_reference)) BETWEEN 8 AND 300 AND
             released_by <> created_by AND release_approved_by <> created_by AND released_by <> release_approved_by)) NOT VALID;
      END IF;
    END $release_migration$;
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_funding_allocations_fund_idx ON campaign_funding_allocations(business_fund_id,status)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_funding_allocation_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      allocation_id uuid NOT NULL REFERENCES campaign_funding_allocations(id) ON DELETE RESTRICT,
      event_type text NOT NULL CHECK(event_type IN ('proposed','approved','released','cancelled')),
      amount_kes bigint NOT NULL CHECK(amount_kes > 0),
      idempotency_key text NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 12 AND 180),
      actor_member_id uuid REFERENCES members(id) ON DELETE RESTRICT,
      evidence_reference text,
      memo text NOT NULL CHECK(length(memo) BETWEEN 8 AND 1000),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_funding_allocation_events_allocation_idx ON campaign_funding_allocation_events(allocation_id,created_at)");
  // Enforce allocation state transitions and immutable event evidence at DB level.
  await pool.query(`
    CREATE OR REPLACE FUNCTION workhub_guard_campaign_funding_allocation()
    RETURNS trigger LANGUAGE plpgsql AS $function$
    BEGIN
      IF NEW.campaign_id <> OLD.campaign_id OR NEW.payment_id <> OLD.payment_id OR
         NEW.business_fund_id <> OLD.business_fund_id OR NEW.allocation_amount_kes <> OLD.allocation_amount_kes OR
         NEW.currency <> OLD.currency OR NEW.idempotency_key <> OLD.idempotency_key OR
         NEW.created_by IS DISTINCT FROM OLD.created_by OR
         (OLD.status <> 'proposed' AND NEW.approved_by IS DISTINCT FROM OLD.approved_by) OR
         (OLD.status <> 'proposed' AND NEW.approved_at IS DISTINCT FROM OLD.approved_at) OR
         (OLD.status <> 'allocated' AND (NEW.released_at IS DISTINCT FROM OLD.released_at OR
          NEW.released_by IS DISTINCT FROM OLD.released_by OR
          NEW.release_approved_by IS DISTINCT FROM OLD.release_approved_by OR
          NEW.release_approved_at IS DISTINCT FROM OLD.release_approved_at OR
          NEW.release_approval_reference IS DISTINCT FROM OLD.release_approval_reference)) THEN
        RAISE EXCEPTION 'Campaign allocation identity and amount are immutable' USING ERRCODE='55000';
      END IF;
      IF NEW.status IS NOT DISTINCT FROM OLD.status AND
         (NEW.approved_by IS DISTINCT FROM OLD.approved_by OR NEW.approved_at IS DISTINCT FROM OLD.approved_at OR
          NEW.released_at IS DISTINCT FROM OLD.released_at OR
          NEW.released_by IS DISTINCT FROM OLD.released_by OR
          NEW.release_approved_by IS DISTINCT FROM OLD.release_approved_by OR
          NEW.release_approved_at IS DISTINCT FROM OLD.release_approved_at OR
          NEW.release_approval_reference IS DISTINCT FROM OLD.release_approval_reference) THEN
        RAISE EXCEPTION 'Allocation approval and release metadata can change only during a valid state transition' USING ERRCODE='55000';
      END IF;
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status='proposed' AND NEW.status='allocated' THEN
          IF NEW.approved_by IS NULL OR NEW.approved_at IS NULL OR
             (OLD.created_by IS NOT NULL AND NEW.approved_by=OLD.created_by) THEN
            RAISE EXCEPTION 'Allocation approval requires a separate approver and timestamp' USING ERRCODE='23514';
          END IF;
        ELSIF OLD.status='proposed' AND NEW.status='cancelled' THEN
          IF NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL OR NEW.released_at IS NOT NULL THEN
            RAISE EXCEPTION 'Cancelled proposal cannot carry approval or release metadata' USING ERRCODE='23514';
          END IF;
        ELSIF OLD.status='allocated' AND NEW.status='released' THEN
          IF NEW.released_at IS NULL OR NEW.released_by IS NULL OR NEW.release_approved_by IS NULL OR
             NEW.release_approved_at IS NULL OR length(trim(COALESCE(NEW.release_approval_reference,''))) NOT BETWEEN 8 AND 300 OR
             NEW.released_by=OLD.created_by OR NEW.release_approved_by=OLD.created_by OR
             NEW.released_by=NEW.release_approved_by THEN
            RAISE EXCEPTION 'Allocation release requires independent three-party approval, releaser and evidence' USING ERRCODE='23514';
          END IF;
        ELSE RAISE EXCEPTION 'Invalid campaign funding allocation state transition: % -> %',OLD.status,NEW.status USING ERRCODE='23514';
        END IF;
      END IF;
      RETURN NEW;
    END;
    $function$;
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_funding_allocation_guard ON campaign_funding_allocations");
  await pool.query(`CREATE TRIGGER campaign_funding_allocation_guard BEFORE UPDATE ON campaign_funding_allocations FOR EACH ROW EXECUTE FUNCTION workhub_guard_campaign_funding_allocation()`);
  await pool.query(`
    CREATE OR REPLACE FUNCTION workhub_prevent_campaign_allocation_event_mutation()
    RETURNS trigger LANGUAGE plpgsql AS $function$
    BEGIN RAISE EXCEPTION 'Campaign allocation events are append-only' USING ERRCODE='55000'; END;
    $function$;
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_funding_allocation_event_immutable ON campaign_funding_allocation_events");
  await pool.query(`CREATE TRIGGER campaign_funding_allocation_event_immutable BEFORE UPDATE OR DELETE ON campaign_funding_allocation_events FOR EACH ROW EXECUTE FUNCTION workhub_prevent_campaign_allocation_event_mutation()`);



  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_finance_journal_lines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      journal_id uuid NOT NULL REFERENCES campaign_finance_journals(id) ON DELETE RESTRICT,
      line_number smallint NOT NULL CHECK(line_number > 0),
      account_id uuid NOT NULL REFERENCES campaign_finance_accounts(id) ON DELETE RESTRICT,
      debit_kes bigint NOT NULL DEFAULT 0 CHECK(debit_kes >= 0),
      credit_kes bigint NOT NULL DEFAULT 0 CHECK(credit_kes >= 0),
      line_memo text,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(journal_id,line_number),
      CHECK((debit_kes > 0 AND credit_kes = 0) OR (credit_kes > 0 AND debit_kes = 0))
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_finance_journal_lines_account_idx ON campaign_finance_journal_lines(account_id,journal_id)");

  // Database-level backstop: a journal cannot be posted unless its debits and
  // credits both equal the journal header amount. The trigger is deferred so
  // a future reviewed posting transaction can insert all lines atomically.
  await pool.query(`
    CREATE OR REPLACE FUNCTION workhub_check_campaign_journal_balance()
    RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE target_id uuid; journal_row campaign_finance_journals%ROWTYPE;
            debit_total numeric; credit_total numeric;
    BEGIN
      IF TG_TABLE_NAME = 'campaign_finance_journals' THEN
        IF TG_OP = 'DELETE' THEN target_id := OLD.id; ELSE target_id := NEW.id; END IF;
      ELSE
        IF TG_OP = 'DELETE' THEN target_id := OLD.journal_id; ELSE target_id := NEW.journal_id; END IF;
      END IF;
      SELECT * INTO journal_row FROM campaign_finance_journals WHERE id=target_id;
      IF NOT FOUND OR journal_row.status <> 'posted' THEN
        RETURN NULL;
      END IF;
      SELECT COALESCE(SUM(debit_kes),0),COALESCE(SUM(credit_kes),0)
        INTO debit_total,credit_total
        FROM campaign_finance_journal_lines WHERE journal_id=target_id;
      IF debit_total <> journal_row.amount_kes OR credit_total <> journal_row.amount_kes THEN
        RAISE EXCEPTION 'Campaign finance journal % is not balanced to KSh %',target_id,journal_row.amount_kes
          USING ERRCODE='23514';
      END IF;
      RETURN NULL;
    END;
    $$;
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_finance_journal_balance_header ON campaign_finance_journals");
  await pool.query(`
    CREATE CONSTRAINT TRIGGER campaign_finance_journal_balance_header
    AFTER INSERT OR UPDATE ON campaign_finance_journals
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
    EXECUTE FUNCTION workhub_check_campaign_journal_balance()
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_finance_journal_balance_lines ON campaign_finance_journal_lines");
  await pool.query(`
    CREATE CONSTRAINT TRIGGER campaign_finance_journal_balance_lines
    AFTER INSERT OR UPDATE OR DELETE ON campaign_finance_journal_lines
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
    EXECUTE FUNCTION workhub_check_campaign_journal_balance()
  `);

  // Posted accounting evidence is append-only. Corrections must be represented
  // by a new reversal/adjustment journal, never by editing historical entries.
  await pool.query(`
    CREATE OR REPLACE FUNCTION workhub_prevent_posted_campaign_journal_mutation()
    RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE target_id uuid; journal_status text; journal_approver uuid;
    BEGIN
      IF TG_TABLE_NAME = 'campaign_finance_journals' THEN
        target_id := OLD.id;
      ELSE
        target_id := OLD.journal_id;
      END IF;
      SELECT status,approved_by INTO journal_status,journal_approver FROM campaign_finance_journals WHERE id=target_id;
      IF journal_status = 'posted' OR
         (TG_TABLE_NAME='campaign_finance_journal_lines' AND journal_approver IS NOT NULL) OR
         (TG_TABLE_NAME='campaign_finance_journals' AND TG_OP='DELETE' AND journal_approver IS NOT NULL) THEN
        RAISE EXCEPTION 'Posted campaign finance journals are immutable; create a reversal journal'
          USING ERRCODE='55000';
      END IF;
      IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
      RETURN NEW;
    END;
    $$;
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_finance_journal_immutable ON campaign_finance_journals");
  await pool.query(`
    CREATE TRIGGER campaign_finance_journal_immutable
    BEFORE UPDATE OR DELETE ON campaign_finance_journals
    FOR EACH ROW EXECUTE FUNCTION workhub_prevent_posted_campaign_journal_mutation()
  `);
  await pool.query("DROP TRIGGER IF EXISTS campaign_finance_journal_lines_immutable ON campaign_finance_journal_lines");
  await pool.query(`
    CREATE TRIGGER campaign_finance_journal_lines_immutable
    BEFORE UPDATE OR DELETE ON campaign_finance_journal_lines
    FOR EACH ROW EXECUTE FUNCTION workhub_prevent_posted_campaign_journal_mutation()
  `);
}

module.exports = { JOURNAL_TYPES, ACCOUNT_TYPES, validateBalancedJournal, validateJournalApproval, validateJournalPosting, validateCampaignAllocationRelease, validateCampaignFundingAllocation, prepareCampaignAllocationPreview, validateCampaignAllocationTransition, ensureCampaignFinanceLedgerSchema };
