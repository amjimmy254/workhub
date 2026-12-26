"use strict";

const crypto = require("crypto");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function adGemConfig(env = process.env) {
  return {
    postbackKey: String(env.ADGEM_POSTBACK_KEY || "").trim(),
    appId: String(env.ADGEM_APP_ID || "").trim()
  };
}

function verifyAdGemSignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0 || !secret || !signature) return false;
  const supplied = String(signature).trim();
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(supplied, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function validAmount(value, { allowZero = false } = {}) {
  const n = Number(value);
  return Number.isFinite(n) && n >= (allowZero ? 0 : Number.MIN_VALUE) && n <= 1e12;
}

function registerAdGem(app, { pool }) {
  app.post("/api/webhooks/adgem", async (req, res) => {
    const config = adGemConfig();
    if (!config.postbackKey || !config.appId) {
      return res.status(503).json({ error: "AdGem postback is not configured." });
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!verifyAdGemSignature(rawBody, req.get("Signature"), config.postbackKey)) {
      return res.status(401).json({ error: "Invalid AdGem postback signature." });
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return res.status(400).json({ error: "Invalid AdGem postback JSON." });
    }

    const data = payload && typeof payload.data === "object" && payload.data ? payload.data : {};
    const requestId = String(payload.request_id || "").trim();
    const timestamp = Number(payload.timestamp);
    const appId = String(data.app_id || "").trim();
    const conversionId = String(data.conversion_id || "").trim();
    const playerId = String(data.player_id || "").trim();
    const conversionType = String(data.conversion_type || "").trim().toLowerCase();
    const amount = Number(data.amount);
    const payout = Number(data.payout);

    if (!requestId || requestId.length > 200 || !Number.isSafeInteger(timestamp) ||
        Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
      return res.status(400).json({ error: "AdGem postback request metadata is invalid or expired." });
    }
    if (appId !== config.appId) return res.status(403).json({ error: "AdGem app ID does not match this WORKHUB integration." });
    if (!conversionId || conversionId.length > 200 || !UUID_RE.test(playerId) ||
        !["reward", "install"].includes(conversionType) ||
        !validAmount(amount) || !validAmount(payout, { allowZero: true }) ||
        !data.campaign_id || String(data.campaign_id).length > 200) {
      return res.status(400).json({ error: "AdGem conversion data is incomplete or invalid." });
    }

    try {
      const member = await pool.query(
        "SELECT id FROM members WHERE id=$1 AND account_status='active' LIMIT 1",
        [playerId]
      );
      if (!member.rowCount) return res.status(200).json({ received: true, ignored: true, reason: "unknown_or_inactive_player" });

      const offerId = String(data.offer_id || data.campaign_id);
      const offerName = String(data.offer_name || data.goal_name || ("AdGem campaign " + data.campaign_id))
        .replace(/[\\u0000-\\u001f\\u007f]/g, " ").slice(0, 240);
      const rawEvent = {
        provider: "adgem",
        request_id: requestId,
        timestamp,
        conversion_type: conversionType,
        app_id: appId,
        campaign_id: String(data.campaign_id),
        conversion_id: conversionId,
        player_id: playerId,
        amount,
        payout,
        payout_cents: Number.isFinite(Number(data.payout_cents)) ? Number(data.payout_cents) : null,
        country: data.country == null ? null : String(data.country).slice(0, 8),
        goal_id: data.goal_id == null ? null : String(data.goal_id),
        goal_name: data.goal_name == null ? null : String(data.goal_name).slice(0, 240),
        offer_id: data.offer_id == null ? null : String(data.offer_id),
        offer_name: data.offer_name == null ? null : String(data.offer_name).slice(0, 240),
        all_goals_completed: typeof data.all_goals_completed === "boolean" ? data.all_goals_completed : null
      };

      // Store provider-confirmed conversions for reconciliation. Never credit a wallet
      // directly from a callback: WORKHUB's approved provider settlement workflow owns payout.
      await pool.query(
        "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) " +
        "VALUES('adgem',$1,$2,$3,$4,$5,$6,'ADGEM_VIRTUAL_CURRENCY','provider_confirmed',$7::jsonb) " +
        "ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
        [conversionId, playerId, offerId, offerName, payout, amount, JSON.stringify(rawEvent)]
      );
      return res.status(200).json({ received: true });
    } catch (error) {
      console.error("WORKHUB_ADGEM_POSTBACK_FAILED", { code: error?.code || "UNKNOWN" });
      return res.status(500).json({ error: "AdGem postback could not be recorded; retry is safe." });
    }
  });
}

module.exports = { adGemConfig, verifyAdGemSignature, registerAdGem };
