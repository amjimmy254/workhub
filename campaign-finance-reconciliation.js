"use strict";

function asBigInt(value) {
  try { return BigInt(String(value ?? 0)); } catch { return null; }
}

function classifyCampaignFinanceRows(rows) {
  const issues = [];
  let verifiedFundingLinks = 0;
  for (const row of rows) {
    const add = (code, severity, message) => issues.push({
      campaignId: row.campaign_id,
      campaignReference: row.campaign_reference || null,
      code, severity, message
    });
    const rewardBudget = asBigInt(row.reward_budget_kes);
    const campaignBudget = asBigInt(row.campaign_budget_kes);
    const gross = asBigInt(row.fund_gross_amount);
    const netReserved = asBigInt(row.net_posted_reserved_kes);
    const hasFund = Boolean(row.campaign_funding_id && row.fund_external_reference);
    if (row.fund_funding_scope !== "campaign_only") {
      add("campaign_fund_scope_mismatch", "critical", "Campaign is not linked to a fund explicitly isolated for advertiser campaign use.");
    }

    if (row.payment_status === "funded" && !row.payment_business_fund_id) {
      add("funded_invoice_missing_fund_id", "critical", "Provider-confirmed funded invoice has no linked business-fund ID.");
    }
    if (row.payment_business_fund_id !== row.campaign_funding_id) {
      add("campaign_fund_link_mismatch", "critical", "Campaign funding ID does not match the funded invoice's business-fund ID.");
    }
    if (!row.fund_external_reference) {
      add("business_fund_record_missing", "critical", "The campaign's linked business-fund record could not be verified.");
    } else {
      if (row.fund_external_reference !== "WHADFUNDS-" + row.payment_external_reference) {
        add("business_fund_reference_mismatch", "high", "Business-fund reference does not match the advertiser invoice reference.");
      }
      if (rewardBudget === null || gross === null || gross !== rewardBudget) {
        add("business_fund_amount_mismatch", "critical", "Business-fund gross amount does not equal the invoice's member reward budget.");
      }
    }
    if (rewardBudget === null || campaignBudget === null || campaignBudget > rewardBudget) {
      add("campaign_budget_exceeds_funded_budget", "critical", "Campaign budget is invalid or exceeds the invoice's funded reward budget.");
    } else if (row.payment_status === "funded" && row.payment_business_fund_id === row.campaign_funding_id &&
               hasFund && row.fund_funding_scope === "campaign_only" &&
               row.fund_external_reference === "WHADFUNDS-" + row.payment_external_reference && gross === rewardBudget) {
      verifiedFundingLinks++;
    }

    const launchRequiresReserve = ["reserved", "live", "paused"].includes(row.launch_status);
    if (launchRequiresReserve && (netReserved === null || netReserved < (campaignBudget ?? 0n))) {
      add("launch_reservation_not_ledger_backed", "critical", "Launch control is marked reserved/live/paused, but posted campaign-ledger reserve evidence does not cover the campaign budget. The earlier manual attestation is not a cash reservation.");
    }
    if (row.launch_status === "live" && (netReserved === null || netReserved < (campaignBudget ?? 0n))) {
      add("live_campaign_without_ledger_reserve", "critical", "Campaign is marked live without sufficient posted campaign-ledger reserve evidence.");
    }
  }
  return { campaignsAudited: rows.length, verifiedFundingLinks, issues };
}

