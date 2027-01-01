const crypto = require("node:crypto");
const net = require("node:net");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADSWEDMEDIA_POSTBACK_IP = "162.0.222.57";

function adswedMediaConfig(env = process.env) {
  const publicKey = String(env.ADSWEDMEDIA_PUBLIC_KEY || "").trim();
  const secretKey = String(env.ADSWEDMEDIA_SECRET_KEY || "").trim();
  const approved = env.WORKHUB_ADSWEDMEDIA_APPROVED === "true";
  const cashRedemptionApproved = env.WORKHUB_ADSWEDMEDIA_CASH_REDEMPTION_APPROVED === "true";
  const kenyaApproved = env.WORKHUB_ADSWEDMEDIA_KE_APPROVED === "true";
  const enabled = env.WORKHUB_ADSWEDMEDIA_ENABLED === "true";
  const ready = enabled && approved && cashRedemptionApproved && kenyaApproved &&
    /^[A-Za-z0-9_-]{4,100}$/.test(publicKey) && secretKey.length >= 16;
  return { publicKey, secretKey, approved, cashRedemptionApproved, kenyaApproved, enabled, ready };
}

function verifyAdswedMediaSignature({ subId, transId, reward, signature, secretKey }) {
  if (!subId || !transId || reward === undefined || reward === null || !signature || !secretKey) return false;
  if (!/^[a-f0-9]{32}$/i.test(String(signature))) return false;
  const expected = crypto.createHash("md5")
    .update(String(subId) + String(transId) + String(reward) + String(secretKey), "utf8")
    .digest("hex");
  const left = Buffer.from(expected.toLowerCase());
  const right = Buffer.from(String(signature).toLowerCase());
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function adswedMediaRequestIp(req) {
  // Express trust-proxy is fixed to one hop in server.js (Render's edge proxy).
  // req.ip is derived from the forwarding chain with that trust boundary;
  // never parse arbitrary X-Forwarded-For values directly.
  const candidates = [req?.ip, req?.socket?.remoteAddress]
    .map(value => String(value || "").trim().replace(/^::ffff:/i, ""));
  return candidates.find(value => net.isIP(value)) || "";
}

function registerAdswedMedia(app, { pool, auth }) {
  app.get("/api/my/adswedmedia/status", auth, (_req, res) => {
    const config = adswedMediaConfig();
    return res.json({
      provider: "AdSwedMedia",
      canLaunch: config.ready,
      credentialsConfigured: Boolean(config.publicKey && config.secretKey),
      approvalRecorded: config.approved,
      cashRedemptionPermissionRecorded: config.cashRedemptionApproved,
      kenyaApprovalRecorded: config.kenyaApproved,
      message: config.ready
        ? "AdSwedMedia is configured. Review the provider notice before opening its offerwall."
        : "AdSwedMedia remains unavailable until publisher approval, written KSh cash-redemption permission, Kenya approval and server-side credentials are configured."
    });
  });

  app.post("/api/my/adswedmedia/session", auth, async (req, res) => {
    if (req.body?.consentAccepted !== true) {
      return res.status(400).json({ error: "Review the AdSwedMedia provider notice and accept it before opening the offerwall." });
    }
    const config = adswedMediaConfig();
    if (!config.ready) {
      return res.status(503).json({ error: "AdSwedMedia is not ready. Provider permissions and secure credentials must be completed first." });
    }
    try {
      const member = (await pool.query(
        "SELECT id FROM members WHERE id=$1 AND account_status='active'",
        [req.user.id]
      )).rows[0];
      if (!member) return res.status(403).json({ error: "An active WORKHUB member account is required." });
      return res.json({
        provider: "AdSwedMedia",
        url: "https://adswedmedia.com/offer/" + encodeURIComponent(config.publicKey) + "/" + encodeURIComponent(String(member.id))
      });
    } catch (error) {
      console.error("WORKHUB_ADSWEDMEDIA_SESSION_ERROR", error);
      return res.status(500).json({ error: "The AdSwedMedia offerwall could not be opened." });
    }
  });

  const postback = async (req, res) => {
    try {
      const config = adswedMediaConfig();
      if (!config.secretKey) return res.status(503).type("text").send("provider not configured");
      const q = req.query || {};

      // AdSwedMedia's Setup-page Postback Tester uses a separate unsigned
      // payload (user_id, reward, transid, type=test). Acknowledge it only
      // after validating its shape; never persist it or credit
      // a member. Real conversions continue through the signed S2S contract.
      if (String(q.type || "").toLowerCase() === "test") {
        // Setup tester variants use subId (production callback field) and may
        // send a zero reward. Accept both documented field spellings for tests.
        const testUserId = String(q.subId || q.user_id || "").trim();
        const testTransactionId = String(q.transId || q.transid || "").trim();
        const testRewardText = String(q.reward ?? "").trim();
        if (!UUID_RE.test(testUserId) || !testTransactionId ||
            testTransactionId.length > 200 ||
            !/^(?:\d+)(?:\.\d+)?$/.test(testRewardText) ||
            !Number.isFinite(Number(testRewardText)) || Number(testRewardText) < 0 ||
            Number(testRewardText) > 1000000000) {
          return res.status(400).type("text").send("invalid test callback");
        }
        console.info("WORKHUB_ADSWEDMEDIA_TEST_POSTBACK_RECEIVED");
        return res.status(200).type("text").send("OK");
      }

      const remoteIp = adswedMediaRequestIp(req);
      if (remoteIp !== ADSWEDMEDIA_POSTBACK_IP) {
        // Record only network-path diagnostics; never log callback query data,
        // member IDs, signatures, provider keys or reward details.
        const forwardedFor = String(req?.headers?.["x-forwarded-for"] || "")
          .split(",").map(value => value.trim()).filter(value => net.isIP(value)).slice(0, 5);
        console.warn("WORKHUB_ADSWEDMEDIA_POSTBACK_IP_REJECTED", {
          expressClientIp: remoteIp || null,
          expressIps: Array.isArray(req?.ips) ? req.ips.slice(0, 5) : [],
          socketRemoteAddress: String(req?.socket?.remoteAddress || "").replace(/^::ffff:/i, "") || null,
          forwardedFor
        });
        return res.status(403).type("text").send("IP not allowed");
      }

      const subId = String(q.subId || "").trim();
      const transId = String(q.transId || "").trim();
      const rewardText = String(q.reward ?? "").trim();
      const payoutText = String(q.payout ?? "").trim();
      const signature = String(q.signature || "").trim();
      const status = String(q.status || "1").trim();
      const offerId = String(q.offer_id || "adswedmedia").trim().slice(0, 120);
      const offerName = String(q.offer_name || "AdSwedMedia offer").trim().slice(0, 180);
      const reward = Number(rewardText);
      const payoutUsd = Number(payoutText);

      if (!UUID_RE.test(subId) || !transId || transId.length > 200 ||
          !/^(?:\d+)(?:\.\d+)?$/.test(rewardText) ||
          !/^(?:\d+)(?:\.\d+)?$/.test(payoutText) ||
          !Number.isFinite(reward) || reward <= 0 || reward > 1000000000 ||
          !Number.isFinite(payoutUsd) || payoutUsd <= 0 || payoutUsd > 1000000 ||
          !["1", "2"].includes(status)) {
        return res.status(400).type("text").send("invalid callback");
      }
      if (!verifyAdswedMediaSignature({ subId, transId, reward: rewardText, signature, secretKey: config.secretKey })) {
        return res.status(403).type("text").send("invalid signature");
      }

      const event = {
        subId, transId, reward: rewardText, payout: payoutText, status,
        offerId, offerName,
        roundReward: String(q.round_reward || "").slice(0, 40),
        userIp: String(q.userIp || "").slice(0, 64),
        country: String(q.country || "").slice(0, 2),
        uuid: String(q.uuid || "").slice(0, 200),
        eventId: String(q.event_id || "").slice(0, 120),
        eventName: String(q.event_name || "").slice(0, 180),
        signatureVerified: true
      };

      const client = await pool.connect();
      let duplicate = false;
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["adswedmedia:" + transId]);
        const member = (await client.query(
          "SELECT id FROM members WHERE id=$1 AND account_status='active'",
          [subId]
        )).rows[0];
        if (!member) throw new Error("Unknown or inactive WORKHUB member.");
        const prior = (await client.query(
          "SELECT * FROM provider_leads WHERE provider='adswedmedia' AND provider_transaction_id=$1 FOR UPDATE",
          [transId]
        )).rows[0];
        if (prior && String(prior.member_id) !== subId) throw new Error("Transaction member mismatch.");
        const nextStatus = status === "1" ? "provider_confirmed" : "provider_reversed";
        if (prior) {
          const resolvedStatus = status === "2" && prior.status === "paid" ? "reversal_after_payment" :
            (prior.status === "paid" && status === "1" ? "paid" : nextStatus);
          duplicate = prior.status === nextStatus;
          if (!duplicate) {
            await client.query(
              "UPDATE provider_leads SET provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency='provider_points',task_name=$3,status=$4,raw_event=$5::jsonb,updated_at=now() WHERE id=$6",
              [payoutUsd, reward, offerName, resolvedStatus, JSON.stringify(event), prior.id]
            );
          }
        } else {
          await client.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('adswedmedia',$1,$2,$3,$4,$5,$6,'provider_points',$7,$8::jsonb)",
            [transId, subId, offerId, offerName, payoutUsd, reward, nextStatus, JSON.stringify(event)]
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
      return res.status(200).type("text").send("OK");
    } catch (error) {
      console.error("WORKHUB_ADSWEDMEDIA_POSTBACK_ERROR", error);
      return res.status(500).type("text").send("retry");
    }
  };

  app.get("/api/postbacks/adswedmedia", postback);
  app.get("/api/postbacks/adswedmedia/", postback);
}

module.exports = {
  ADSWEDMEDIA_POSTBACK_IP,
  adswedMediaConfig,
  verifyAdswedMediaSignature,
  adswedMediaRequestIp,
  registerAdswedMedia
};
