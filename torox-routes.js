const crypto = require("crypto");
const net = require("node:net");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toroxConfig(env = process.env) {
  return {
    placementId: String(env.TOROX_PLACEMENT_ID || "").trim(),
    appToken: String(env.TOROX_APP_TOKEN || "").trim(),
    placementKey: String(env.TOROX_PLACEMENT_KEY || "").trim(),
    currencyName: String(env.TOROX_CURRENCY_NAME || "KSh").trim(),
    enabled: env.WORKHUB_TOROX_ENABLED === "true" &&
      env.WORKHUB_TOROX_APPROVED === "true" &&
      env.WORKHUB_TOROX_CASH_REDEMPTION_APPROVED === "true"
  };
}

function getToroxRequestIp(req) {
  // Render places the originating client address first in X-Forwarded-For.
  // The postback signature is still mandatory, so this IP check is defense in depth.
  const forwarded = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  const candidates = [forwarded, req?.ip, req?.socket?.remoteAddress]
    .map(value => String(value || "").trim().replace(/^::ffff:/i, ""));
  return candidates.find(candidate => net.isIP(candidate)) || "";
}

function isToroxPostbackTest(query) {
  const q = query || {};
  const conversionId = String(q.conversion_id || "").trim();
  const transactionId = String(q.id || "").trim();
  const offerName = String(q.o_name || "").trim();
  // Torox UI tester currently emits id=100 and labels the offer "Postback Tester".
  // Older/documented tester variants use conversion_id=100 without id.
  return (!transactionId && conversionId === "100") ||
    (transactionId === "100" && offerName.toLowerCase() === "postback tester");
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || "").toLowerCase());
  const right = Buffer.from(String(b || "").toLowerCase());
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verifyToroxPostback({ offerId, userId, signature, placementKey }) {
  if (!offerId || !userId || !signature || !placementKey) return false;
  if (!/^[a-f0-9]{32}$/i.test(String(signature))) return false;
  const expected = crypto.createHash("md5")
    .update(String(offerId) + "-" + String(userId) + "-" + String(placementKey), "utf8")
    .digest("hex");
  return safeEqualHex(expected, signature);
}

function parseToroxPostback(query, config) {
  const q = query || {};
  const transactionId = String(q.id || q.conversion_id || "").trim();
  const offerId = String(q.oid || "").trim();
  const userId = String(q.user_id || "").trim();
  const amountText = String(q.amount ?? "").trim();
  const payoutText = String(q.payout ?? "").trim();
  const currencyName = String(q.currency_name || "").trim();
  const offerName = String(q.o_name || "Torox offer").trim();
  const amount = Number(amountText);
  const payoutUsd = Number(payoutText);

  if (!transactionId || transactionId.length > 200 ||
      !offerId || offerId.length > 100 ||
      !UUID_RE.test(userId) ||
      !/^-?\d+(?:\.\d+)?$/.test(amountText) ||
      !/^-?\d+(?:\.\d+)?$/.test(payoutText) ||
      !Number.isFinite(amount) || !Number.isFinite(payoutUsd) ||
      amount === 0 || payoutUsd === 0 ||
      Math.abs(amount) > 1000000000 || Math.abs(payoutUsd) > 1000000 ||
      currencyName.toUpperCase() !== config.currencyName.toUpperCase()) {
    throw new Error("Invalid Torox postback parameters.");
  }
  if (!verifyToroxPostback({
    offerId,
    userId,
    signature: q.sig,
    placementKey: config.placementKey
  })) {
    throw new Error("Invalid Torox postback signature.");
  }
  return {
    transactionId,
    offerId,
    userId,
    amount,
    payoutUsd,
    currencyName,
    offerName: offerName.slice(0, 180),
    event: String(q.event || "").slice(0, 180),
    raw: {
      id: transactionId,
      oid: offerId,
      user_id: userId,
      amount: amountText,
      currency_name: currencyName,
      payout: payoutText,
      o_name: offerName,
      event: String(q.event || ""),
      package_id: String(q.package_id || ""),
      ip_address: String(q.ip_address || ""),
      click_ts: String(q.click_ts || ""),
      conversion_ts: String(q.conversion_ts || ""),
      signature_verified: true
    }
  };
}

