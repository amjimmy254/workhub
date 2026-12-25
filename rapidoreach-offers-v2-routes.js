const crypto = require("crypto");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  return "{" + Object.keys(value).sort((a, b) => a.localeCompare(b))
    .map(key => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
}

function safeHexEqual(expected, supplied) {
  if (!/^[a-f0-9]{64}$/i.test(String(supplied || ""))) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(String(supplied).toLowerCase(), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyOffersV2Callback(req, env = process.env) {
  const secret = String(env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET || "");
  // Single-key development mode: verify the supplied key ID is present, then
  // authenticate the request with the one configured secret. Production key
  // overlap/rotation should configure an explicit expected key ID.
  const expectedKeyId = String(env.RAPIDOREACH_OFFERS_V2_CALLBACK_KEY_ID || "");
  const keyId = String(req.get("X-RapidReach-Key-Id") || "");
  const timestamp = String(req.get("X-RapidReach-Timestamp") || "");
  const nonce = String(req.get("X-RapidReach-Nonce") || "");
  const signature = String(req.get("X-RapidReach-Signature") || "");
  const idempotencyKey = String(req.get("Idempotency-Key") || "");
  if (!secret || !keyId || (expectedKeyId && keyId !== expectedKeyId) || !timestamp || !nonce ||
      !/^[a-f0-9]{16,128}$/i.test(nonce) || !idempotencyKey || idempotencyKey.length > 200) return false;
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time) || Math.abs(Date.now() - time) > 10 * 60 * 1000) return false;
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const expected = crypto.createHmac("sha256", secret)
    .update(timestamp + "." + nonce + "." + canonicalJson(body), "utf8").digest("hex");
  return safeHexEqual(expected, signature);
}

