"use strict";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function registerCampaignFinanceLedgerInspector(app, { pool, auth, admin, json }) {
  app.get("/api/admin/advertiser/finance-ledger", auth, admin, async (req, res) => {
    const campaignId = String(req.query?.campaignId || "").trim();
    const limitRaw = String(req.query?.limit || "100").trim();
    const limit = Number(limitRaw);
    if (campaignId && !UUID.test(campaignId)) {
      return json(res, { error: "Campaign ID is invalid.", readOnly: true }, 400);
    }
    if (!/^(?:[1-9][0-9]{0,2})$/.test(limitRaw) || !Number.isInteger(limit) || limit > 200) {
      return json(res, { error: "Choose a ledger page size between 1 and 200.", readOnly: true }, 400);
    }

    try {
      const [journals, accounts] = await Promise.all([
        pool.query(`
          SELECT j.id,j.journal_reference,j.idempotency_key,j.journal_type,j.status,
            j.amount_kes::text AS amount_kes,j.currency,j.campaign_id,
            c.campaign_reference,c.campaign_name,j.business_fund_id,
            j.source_type,j.source_id,j.external_reference,j.reversal_of,
            j.memo,j.created_by,j.posted_by,j.created_at,j.posted_at,
            COALESCE(lines.entries,'[]'::json) AS lines
          FROM campaign_finance_journals j
          LEFT JOIN advertiser_campaigns c ON c.id=j.campaign_id
          LEFT JOIN LATERAL (
            SELECT json_agg(json_build_object(
              'lineNumber',l.line_number,
              'accountCode',a.account_code,
              'accountName',a.account_name,
              'accountType',a.account_type,
              'debitKes',l.debit_kes::text,
              'creditKes',l.credit_kes::text,
              'memo',l.line_memo
            ) ORDER BY l.line_number) AS entries
            FROM campaign_finance_journal_lines l
            JOIN campaign_finance_accounts a ON a.id=l.account_id
            WHERE l.journal_id=j.id
          ) lines ON true
          WHERE ($1::uuid IS NULL OR j.campaign_id=$1::uuid)
          ORDER BY j.created_at DESC,j.id DESC
          LIMIT $2
        `, [campaignId || null, limit]),
        pool.query(`
          SELECT id,account_code,account_name,account_type,currency,
            campaign_id,is_control_account,created_at
          FROM campaign_finance_accounts
          ORDER BY is_control_account DESC,account_code ASC
          LIMIT 250
        `)
      ]);
      return json(res, {
        readOnly: true,
        financialBalancesChanged: false,
        memberWalletsChanged: false,
        postingEnabled: false,
        journalCount: journals.rowCount,
        accountCount: accounts.rowCount,
        journals: journals.rows,
        accounts: accounts.rows,
        note: "This inspector displays stored journal headers, line evidence and account definitions only. It does not calculate spendable balances, approve journals, post entries, reserve funds, create payables, or change member wallets."
      });
    } catch (error) {
      console.error("WORKHUB_CAMPAIGN_FINANCE_LEDGER_INSPECTOR_FAILED", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Campaign finance ledger records are temporarily unavailable.", readOnly: true }, 503);
    }
  });
}

module.exports = { registerCampaignFinanceLedgerInspector };