async function ensureToroxSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS torox_postback_events (
      id text PRIMARY KEY,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      offer_id text NOT NULL,
      amount_kes numeric(18,4) NOT NULL,
      payout_usd numeric(18,6) NOT NULL,
      event_type text NOT NULL CHECK(event_type IN ('credit','reversal')),
      matched_provider_lead_id uuid REFERENCES provider_leads(id) ON DELETE RESTRICT,
      raw_event jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS torox_postback_member_created_idx ON torox_postback_events(member_id,created_at DESC)");
}

function registerTorox(app, { pool, auth, tx }) {
  app.get("/api/my/torox/status", auth, (req, res) => {
    const c = toroxConfig();
    const credentialsConfigured = Boolean(c.placementId && c.appToken && c.placementKey);
    const canLaunch = c.enabled && credentialsConfigured;
    return res.json({
      provider: "Torox",
      canLaunch,
      credentialsConfigured,
      message: canLaunch
        ? "Torox is ready. Review the provider terms and consent before opening the offerwall."
        : "Torox is being configured. The placement, credentials and provider approval must be completed before offers can open."
    });
  });
  app.post("/api/my/torox/session", auth, async (req, res) => {
    const c = toroxConfig();
    if (req.body?.consentAccepted !== true) {
      return res.status(400).json({ error: "Review the Torox provider information and provide consent before opening the offerwall." });
    }
    if (!c.enabled || !c.placementId || !c.appToken || !c.placementKey) {
      return res.status(503).json({
        error: "Torox is not ready yet. WORKHUB must finish placement setup, provider approval and secure credential configuration."
      });
    }
    try {
      const endpoint = new URL("https://api.wall.torox.io/partner/session");
      endpoint.searchParams.set("placement_id", c.placementId);
      endpoint.searchParams.set("token", c.appToken);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ player: { uid: String(req.user.id) } }),
        cache: "no-store",
        signal: AbortSignal.timeout(12000)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.ok !== true ||
          typeof payload.wall_url !== "string" ||
          !payload.wall_url.startsWith("https://wall.torox.io/")) {
        console.error("WORKHUB_TOROX_SESSION_FAILED", { status: response.status });
        return res.status(502).json({ error: "Torox could not create an offerwall session. Please try again later." });
      }
      res.set("Cache-Control", "no-store");
      return res.json({ provider: "Torox", wallUrl: payload.wall_url });
    } catch (error) {
      console.error("WORKHUB_TOROX_SESSION_ERROR", { message: error.message });
      return res.status(502).json({ error: "Torox is temporarily unavailable. Please try again later." });
    }
  });

  app.get("/api/providers/torox/postback", async (req, res) => {
    const allowedIps = String(process.env.TOROX_POSTBACK_IP_ALLOWLIST || "44.212.211.226").split(",").map(value => value.trim()).filter(Boolean);
    const requestIp = getToroxRequestIp(req);
    console.info("WORKHUB_TOROX_POSTBACK_RECEIVED", {
      requestIp,
      forwardedForPresent: Boolean(req.headers?.["x-forwarded-for"]),
      host: String(req.headers?.host || "").slice(0, 160),
      queryKeys: Object.keys(req.query || {}).sort()
    });
    if (!allowedIps.includes(requestIp)) {
      console.warn("WORKHUB_TOROX_POSTBACK_REJECTED", { reason: "ip_not_allowlisted", requestIp });
      return res.status(403).type("text").send("0");
    }
    const c = toroxConfig();
    if (!c.placementKey) {
      console.error("WORKHUB_TOROX_POSTBACK_REJECTED", { reason: "placement_key_not_configured" });
      return res.status(503).type("text").send("0");
    }
    let event;
    try {
      event = parseToroxPostback(req.query, c);
    } catch (error) {
      console.warn("WORKHUB_TOROX_POSTBACK_REJECTED", {
        reason: error.message === "Invalid Torox postback signature." ? "signature_invalid" : "parameters_invalid",
        detail: error.message
      });
      return res.status(403).type("text").send("0");
    }

    // Torox documents that its Postback Tester always sends conversion_id=100.
    // Validate the signed payload, acknowledge it, and never create a payable lead.
    if (isToroxPostbackTest(req.query)) {
      return res.status(200).type("text").send("1");
    }

    try {
      await tx(async db => {
        const member = await db.query(
          "SELECT id FROM members WHERE id=$1 AND account_status='active' FOR UPDATE",
          [event.userId]
        );
        if (!member.rowCount) throw new Error("Torox member is missing or inactive.");

        const priorEvent = await db.query(
          "SELECT id FROM torox_postback_events WHERE id=$1 FOR UPDATE",
          [event.transactionId]
        );
        if (priorEvent.rowCount) return;

        if (event.amount > 0 && event.payoutUsd > 0) {
          const priorLead = await db.query(
            "SELECT member_id FROM provider_leads WHERE provider='torox' AND provider_transaction_id=$1 FOR UPDATE",
            [event.transactionId]
          );
          if (priorLead.rowCount && priorLead.rows[0].member_id !== event.userId) {
            throw new Error("Torox transaction member mismatch.");
          }
          if (!priorLead.rowCount) {
            await db.query(
              "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('torox',$1,$2,$3,$4,$5,$6,'KES','provider_confirmed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
              [event.transactionId,event.userId,event.offerId,event.event ? event.offerName + " — " + event.event : event.offerName,event.payoutUsd,event.amount,JSON.stringify(event.raw)]
            );
          }
          await db.query(
            "INSERT INTO torox_postback_events(id,member_id,offer_id,amount_kes,payout_usd,event_type,raw_event) VALUES($1,$2,$3,$4,$5,'credit',$6::jsonb)",
            [event.transactionId,event.userId,event.offerId,event.amount,event.payoutUsd,JSON.stringify(event.raw)]
          );
        } else {
          const original = await db.query(
            "SELECT id,status FROM provider_leads WHERE provider='torox' AND member_id=$1 AND offer_id=$2 AND status IN ('provider_confirmed','paid') AND round(provider_reward_value::numeric,2)=round($3::numeric,2) ORDER BY created_at DESC LIMIT 2 FOR UPDATE",
            [event.userId,event.offerId,Math.abs(event.amount)]
          );
          const matched = original.rowCount === 1 ? original.rows[0] : null;
          if (matched) {
            const nextStatus = matched.status === "paid" ? "reversal_after_payment" : "provider_reversed";
            await db.query("UPDATE provider_leads SET status=$1,updated_at=now() WHERE id=$2",[nextStatus,matched.id]);
          }
          await db.query(
            "INSERT INTO torox_postback_events(id,member_id,offer_id,amount_kes,payout_usd,event_type,matched_provider_lead_id,raw_event) VALUES($1,$2,$3,$4,$5,'reversal',$6,$7::jsonb)",
            [event.transactionId,event.userId,event.offerId,event.amount,event.payoutUsd,matched?.id || null,JSON.stringify({...event.raw,matchedOriginal:!!matched,automaticWalletDebit:false})]
          );
        }
      });
      return res.status(200).type("text").send("1");
    } catch (error) {
      console.error("WORKHUB_TOROX_POSTBACK_ERROR", { message: error.message });
      return res.status(500).type("text").send("0");
    }
  });
}

module.exports = { ensureToroxSchema, registerTorox, toroxConfig, verifyToroxPostback, parseToroxPostback, isToroxPostbackTest, getToroxRequestIp };