async function ensureRapidReachOffersV2Schema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapidoreach_offers_v2_events (
      id bigserial PRIMARY KEY,
      idempotency_key text NOT NULL UNIQUE,
      transaction_id text NOT NULL,
      original_transaction_id text,
      callback_type text NOT NULL,
      placement_id text NOT NULL,
      ad_slot_id text NOT NULL,
      external_user_id text NOT NULL,
      member_id uuid,
      campaign_id text,
      virtual_amount_minor_units bigint NOT NULL,
      virtual_currency text NOT NULL,
      usd_payout_micros bigint NOT NULL,
      provider_status text NOT NULL,
      sandbox boolean NOT NULL DEFAULT false,
      occurred_at timestamptz,
      processing_status text NOT NULL DEFAULT 'awaiting_reconciliation',
      payload jsonb NOT NULL,
      received_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(transaction_id, callback_type)
    );
    CREATE TABLE IF NOT EXISTS rapidoreach_offers_v2_nonces (
      key_id text NOT NULL,
      nonce text NOT NULL,
      received_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(key_id, nonce)
    );
    CREATE TABLE IF NOT EXISTS rapidoreach_offers_v2_consents (
      member_id uuid PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      ad_slot_id text NOT NULL,
      consent_version text NOT NULL,
      consented_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS rapidoreach_offers_v2_events_status_idx
      ON rapidoreach_offers_v2_events(processing_status, received_at DESC);
  `);
}

function registerRapidReachOffersV2(app, { pool, tx, json, auth }) {
  const placementId = "plc_rSesc066qjp";
  const adSlotId = "slot_ikt1ThqEVGf";
  const placementIdConfigured = placementId;
  const adSlotIdConfigured = adSlotId;
  const enabled = () => String(process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED || "").toLowerCase() === "true" && process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_APPROVED === "true" && process.env.WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED === "true";

  app.get("/api/my/rapidoreach-offers-v2/status", auth, (req, res) => {
    return json(res, {
      enabled: enabled(),
      placementStatus: enabled() ? "enabled" : "pending_provider_approval",
      message: enabled()
        ? "RapidoReach Offers V2 is available."
        : "RapidoReach is still reviewing the WORKHUB offer placement."
    });
  });

  app.post("/api/my/rapidoreach-offers-v2/session", auth, async (req, res) => {
    try {
      if (!enabled()) return json(res, {
        error: "RapidoReach is still reviewing the WORKHUB offer placement. Offers will open here after approval."
      }, 503);
      if (req.body?.consentAccepted !== true) {
        return json(res, { error: "Please provide consent before opening RapidoReach offers." }, 400);
      }

      await pool.query(
        "INSERT INTO rapidoreach_offers_v2_consents(member_id,placement_id,ad_slot_id,consent_version) VALUES($1,$2,$3,$4) " +
        "ON CONFLICT(member_id) DO UPDATE SET placement_id=EXCLUDED.placement_id,ad_slot_id=EXCLUDED.ad_slot_id,consent_version=EXCLUDED.consent_version,consented_at=now()",
        [req.user.id, placementId, adSlotId, "rapidoreach-offers-v2-consent-2026-12-22"]
      );

      const response = await fetch("https://www.rapidoreach.com/sdk/v2/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placementId,
          adSlotId,
          externalUserId: String(req.user.id),
          platform: "web",
          sdkVersion: "2.0.0",
          packageBundleOrDomain: "workhub.co.ke",
          environment: "production",
          consent: "GRANTED"
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("WORKHUB_RAPIDOREACH_OFFERS_V2_SESSION_FAILED", { status: response.status });
        return json(res, { error: "RapidoReach could not create an offer session. Please try again later." }, 502);
      }
      const hostedUrl = String(data.hostedOfferwallUrl || "");
      let parsedUrl;
      try { parsedUrl = new URL(hostedUrl); } catch {}
      if (!parsedUrl || parsedUrl.protocol !== "https:" ||
          !(parsedUrl.hostname === "rapidoreach.com" || parsedUrl.hostname.endsWith(".rapidoreach.com"))) {
        console.error("WORKHUB_RAPIDOREACH_OFFERS_V2_INVALID_HOSTED_URL");
        return json(res, { error: "RapidoReach returned an invalid offerwall session." }, 502);
      }
      return json(res, { hostedOfferwallUrl: parsedUrl.toString() });
    } catch (error) {
      console.error("WORKHUB_RAPIDOREACH_OFFERS_V2_SESSION_ERROR", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "RapidoReach offers are temporarily unavailable. Please try again." }, 502);
    }
  });

  app.post("/api/providers/rapidoreach/offers-v2/callback", async (req, res) => {
    try {
      if (!verifyOffersV2Callback(req)) return json(res, { error: "Invalid or expired callback signature." }, 401);
      const body = req.body;
      const callbackType = String(body.callbackType || "");
      const transactionId = String(body.transactionId || "");
      const placementId = String(body.placementId || "");
      const adSlotId = String(body.adSlotId || "");
      const externalUserId = String(body.externalUserId || "");
      const currency = String(body.virtualCurrency || "");
      const amount = Number(body.virtualAmountMinorUnits);
      const payout = Number(body.usdPayoutMicros);
      const status = String(body.status || "");
      const sandbox = body.sandbox === true;
      const idempotencyKey = String(req.get("Idempotency-Key") || "");
      const expectedStatus = {
        REWARD_PENDING: "PENDING",
        REWARD_CONFIRMED: "CONFIRMED",
        REWARD_REVERSED: "REVERSED"
      }[callbackType];
      if (body.schemaVersion !== "2.0.0" ||
          !expectedStatus || status !== expectedStatus ||
          placementId !== placementIdConfigured || adSlotId !== adSlotIdConfigured ||
          currency !== "Coins" ||
          !transactionId || transactionId.length > 200 ||
          !UUID_RE.test(externalUserId) ||
          !idempotencyKey || idempotencyKey.length > 200 ||
          !Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000000 ||
          !Number.isSafeInteger(payout) || payout <= 0 || payout > 1000000000000 ||
          (callbackType === "REWARD_REVERSED" &&
            (!String(body.originalTransactionId || "") || String(body.originalTransactionId).length > 200)) ||
          (callbackType !== "REWARD_REVERSED" && body.originalTransactionId)) {
        return json(res, { error: "Callback payload is incomplete or does not match the WORKHUB placement configuration." }, 400);
      }
      const memberId = externalUserId;
      const member = await pool.query(
        "SELECT id FROM members WHERE id=$1 AND account_status='active'",
        [memberId]
      );
      if (!member.rowCount) return json(res, { error: "Callback member identity is not recognized." }, 404);
      const occurredAt = body.occurredAt ? new Date(body.occurredAt) : null;
      if (occurredAt && Number.isNaN(occurredAt.getTime())) return json(res, { error: "Invalid occurredAt timestamp." }, 400);
      const keyId = String(req.get("X-RapidReach-Key-Id") || "");
      const nonce = String(req.get("X-RapidReach-Nonce") || "");
      const inserted = await tx(async db => {
        await db.query("DELETE FROM rapidoreach_offers_v2_nonces WHERE received_at < now() - interval '24 hours'");
        const nonceResult = await db.query(
          "INSERT INTO rapidoreach_offers_v2_nonces(key_id,nonce) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING nonce",
          [keyId, nonce]
        );
        if (!nonceResult.rowCount) {
          const replayed = await db.query(
            "SELECT id,payload FROM rapidoreach_offers_v2_events WHERE idempotency_key=$1 OR (transaction_id=$2 AND callback_type=$3) LIMIT 1",
            [idempotencyKey, transactionId, callbackType]
          );
          if (replayed.rowCount && canonicalJson(replayed.rows[0].payload) === canonicalJson(body)) {
            return { duplicate: true, eventId: replayed.rows[0].id };
          }
          return { replay: true };
        }
        const result = await db.query(
          "INSERT INTO rapidoreach_offers_v2_events(idempotency_key,transaction_id,original_transaction_id,callback_type,placement_id,ad_slot_id,external_user_id,member_id,campaign_id,virtual_amount_minor_units,virtual_currency,usd_payout_micros,provider_status,sandbox,occurred_at,processing_status,payload) " +
          "VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'awaiting_reconciliation',$16::jsonb) " +
          "ON CONFLICT DO NOTHING RETURNING id",
          [idempotencyKey, transactionId, body.originalTransactionId || null, callbackType, placementId, adSlotId,
            externalUserId, memberId, body.campaignId || null, amount, currency, payout, status, sandbox,
            occurredAt, JSON.stringify(body)]
        );
        if (result.rowCount) return { duplicate: false, eventId: result.rows[0].id };
        const prior = await db.query(
          "SELECT id,payload FROM rapidoreach_offers_v2_events WHERE idempotency_key=$1 OR (transaction_id=$2 AND callback_type=$3) LIMIT 1",
          [idempotencyKey, transactionId, callbackType]
        );
        if (!prior.rowCount) throw new Error("Callback insert conflicted but the existing event could not be read.");
        if (canonicalJson(prior.rows[0].payload) !== canonicalJson(body)) return { conflict: true, eventId: prior.rows[0].id };
        return { duplicate: true, eventId: prior.rows[0].id };
      });
      if (inserted.replay) return json(res, { error: "Callback nonce has already been used." }, 409);
      if (inserted.conflict) return json(res, { error: "Callback transaction or idempotency key was already used with a different payload." }, 409);
      return json(res, {
        accepted: true,
        duplicate: inserted.duplicate,
        eventId: inserted.eventId,
        processing: "awaiting_reconciliation",
        walletCredited: false,
        sandbox
      }, 200);
    } catch (error) {
      console.error("WORKHUB_RAPIDOREACH_OFFERS_V2_CALLBACK_ERROR", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Callback could not be durably recorded; provider may retry." }, 500);
    }
  });
}

module.exports = { canonicalJson, verifyOffersV2Callback, ensureRapidReachOffersV2Schema, registerRapidReachOffersV2 };
