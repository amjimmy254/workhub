const crypto = require("crypto");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

function callbackSecret(env = process.env) {
  return String(env.THEOREMREACH_SECRET_KEY || "").trim();
}

function verifyTheoremReachUrl(req, secret, publicUrl = process.env.WORKHUB_PUBLIC_URL) {
  if (!secret || !publicUrl) return false;
  const raw = String(req.originalUrl || "");
  const marker = raw.lastIndexOf("&hash=");
  if (marker < 0) return false;
  const supplied = raw.slice(marker + 6).split("&", 1)[0];
  if (!supplied || supplied.length > 128) return false;
  let base;
  try {
    const origin = new URL(publicUrl).origin;
    base = origin + raw.slice(0, marker);
  } catch {
    return false;
  }
  const digest = crypto.createHmac("sha1", secret).update(base, "utf8").digest();
  const hex = digest.toString("hex");
  const base64 = digest.toString("base64");
  const base64url = base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return safeEqual(hex.toLowerCase(), supplied.toLowerCase()) ||
    safeEqual(base64, supplied) ||
    safeEqual(base64url, supplied);
}


function verifyTheoremReachEvent(req, secret, env = process.env) {
  if (!secret) return false;
  const configuredUrl = String(env.THEOREMREACH_EVENT_URL || "").trim();
  const publicUrl = String(env.WORKHUB_PUBLIC_URL || "").replace(/\/+$/, "");
  const registeredUrl = configuredUrl || (publicUrl ? publicUrl + "/api/providers/theoremreach/events" : "");
  if (!registeredUrl) return false;

  // TheoremReach signs the complete callback URL including enc_salt, but
  // excluding the trailing hash parameter. The JSON body is not signed.
  const rawUrl = String(req.originalUrl || "");
  const marker = rawUrl.lastIndexOf("&hash=");
  if (marker < 0) return false;
  const supplied = rawUrl.slice(marker + 6).split("&", 1)[0];
  if (!supplied || supplied.length > 128) return false;

  let expectedPrefix;
  try {
    const configured = new URL(registeredUrl);
    const requestPathAndQuery = rawUrl.slice(0, marker);
    const requestPath = requestPathAndQuery.split("?", 1)[0];
    if (requestPath !== configured.pathname) return false;
    expectedPrefix = configured.origin + requestPathAndQuery;
  } catch {
    return false;
  }

  const digest = crypto.createHmac("sha1", secret).update(expectedPrefix, "utf8").digest();
  const expected = digest.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return safeEqual(expected, supplied);
}
async function autoCreditTheoremReach(db, transactionId, ledger) {
  if (process.env.WORKHUB_THEOREMREACH_AUTO_CREDIT !== "true" || process.env.WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED !== "true" || process.env.WORKHUB_THEOREMREACH_AGGREGATION_APPROVED !== "true") return false;
  const lead = (await db.query(
    "SELECT * FROM provider_leads WHERE provider='theoremreach' AND provider_transaction_id=$1 FOR UPDATE",
    [transactionId]
  )).rows[0];
  if (!lead || lead.status !== "provider_confirmed") return lead?.status === "paid";

  const payoutUsd = Number(lead.provider_payout_usd || 0);
  const reward = Math.round(Number(lead.provider_reward_value || 0));
  const settings = (await db.query(
    "SELECT provider_kes_per_usd FROM workhub_finance_settings WHERE singleton=true FOR SHARE"
  )).rows[0];
  const rate = Number(settings?.provider_kes_per_usd ?? 130);
  const grossKes = Math.round(payoutUsd * rate);
  if (!Number.isFinite(payoutUsd) || payoutUsd <= 0 || !Number.isFinite(rate) || rate <= 0 ||
      !Number.isSafeInteger(reward) || reward < 1 || !Number.isSafeInteger(grossKes) ||
      grossKes < reward) return false;

  const ownerShareKes = grossKes - reward;
  const hubstarContribution = Math.floor(ownerShareKes * 0.10);
  const totalFundDebit = reward + hubstarContribution;
  const funding = (await db.query(
    "SELECT ps.id AS settlement_id,ps.kes_amount,ps.allocated_kes,bf.id AS fund_id,bf.available_amount " +
    "FROM provider_settlements ps JOIN business_funds bf ON bf.id=ps.business_fund_id " +
    "WHERE ps.status='converted' AND ps.provider_name ILIKE '%theoremreach%' " +
    "AND ps.allocated_kes + $1 <= ps.kes_amount AND bf.available_amount >= $2 " +
    "ORDER BY ps.converted_at ASC LIMIT 1 FOR UPDATE OF ps,bf",
    [grossKes, totalFundDebit]
  )).rows[0];
  if (!funding) return false;

  const wallet = (await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE", [lead.member_id])).rows[0];
  if (!wallet) return false;
  const next = Number(wallet.earnings_balance) + reward;
  await db.query("UPDATE business_funds SET available_amount=available_amount-$1 WHERE id=$2", [totalFundDebit, funding.fund_id]);
  await db.query("UPDATE provider_settlements SET allocated_kes=allocated_kes+$1 WHERE id=$2", [grossKes, funding.settlement_id]);
  if (hubstarContribution > 0) {
    await db.query(
      "INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reference,details) " +
      "VALUES('commission_contribution',$1,$2,$3,$4,$5::jsonb) ON CONFLICT(reference) DO NOTHING",
      [hubstarContribution, lead.id, funding.fund_id, "hubstar-contribution:" + lead.id,
       JSON.stringify({ settlementId: funding.settlement_id, ownerShareKes, allocationPercent: 10, automatic: true })]
    );
  }
  await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3", [next, next, wallet.id]);
  await ledger(db, {
    memberId: lead.member_id, walletId: wallet.id, bucket: "earnings", type: "provider_task_reward",
    amount: reward, balance: next, reference: "provider-reward:" + lead.id,
    description: "Automatically approved TheoremReach survey reward"
  });
  await db.query(
    "UPDATE provider_leads SET status='paid',reward_kes=$1,funding_id=$2,settlement_id=$3,paid_by=NULL,paid_at=now()," +
    "provider_kes_per_usd=$4,member_share_percent=NULL,owner_share_percent=NULL,owner_share_kes=$5," +
    "raw_event=raw_event || $6::jsonb,updated_at=now() WHERE id=$7",
    [reward, funding.fund_id, funding.settlement_id, rate, ownerShareKes,
     JSON.stringify({ automatic_credit: true, automatic_credit_at: new Date().toISOString() }), lead.id]
  );
  await db.query(
    "INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Survey reward credited',$2,'task_review')",
    [lead.member_id, "Your verified TheoremReach survey reward of KSh " + reward.toLocaleString("en-KE") + " has been added to your WORKHUB earnings."]
  );
  return true;
}

function registerTheoremReach(app, { pool, tx, auth, ledger }) {
  app.post("/api/my/theoremreach-wall", auth, async (req, res) => {
    try {
      if (req.body?.consentAccepted !== true) return res.status(400).json({ error: "Please review TheoremReach's privacy notice and provide consent before opening surveys." });
      const env = process.env;
      const partnerId = String(env.THEOREMREACH_PARTNER_ID || env.THEOREMREACH_PLACEMENT_ID || "").trim();
      if (env.WORKHUB_THEOREMREACH_APPROVED !== "true" || env.WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED !== "true" || env.WORKHUB_THEOREMREACH_AGGREGATION_APPROVED !== "true" || !env.THEOREMREACH_APP_ID || !env.THEOREMREACH_API_KEY || !env.THEOREMREACH_SECRET_KEY || !/^[A-Za-z0-9_-]{1,128}$/.test(partnerId)) {
        return res.status(503).json({ error: "TheoremReach is not fully configured for launch yet." });
      }
      const memberId = String(req.user && req.user.id || "").trim();
      if (!UUID_RE.test(memberId)) return res.status(401).json({ error: "Please sign in again." });
      const transactionId = crypto.randomUUID();
      const params = new URLSearchParams({
        api_key: String(env.THEOREMREACH_API_KEY).trim(),
        user_id: memberId,
        transaction_id: transactionId,
        currency_name_plural: "Shillings",
        currency_name_singular: "Shilling",
        exchange_rate: "70",
        external_id: memberId,
        partner_id: partnerId,
        placement_id: partnerId
      });
      const baseUrl = "https://theoremreach.com/respondent_entry/direct?" + params.toString();
      const signature = crypto.createHmac("sha1", callbackSecret(env)).update(baseUrl, "utf8").digest("base64")
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "").replace(/\n/g, "");
      const url = baseUrl + "&hash=" + signature;
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,$3,$4,$5,now())",
        [transactionId, memberId, partnerId, "TheoremReach survey", "theoremreach-survey-consent-2026-12-25"]
      );
      return res.json({ provider: "TheoremReach", url });
    } catch (e) {
      console.error("WORKHUB_THEOREMREACH_LAUNCH_ERROR", e);
      return res.status(500).json({ error: "Could not open TheoremReach right now." });
    }
  });

  const rewardCallback = async (req, res) => {
    try {
      const secret = callbackSecret();
      if (!secret) return res.status(503).type("text").send("provider not configured");
      if (!verifyTheoremReachUrl(req, secret)) return res.status(403).type("text").send("invalid signature");

      const q = req.method === "POST" ? { ...(req.query || {}), ...(req.body || {}) } : (req.query || {});
      if (String(q.debug || "").toLowerCase() === "true") return res.status(200).type("text").send("debug ignored");

      const transactionId = String(q.transaction_id || q.tx_id || "").trim();
      const click = transactionId ? (await pool.query(
        "SELECT member_id,offer_id,offer_name FROM provider_offer_clicks WHERE click_token=$1 AND created_at>now()-interval '90 days'",
        [transactionId]
      )).rows[0] : null;
      const memberId = String(q.user_id || q.external_id || (click && click.member_id) || "").trim();
      if (click && memberId !== String(click.member_id)) return res.status(400).type("text").send("transaction member mismatch");
      const rewardRaw = String(q.reward ?? "").trim();
      const payoutRaw = String(q.currency ?? q.reward_amount_in_dollars ?? q.payout ?? "").trim();
      const reward = Number(rewardRaw);
      const payoutUsd = Number(payoutRaw);
      const reversal = String(q.reversal || "").toLowerCase() === "true";
      const offerId = String(q.offer_id || q.campaign_id || (click && click.offer_id) || q.partner_id || "theoremreach-survey").slice(0, 180);
      const offerName = String(q.offer_name || (click && click.offer_name) || (String(q.offer || "").toLowerCase() === "true" ? "TheoremReach offer" : "TheoremReach survey")).slice(0, 180);
      const event = {
        user_id: memberId, tx_id: transactionId, reward: rewardRaw,
        currency: payoutRaw, reversal, offer_id: offerId,
        offer_name: offerName, debug: q.debug || null,
        signature_verified: true
      };

      if (!UUID_RE.test(memberId) || !transactionId || transactionId.length > 200 ||
          !/^-?(?:\d+)(?:\.\d{1,8})?$/.test(rewardRaw) || !Number.isFinite(reward) ||
          Math.abs(reward) > 1000000000 || !Number.isFinite(payoutUsd) ||
          Math.abs(payoutUsd) > 1000000000 || (!reversal && (reward <= 0 || payoutUsd <= 0))) {
        return res.status(400).type("text").send("invalid callback");
      }

      await tx(async db => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["theoremreach:" + transactionId]);
        const member = (await db.query("SELECT id FROM members WHERE id=$1 AND account_status='active' FOR SHARE", [memberId])).rows[0];
        if (!member) throw Error("TheoremReach member is not an active WORKHUB account.");
        const prior = (await db.query("SELECT * FROM provider_leads WHERE provider='theoremreach' AND provider_transaction_id=$1 FOR UPDATE", [transactionId])).rows[0];

        if (reversal) {
          if (prior) {
            if (prior.member_id !== memberId) throw Error("TheoremReach transaction member mismatch.");
            const nextStatus = ["paid", "reversal_after_payment"].includes(prior.status) ? "reversal_after_payment" : "provider_reversed";
            await db.query(
              "UPDATE provider_leads SET status=$1,raw_event=raw_event || $2::jsonb,updated_at=now() WHERE id=$3",
              [nextStatus, JSON.stringify({ ...event, reversal: true }), prior.id]
            );
          } else {
            await db.query(
              "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('theoremreach',$1,$2,$3,$4,$5,$6,'WORKHUB KSh','provider_reversed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
              [transactionId, memberId, offerId, offerName, Math.max(0, payoutUsd), Math.abs(reward), JSON.stringify(event)]
            );
          }
          return;
        }

        if (prior) {
          if (prior.member_id !== memberId) throw Error("TheoremReach transaction member mismatch.");
          if (["provider_reversed", "reversal_after_payment", "rejected"].includes(prior.status)) return;
          await db.query(
            "UPDATE provider_leads SET provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency='WORKHUB KSh',offer_id=$3,task_name=$4,raw_event=raw_event || $5::jsonb,updated_at=now() WHERE id=$6",
            [payoutUsd, reward, offerId, offerName, JSON.stringify(event), prior.id]
          );
          await autoCreditTheoremReach(db, transactionId, ledger);
          return;
        }

        await db.query(
          "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('theoremreach',$1,$2,$3,$4,$5,$6,'WORKHUB KSh','provider_confirmed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
          [transactionId, memberId, offerId, offerName, payoutUsd, reward, JSON.stringify(event)]
        );
        await autoCreditTheoremReach(db, transactionId, ledger);
      });
      return res.status(200).type("text").send("ok");
    } catch (e) {
      console.error("WORKHUB_THEOREMREACH_CALLBACK_ERROR", e);
      return res.status(500).type("text").send("retry");
    }
  };

  const eventWebhook = async (req, res) => {
    try {
      const secret = callbackSecret();
      if (!secret) return res.status(503).type("text").send("provider not configured");
      if (!verifyTheoremReachEvent(req, secret)) return res.status(403).type("text").send("invalid signature");
      let body;
      try { body = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).type("text").send("invalid event body"); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).type("text").send("invalid event body");
      // The publisher Event Webhook uses a { data: {...} } envelope.
      // Its reversal entries identify the original transaction by transaction_id.
      const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : body;
      const eventType = String(data.event_type || "").toLowerCase();
      const reversed = Array.isArray(data.reversed_transactions) ? data.reversed_transactions : [];
      if (eventType === "ban") {
        // A ban notification is not a transaction reversal. Record/acknowledge it,
        // but do not automatically suspend a WORKHUB account or alter wallet funds.
        return res.status(200).type("text").send("ok");
      }
      if (eventType !== "reversal") return res.status(200).type("text").send("ignored");
      const txIds = [...new Set(reversed.map(item => typeof item === "string" ? item : String(item?.transaction_id || "")).filter(x => x && x.length <= 200))];
      if (!txIds.length) return res.status(200).type("text").send("ok");

      await tx(async db => {
        for (const transactionId of txIds) {
          await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["theoremreach:" + transactionId]);
          const prior = (await db.query("SELECT * FROM provider_leads WHERE provider='theoremreach' AND provider_transaction_id=$1 FOR UPDATE", [transactionId])).rows[0];
          if (!prior) continue;
          const nextStatus = ["paid", "reversal_after_payment"].includes(prior.status) ? "reversal_after_payment" : "provider_reversed";
          await db.query(
            "UPDATE provider_leads SET status=$1,raw_event=raw_event || $2::jsonb,updated_at=now() WHERE id=$3",
            [nextStatus, JSON.stringify({ theoremreach_event_type: eventType, event_verified: true, event_user_id: data.user_id || null, external_transaction_id: data.external_transaction_id || null, reversed_transaction_id: transactionId }), prior.id]
          );
        }
      });
      return res.status(200).type("text").send("ok");
    } catch (e) {
      console.error("WORKHUB_THEOREMREACH_EVENT_ERROR", e);
      return res.status(500).type("text").send("retry");
    }
  };

  app.get("/api/providers/theoremreach/callback", rewardCallback);
  app.post("/api/providers/theoremreach/callback", rewardCallback);
  app.post("/api/providers/theoremreach/events", eventWebhook);
}

module.exports = { registerTheoremReach, verifyTheoremReachUrl, verifyTheoremReachEvent };