async function registerCampaignFinanceReconciliation(app, {pool,auth,admin,json}) {
  app.get("/api/admin/advertiser/finance-reconciliation", auth, admin, async (req, res) => {
    try {
      const [campaignResult, invoiceResult, legacyTaskFundingResult] = await Promise.all([
        pool.query(`
          SELECT c.id AS campaign_id,c.campaign_reference,c.status AS campaign_status,
            c.budget_kes AS campaign_budget_kes,p.status AS payment_status,
            p.external_reference AS payment_external_reference,
            p.reward_budget_kes,p.business_fund_id AS payment_business_fund_id,
            c.funding_id AS campaign_funding_id,
            bf.external_reference AS fund_external_reference,
            bf.funding_scope AS fund_funding_scope,
            bf.gross_amount AS fund_gross_amount,
            bf.available_amount AS fund_available_amount,
            bf.reserved_amount AS fund_reserved_amount,
            l.status AS launch_status,l.reserved_budget_kes AS launch_attested_budget_kes,
            COALESCE(j.net_reserved_kes,0)::text AS net_posted_reserved_kes,
            COALESCE(j.reserve_journal_count,0)::int AS reserve_journal_count
          FROM advertiser_campaigns c
          JOIN advertiser_campaign_payments p ON p.id=c.payment_id
          LEFT JOIN business_funds bf ON bf.id=c.funding_id
          LEFT JOIN campaign_launch_controls l ON l.campaign_id=c.id
          LEFT JOIN LATERAL (
            SELECT
              SUM(CASE WHEN journal_type='campaign_reserve' THEN amount_kes
                       WHEN journal_type='campaign_release' THEN -amount_kes
                       ELSE 0 END) AS net_reserved_kes,
              COUNT(*) FILTER(WHERE journal_type='campaign_reserve') AS reserve_journal_count
            FROM campaign_finance_journals
            WHERE campaign_id=c.id AND status='posted'
          ) j ON true
          ORDER BY c.created_at DESC
          LIMIT 500
        `),
        pool.query(`
          SELECT p.id AS payment_id,p.external_reference,p.reward_budget_kes,p.paid_at
          FROM advertiser_campaign_payments p
          LEFT JOIN advertiser_campaigns c ON c.payment_id=p.id
          WHERE p.status='funded' AND c.id IS NULL
          ORDER BY p.paid_at DESC NULLS LAST
          LIMIT 200
        `),
        pool.query(`
          SELECT t.id AS task_id,t.title,t.funding_id,bf.external_reference,
            bf.gross_amount,bf.available_amount,bf.reserved_amount,t.reserved_reward_total
          FROM tasks t JOIN business_funds bf ON bf.id=t.funding_id
          WHERE bf.funding_scope='campaign_only'
          ORDER BY t.created_at DESC LIMIT 200
        `)
      ]);
      const classified = classifyCampaignFinanceRows(campaignResult.rows);
      const manualLaunchControls = campaignResult.rows
        .filter(r => ["reserved","live","paused"].includes(r.launch_status))
        .map(r => ({
          campaignId: r.campaign_id,
          campaignReference: r.campaign_reference,
          status: r.launch_status,
          manuallyAttestedBudgetKes: r.launch_attested_budget_kes,
          postedNetReserveKes: r.net_posted_reserved_kes
        }));
      return json(res, {
        readOnly: true,
        financialBalancesChanged: false,
        memberWalletsChanged: false,
        campaignsAudited: classified.campaignsAudited,
        verifiedFundingLinks: classified.verifiedFundingLinks,
        issues: classified.issues,
        fundedInvoicesAwaitingCampaign: invoiceResult.rows,
        legacyTaskFundingConflicts: legacyTaskFundingResult.rows.map(r => ({...r, severity:"critical", note:"A task references an advertiser campaign-only fund. This may be a legacy cross-use; investigate and reconcile manually before changing any balances."})),
        manualLaunchControls,
        note: "This report compares stored records only. Business-fund available/reserved balances are not treated as campaign-specific cash. Legacy task references to campaign-only funds are surfaced for manual investigation. Manual launch attestations are not cash reservations. No ledger entries, balances, wallets, or payouts are changed."
      });
    } catch (e) {
      console.error("WORKHUB_CAMPAIGN_FINANCE_RECONCILIATION_FAILED", {code:e?.code || "UNKNOWN"});
      return json(res, {error:"Campaign finance reconciliation is temporarily unavailable.", readOnly:true}, 503);
    }
  });
}

module.exports = { asBigInt, classifyCampaignFinanceRows, registerCampaignFinanceReconciliation };
