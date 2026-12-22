const crypto = require("crypto");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeEqualHex(expected, supplied) {
  const a = Buffer.from(String(expected || ""), "utf8");
  const b = Buffer.from(String(supplied || ""), "utf8");
  return a.length === 64 && b.length === a.length && crypto.timingSafeEqual(a, b);
}

function verifyMoonetixPostback({ tx, user, reward, status, hash }, secret) {
  if (!secret || !tx || !user || !reward || !["1", "2"].includes(String(status)) || !hash) return false;
  const expected = crypto.createHmac("sha256", secret)
    .update(String(tx) + ":" + String(user) + ":" + String(reward) + ":" + String(status), "utf8")
    .digest("hex");
  return safeEqualHex(expected, hash);
}

function moonetixConfig(env = process.env) {
  return {
    appId: String(env.MOONETIX_APP_ID || "").trim(),
    linkSalt: String(env.MOONETIX_LINK_HASH_SALT || "").trim(),
    postbackSecret: String(env.MOONETIX_POSTBACK_SECRET || "").trim(),
    enabled: env.WORKHUB_MOONETIX_ENABLED === "true",
    kesPerUsd: 130,
    memberSharePercent: 60
  };
}

function registerMoonetix(app, { pool, tx, auth, json }) {
  app.get("/api/my/moonetix-wall", auth, async (req, res) => {
    const c = moonetixConfig();
    if (!c.enabled || !c.appId || !c.linkSalt ||
        !Number.isFinite(c.kesPerUsd) || c.kesPerUsd <= 0 ||
        c.memberSharePercent !== 60) {
      return json(res, { error: "Moonetix is not enabled for WORKHUB yet. The secure offerwall configuration is incomplete." }, 503);
    }
    const memberId = String(req.user && req.user.id || "").trim();
    if (!UUID_RE.test(memberId)) return json(res, { error: "Please sign in again." }, 401);
    const hash = crypto.createHmac("sha256", c.linkSalt).update(memberId, "utf8").digest("hex");
    const url = "https://wall.moonetix.com/" + encodeURIComponent(c.appId) +
      "?user_id=" + encodeURIComponent(memberId) + "&hash=" + hash + "&lang=en";
    return json(res, {
      provider: "Moonetix",
      url,
      currency: "KSh",
      kesPerUsd: c.kesPerUsd,
      memberSharePercent: c.memberSharePercent,
      ownerSharePercent: 40,
      message: "Offerwall link generated for the signed-in WORKHUB member."
    });
  });

  app.get("/api/providers/moonetix/callback", async (req, res) => {
    try {
      const c = moonetixConfig();
      if (!c.postbackSecret) return res.status(503).type("text").send("provider not configured");

      const q = req.query || {};
      const txId = String(q.tx || "");
      const memberId = String(q.user || "");
      const rewardRaw = String(q.reward ?? "");
      const status = String(q.status || "");
      const hash = String(q.hash || "");
      const eventId = String(q.event || "").slice(0, 200);
      const payoutRaw = String(q.payout ?? "");
      const offerId = String(q.offer_id ?? "moonetix-offer").slice(0, 180);
      const offerName = String(q.offer_name ?? "Moonetix offer").slice(0, 180);

      if (!verifyMoonetixPostback({ tx: txId, user: memberId, reward: rewardRaw, status, hash }, c.postbackSecret)) {
        return res.status(403).type("text").send("invalid signature");
      }

      // Moonetix's documented test user is not a WORKHUB member. Verify its
      // signature, then acknowledge it without creating a real wallet record.
      if (txId.startsWith("test_") || memberId === "test_user") {
        return res.status(200).type("text").send("ok");
      }

      if (!txId || txId.length > 200 || !UUID_RE.test(memberId) ||
          !/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(rewardRaw) ||
          !Number.isSafeInteger(Number(rewardRaw)) || Number(rewardRaw) < 1 ||
          Number(rewardRaw) > 1000000000 || !["1", "2"].includes(status)) {
        return res.status(400).type("text").send("invalid callback");
      }

      const rewardKes = Number(rewardRaw);
      // payout is an optional, unsigned reporting macro. Never use it to
      // determine the member reward; derive a reconciliation estimate from
      // the signed KSh reward when the macro is absent.
      const reportedPayoutUsd = /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(payoutRaw) ? Number(payoutRaw) : 0;
      const payoutUsd = reportedPayoutUsd > 0 ? reportedPayoutUsd : Number((rewardKes / (130 * 0.60)).toFixed(6));

      await tx(async db => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["moonetix:" + txId]);
        const member = (await db.query(
          "SELECT id FROM members WHERE id=$1 AND account_status='active' FOR SHARE",
          [memberId]
        )).rows[0];
        if (!member) throw Error("Moonetix user ID is not an active WORKHUB member.");

        const prior = (await db.query(
          "SELECT * FROM provider_leads WHERE provider='moonetix' AND provider_transaction_id=$1 FOR UPDATE",
          [txId]
        )).rows[0];

        const event = {
          provider: "moonetix",
          event_id: eventId || null,
          transaction_id: txId,
          user_id: memberId,
          reward: rewardRaw,
          status: Number(status),
          payout_usd_reported_unverified: payoutRaw || null,
          payout_usd_is_provider_reported: reportedPayoutUsd > 0,
          offer_id: offerId,
          offer_name: offerName,
          signature_verified: true,
          currency: "KSh"
        };

        if (status === "2") {
          if (!prior) return; // Moonetix says to ignore reversals without a recorded credit.
          if (prior.member_id !== memberId) throw Error("Moonetix transaction member mismatch.");
          if (prior.status === "provider_confirmed") {
            await db.query(
              "UPDATE provider_leads SET status='provider_reversed',raw_event=raw_event || $1::jsonb,updated_at=now() WHERE id=$2",
              [JSON.stringify(event), prior.id]
            );
          } else if (prior.status === "paid" || prior.status === "reversal_after_payment") {
            // Do not silently debit a member's wallet. Flag the paid reversal for
            // the existing admin recovery/reconciliation workflow.
            await db.query(
              "UPDATE provider_leads SET status='reversal_after_payment',raw_event=raw_event || $1::jsonb,updated_at=now() WHERE id=$2",
              [JSON.stringify(event), prior.id]
            );
          } else {
            await db.query(
              "UPDATE provider_leads SET raw_event=raw_event || $1::jsonb,updated_at=now() WHERE id=$2",
              [JSON.stringify(event), prior.id]
            );
          }
          return;
        }

        if (prior) {
          if (prior.member_id !== memberId) throw Error("Moonetix transaction member mismatch.");
          // A retry must never re-credit; a reversal/rejection is terminal.
          if (["provider_reversed", "reversal_after_payment", "rejected"].includes(prior.status)) return;
          await db.query(
            "UPDATE provider_leads SET raw_event=raw_event || $1::jsonb,updated_at=now() WHERE id=$2",
            [JSON.stringify({ ...event, duplicate_credit_ignored: true }), prior.id]
          );
          return;
        }

        const rate = Number.isFinite(c.kesPerUsd) && c.kesPerUsd > 0 ? c.kesPerUsd : 130;
        await db.query(
          "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,provider_kes_per_usd,member_share_percent,owner_share_percent,raw_event) " +
          "VALUES('moonetix',$1,$2,$3,$4,$5,$6,'KSh','provider_confirmed',$7,60,40,$8::jsonb)",
          [txId, memberId, offerId || "moonetix-offer", offerName || "Moonetix offer",
            payoutUsd, rewardKes, rate, JSON.stringify(event)]
        );
        await db.query(
          "INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Moonetix reward received for verification',$2,'task_review')",
          [memberId, "Moonetix reported KSh " + rewardKes.toLocaleString("en-KE") + ". WORKHUB will verify the provider settlement before making it withdrawable."]
        );
      });

      return res.status(200).type("text").send("ok");
    } catch (e) {
      console.error("WORKHUB_MOONETIX_CALLBACK_ERROR", { message: e?.message || "callback failed" });
      return res.status(500).type("text").send("retry");
    }
  });
}

module.exports = { registerMoonetix, verifyMoonetixPostback, moonetixConfig };
