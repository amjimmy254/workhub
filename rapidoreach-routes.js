const crypto = require("crypto");

const { reverseHubstarContribution } = require("./hubstar-reconciliation");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeEqual(a, b) {
  const x = Buffer.from(String(a || "").toLowerCase());
  const y = Buffer.from(String(b || "").toLowerCase());
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

function rapidoreachConfig(env = process.env) {
  return {
    appId: String(env.RAPIDOREACH_APP_ID || "").trim(),
    appKey: String(env.RAPIDOREACH_APP_KEY || "").trim(),
    transactionKey: String(env.RAPIDOREACH_TRANSACTION_KEY || env.RAPIDOREACH_APP_SECRET || "").trim(),
    approved: env.WORKHUB_RAPIDOREACH_APPROVED === "true",
    cashRedemptionApproved: env.WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED === "true",
    autoCredit: env.WORKHUB_RAPIDOREACH_AUTO_CREDIT === "true"
  };
}

const DEFAULT_RAPIDOREACH_IPS = [
  "62.171.147.161", "161.97.78.55", "173.212.227.149",
  "75.119.139.250", "75.119.139.251", "89.250.70.73"
];

const CLOUDFLARE_IPV4_CIDRS = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22",
  "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18",
  "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22",
  "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22"
];

function ipv4InCidr(ip, cidr) {
  const parts = String(ip || "").split(".").map(Number);
  const [network, prefixText] = cidr.split("/");
  const base = network.split(".").map(Number);
  if (parts.length !== 4 || base.length !== 4 ||
      parts.some(n => !Number.isInteger(n) || n < 0 || n > 255) ||
      base.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const prefix = Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  const toInt = octets => octets.reduce((value, octet) => ((value << 8) | octet) >>> 0, 0);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((toInt(parts) & mask) >>> 0) === ((toInt(base) & mask) >>> 0);
}

function rapidReachClientIp(req) {
  const direct = String(req.ip || req.socket?.remoteAddress || "").replace(/^::ffff:/, "");
  const cloudflareClient = String(req.get?.("cf-connecting-ip") || "").trim();
  const forwarded = String(req.get?.("x-forwarded-for") || "")
    .split(",").map(value => value.trim()).filter(Boolean);
  // Render adds its internal proxy hop to X-Forwarded-For. Only use the
  // Cloudflare visitor header when it matches the first forwarded address
  // and the next hop is inside Cloudflare's published IPv4 ranges.
  const cloudflareHop = forwarded[1];
  const cameThroughCloudflare = cloudflareClient &&
    forwarded[0] === cloudflareClient &&
    CLOUDFLARE_IPV4_CIDRS.some(cidr => ipv4InCidr(cloudflareHop, cidr));
  return cameThroughCloudflare ? cloudflareClient : direct;
}

function isAllowedRapidReachIp(req, env = process.env) {
  const configured = String(env.RAPIDOREACH_ALLOWED_IPS || "").trim();
  const allowed = new Set([...DEFAULT_RAPIDOREACH_IPS, ...configured.split(",")]
    .map(value => value.trim()).filter(Boolean));
  return allowed.has(rapidReachClientIp(req));
}

function generateRapidReachUid(memberId, appId, appKey) {
  if (!UUID_RE.test(String(memberId || "")) || !appId || !appKey) throw new Error("RapidoReach UID inputs are incomplete.");
  const checksum = crypto.createHash("md5").update(String(memberId) + "-" + String(appId) + "-" + String(appKey), "utf8").digest("hex");
  return String(memberId) + "-" + String(appId) + "-" + checksum;
}

function isRapidReachTestCallback(params = {}) {
  const transactionId = String(params.transactionId || "").trim();
  return String(params.test || "").trim() === "1" || /^TEST[-_]/i.test(transactionId);
}

function verifyRapidReachHashes(params, config) {
  const transactionId = String(params.transactionId || "").trim();
  if (!transactionId || transactionId.length > 200 || !config.appKey || !config.transactionKey) return false;

  const expectedTxnHash = crypto.createHash("md5")
    .update(transactionId + config.transactionKey, "utf8").digest("hex");
  if (!safeEqual(expectedTxnHash, params.txnHash)) return false;

  // Current legacy-survey docs define offerHash over transactionId. The older
  // publisher guide defines offerHash/oidHash/oiHash over offerInvitationId.
  // Accept either documented input while always requiring the transaction hash.
  const offerInvitationId = String(params.offerInvitationId || "").trim();
  const offerHash = params.offerHash || params.oidHash || params.oiHash;
  if (!offerHash) return false;

  const candidates = [transactionId + config.appKey];
  if (offerInvitationId && offerInvitationId !== transactionId) {
    candidates.push(offerInvitationId + config.appKey);
  }
  return candidates.some(value => safeEqual(
    crypto.createHash("md5").update(value, "utf8").digest("hex"),
    offerHash
  ));
}

async function autoCreditRapidReach(db, transactionId, ledger) {
  if (process.env.WORKHUB_RAPIDOREACH_APPROVED !== "true" || process.env.WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED !== "true" || process.env.WORKHUB_RAPIDOREACH_AUTO_CREDIT !== "true") return false;
  const lead = (await db.query(
    "SELECT * FROM provider_leads WHERE provider='rapidoreach' AND provider_transaction_id=$1 FOR UPDATE",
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
      !Number.isSafeInteger(reward) || reward < 1 || !Number.isSafeInteger(grossKes) || grossKes < reward) return false;

  const ownerShareKes = grossKes - reward;
  const hubstarContribution = Math.floor(ownerShareKes * 0.10);
  const totalFundDebit = reward + hubstarContribution;
  const funding = (await db.query(
    "SELECT ps.id AS settlement_id,ps.kes_amount,ps.allocated_kes,bf.id AS fund_id,bf.available_amount " +
    "FROM provider_settlements ps JOIN business_funds bf ON bf.id=ps.business_fund_id " +
    "WHERE ps.status='converted' AND ps.provider_name ILIKE '%rapidoreach%' " +
    "AND ps.allocated_kes + $1 <= ps.kes_amount AND bf.available_amount >= $2 " +
    "ORDER BY ps.converted_at ASC LIMIT 1 FOR UPDATE OF ps,bf",
    [grossKes, totalFundDebit]
  )).rows[0];
  if (!funding) return false;

  const wallet = (await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE", [lead.member_id])).rows[0];
  if (!wallet) return false;
  const currentBalance = Number(wallet.earnings_balance);
  if (!Number.isSafeInteger(currentBalance) || currentBalance < 0) return false;
  const next = currentBalance + reward;
  if (!Number.isSafeInteger(next)) return false;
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
    description: "Automatically approved RapidoReach survey reward"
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
    [lead.member_id, "Your verified RapidoReach survey reward of KSh " + reward.toLocaleString("en-KE") + " has been added to your WORKHUB earnings."]
  );
  return true;
}

function registerRapidReach(app, { pool, tx, auth, admin, ledger }) {
  app.get("/api/admin/provider-reversals", auth, admin, async (req, res) => {
    try {
      const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
      const rows = await pool.query(
        "SELECT r.id,r.provider_lead_id,r.member_id,m.username,m.email,l.provider,l.provider_transaction_id,l.task_name," +
        "r.original_reward_kes,r.recovered_from_wallet_kes,r.outstanding_member_kes,r.hubstar_recovery_status,r.details,r.created_at,r.updated_at " +
        "FROM provider_reward_reversals r JOIN provider_leads l ON l.id=r.provider_lead_id " +
        "JOIN members m ON m.id=r.member_id ORDER BY r.created_at DESC LIMIT $1", [limit]
      );
      return res.set("Cache-Control", "no-store").json({ reversals: rows.rows });
    } catch (e) {
      console.error("WORKHUB_PROVIDER_REVERSALS_ADMIN_ERROR", e);
      return res.status(500).json({ error: "Could not load provider reversal reconciliation records." });
    }
  });
  app.post("/api/my/rapidoreach-wall", auth, async (req, res) => {
    try {
      if (req.body?.consentAccepted !== true) return res.status(400).json({ error: "Please review RapidoReach's privacy notice and provide consent before opening surveys." });
      const c = rapidoreachConfig();
      if (!c.approved || !c.cashRedemptionApproved || !c.appId || !c.appKey || !c.transactionKey) {
        return res.status(503).json({ error: "RapidoReach is unavailable until publisher approval and secure WORKHUB credentials are configured." });
      }
      const memberId = String(req.user?.id || "");
      if (!UUID_RE.test(memberId)) return res.status(401).json({ error: "Please sign in again." });
      const uid = generateRapidReachUid(memberId, c.appId, c.appKey);
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,'rapidoreach-wall','RapidoReach survey offerwall',$3,now()) " +
        "ON CONFLICT(click_token) DO UPDATE SET member_id=EXCLUDED.member_id,offer_id=EXCLUDED.offer_id,offer_name=EXCLUDED.offer_name,consent_version=EXCLUDED.consent_version,consented_at=now(),created_at=now()",
        [uid, memberId, "rapidoreach-survey-consent-2026-12-25"]
      );
      const url = new URL("https://www.rapidoreach.com/ofw/");
      url.searchParams.set("userId", uid);
      return res.set("Cache-Control", "no-store").json({ provider: "RapidoReach", url: url.toString() });
    } catch (e) {
      console.error("WORKHUB_RAPIDOREACH_WALL_ERROR", e);
      return res.status(500).json({ error: "Could not open RapidoReach right now." });
    }
  });

  const callback = async (req, res) => {
    try {
      const c = rapidoreachConfig();
      if (!c.transactionKey || !c.appKey) {
        console.warn("WORKHUB_RAPIDOREACH_CALLBACK_REJECTED", { reason: "missing_callback_credentials" });
        return res.status(503).type("text").send("0");
      }
      if (!isAllowedRapidReachIp(req)) {
        console.warn("WORKHUB_RAPIDOREACH_CALLBACK_REJECTED", {
          reason: "source_ip_not_allowlisted",
          sourceIp: rapidReachClientIp(req),
          expressSourceIp: String(req.ip || req.socket?.remoteAddress || "").replace(/^::ffff:/, ""),
          forwardedFor: String(req.get("x-forwarded-for") || "").slice(0, 500),
          realIp: String(req.get("x-real-ip") || "").slice(0, 100),
          cfConnectingIp: String(req.get("cf-connecting-ip") || "").slice(0, 100),
          trustedProxyChain: Array.isArray(req.ips) ? req.ips.slice(0, 10) : [],
          socketRemoteAddress: String(req.socket?.remoteAddress || "").slice(0, 100)
        });
        return res.status(403).type("text").send("0");
      }
      const p = req.method === "POST" ? { ...(req.query || {}), ...(req.body || {}) } : (req.query || {});
      if (!verifyRapidReachHashes(p, c)) {
        console.warn("WORKHUB_RAPIDOREACH_CALLBACK_REJECTED", {
          reason: "callback_hash_validation_failed",
          transactionId: String(p.transactionId || "").slice(0, 200)
        });
        return res.status(403).type("text").send("0");
      }

      const transactionId = String(p.transactionId || "").trim();
      // Dashboard and simulator tests may use TEST_ or TEST- transaction IDs.
      // They are acknowledged only after source-IP and hash verification and never
      // resolve a member, create a provider lead, or credit a WORKHUB wallet.
      if (isRapidReachTestCallback(p)) return res.status(200).type("text").send("1");

      // Screenouts and quota-full events are not payable completions. Once their
      // source IP and hashes are verified, acknowledge them without requiring a
      // member mapping or payout fields (which the provider may omit for these events).
      const callbackStatus = String(p.status || p.cmd || "").trim().toUpperCase();
      if (["P", "F", "QUOTAFULL", "QUOTA_FULL", "TERMINATION", "SCREENOUT", "DISQUALIFIED"].includes(callbackStatus)) {
        return res.status(200).type("text").send("1");
      }

      const rapidReachUid = String(p.userId || p.RORuserId || "").trim();
      const click = rapidReachUid ? (await pool.query(
        "SELECT member_id,offer_id,offer_name FROM provider_offer_clicks WHERE click_token=$1 AND offer_id='rapidoreach-wall' AND created_at>now()-interval '90 days'",
        [rapidReachUid]
      )).rows[0] : null;
      const memberId = String(click?.member_id || "").trim();
      const endUserId = String(p.endUserId || "").trim();
      if (endUserId && (!UUID_RE.test(endUserId) || endUserId !== memberId)) {
        return res.status(400).type("text").send("0");
      }
      const status = String(p.status || p.cmd || "").trim().toUpperCase();
      const rewardRaw = String(p.currencyAmt ?? "").trim();
      const payoutRaw = String(p.amt ?? "").trim();
      const reward = Number(rewardRaw);
      const payoutUsd = Number(payoutRaw);
      const isReversal = /^-/.test(rewardRaw) || ["REVERSAL", "CHARGEBACK", "REVERSED"].includes(status);
      const completed = ["C", "COMPLETE", "TRANSACTIONCOMPLETE"].includes(status);
      if (!UUID_RE.test(memberId) || !transactionId || transactionId.length > 200 ||
          !/^-?\d+(?:\.\d{1,8})?$/.test(rewardRaw) || !Number.isFinite(reward) ||
          Math.abs(reward) > 1000000000 || !/^\d+(?:\.\d{1,8})?$/.test(payoutRaw) ||
          !Number.isFinite(payoutUsd) || payoutUsd < 0 || payoutUsd > 1000000000 ||
          (!completed && !isReversal)) {
        // Non-completion statuses are acknowledged but never credited.
        if (["P", "F", "QUOTAFULL", "TERMINATION", "QUOTA_FULL"].includes(status)) return res.status(200).type("text").send("1");
        return res.status(400).type("text").send("0");
      }
      if (!isReversal && (reward <= 0 || payoutUsd <= 0)) return res.status(400).type("text").send("0");
      const offerId = String(p.offerInvitationId || p.offerId || "rapidoreach-survey").slice(0, 180);
      const offerName = String(p.offerTitle || "RapidoReach survey").slice(0, 180);
      const event = {
        userId: rapidReachUid, endUserId: endUserId || null, transactionId, status, currencyAmt: rewardRaw, amt: payoutRaw,
        offerInvitationId: p.offerInvitationId || null, offerTitle: offerName, signature_verified: true
      };

      await tx(async db => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["rapidoreach:" + transactionId]);
        const member = (await db.query("SELECT id FROM members WHERE id=$1 AND account_status='active' FOR SHARE", [memberId])).rows[0];
        if (!member) throw new Error("RapidoReach callback references an inactive or unknown WORKHUB member.");
        const prior = (await db.query(
          "SELECT * FROM provider_leads WHERE provider='rapidoreach' AND provider_transaction_id=$1 FOR UPDATE",
          [transactionId]
        )).rows[0];
        if (isReversal) {
          if (prior) {
            if (String(prior.member_id) !== memberId) throw new Error("RapidoReach transaction member mismatch.");
            if (prior.status === "paid" || prior.status === "reversal_after_payment") {
              const existing = (await db.query(
                "SELECT * FROM provider_reward_reversals WHERE provider_lead_id=$1 FOR UPDATE", [prior.id]
              )).rows[0];
              if (!existing) {
                const originalReward = Number(prior.reward_kes || 0);
                if (!Number.isSafeInteger(originalReward) || originalReward <= 0) {
                  throw new Error("Paid RapidoReach reversal is missing its original KSh reward amount; manual reconciliation required.");
                }
                const wallet = (await db.query(
                  "SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE", [prior.member_id]
                )).rows[0];
                if (!wallet) throw new Error("Member wallet missing during RapidoReach reward reversal.");
                const currentBalance = Number(wallet.earnings_balance || 0);
                if (!Number.isSafeInteger(currentBalance) || currentBalance < 0) {
                  throw new Error("Member wallet balance is invalid; reversal requires manual reconciliation.");
                }
                const recovered = Math.min(originalReward, currentBalance);
                const outstanding = originalReward - recovered;
                if (recovered > 0 && !prior.funding_id) {
                  throw new Error("Original provider funding record is missing; wallet reversal cannot be posted safely.");
                }
                if (recovered > 0) {
                  const nextBalance = currentBalance - recovered;
                  await db.query(
                    "UPDATE wallets SET earnings_balance=$1,available_balance=$1,updated_at=now() WHERE id=$2",
                    [nextBalance, wallet.id]
                  );
                  await ledger(db, {
                    memberId: prior.member_id, walletId: wallet.id, bucket: "earnings",
                    type: "provider_task_reward_reversal", amount: -recovered, balance: nextBalance,
                    reference: "provider-reversal:" + prior.id,
                    description: "RapidoReach reversed a previously credited survey reward"
                  });
                  if (prior.funding_id) {
                    await db.query(
                      "UPDATE business_funds SET available_amount=available_amount+$1 WHERE id=$2",
                      [recovered, prior.funding_id]
                    );
                  }
                }
                let hubstarStatus = "not_applicable";
                const hubstar = await reverseHubstarContribution(db, prior, event);
                if (hubstar.refunded) hubstarStatus = "recovered_to_fund";
                else if (hubstar.reason === "pool_spent") hubstarStatus = "recovery_required";
                else if (hubstar.reason === "no_contribution") hubstarStatus = "not_applicable";
                else if (hubstar.reason === "already_reversed") hubstarStatus = "recovered_to_fund";
                else if (hubstar.reason === "missing_lead") throw new Error("HUBSTAR reversal could not be linked to its original lead.");
                else hubstarStatus = "recovery_required";
                await db.query(
                  "INSERT INTO provider_reward_reversals(provider_lead_id,member_id,original_reward_kes,recovered_from_wallet_kes,outstanding_member_kes,hubstar_recovery_status,details) " +
                  "VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",
                  [prior.id, prior.member_id, originalReward, recovered, outstanding, hubstarStatus,
                    JSON.stringify({ provider: "rapidoreach", transactionId, event, walletBalanceBefore: currentBalance,
                      hubstarRecovery: hubstar, fundingId: prior.funding_id || null, settlementId: prior.settlement_id || null })]
                );
                await db.query(
                  "INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Partner reward reversed',$2,'task_review')",
                  [prior.member_id, outstanding > 0
                    ? "RapidoReach reversed a KSh " + originalReward.toLocaleString("en-KE") +
                      " reward. KSh " + recovered.toLocaleString("en-KE") +
                      " was recovered from your available earnings; KSh " + outstanding.toLocaleString("en-KE") +
                      " is under account reconciliation. Contact WORKHUB support if you need help."
                    : "RapidoReach reversed a KSh " + originalReward.toLocaleString("en-KE") +
                      " reward. The amount was removed from your available earnings."]
                );
              }
            } else {
              await db.query(
                "UPDATE provider_leads SET status='provider_reversed',raw_event=raw_event || $1::jsonb,updated_at=now() WHERE id=$2",
                [JSON.stringify({ ...event, reversal: true }), prior.id]
              );
            }
            await db.query(
              "UPDATE provider_leads SET status=$1,raw_event=raw_event || $2::jsonb,updated_at=now() WHERE id=$3",
              [prior.status === "paid" || prior.status === "reversal_after_payment" ? "reversal_after_payment" : "provider_reversed",
                JSON.stringify({ ...event, reversal: true }), prior.id]
            );
          } else {
            await db.query(
              "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) " +
              "VALUES('rapidoreach',$1,$2,$3,$4,$5,$6,'WORKHUB KSh','provider_reversed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
              [transactionId, memberId, offerId, offerName, Math.abs(payoutUsd), Math.abs(reward), JSON.stringify(event)]
            );
          }
          return;
        }
        if (prior) {
          if (String(prior.member_id) !== memberId) throw new Error("RapidoReach transaction member mismatch.");
          if (["provider_reversed", "reversal_after_payment", "rejected"].includes(prior.status)) return;
          await db.query(
            "UPDATE provider_leads SET provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency='WORKHUB KSh',offer_id=$3,task_name=$4,raw_event=raw_event || $5::jsonb,updated_at=now() WHERE id=$6",
            [payoutUsd, reward, offerId, offerName, JSON.stringify(event), prior.id]
          );
          await autoCreditRapidReach(db, transactionId, ledger);
          return;
        }
        await db.query(
          "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) " +
          "VALUES('rapidoreach',$1,$2,$3,$4,$5,$6,'WORKHUB KSh','provider_confirmed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
          [transactionId, memberId, offerId, offerName, payoutUsd, reward, JSON.stringify(event)]
        );
        await autoCreditRapidReach(db, transactionId, ledger);
      });
      return res.status(200).type("text").send("1");
    } catch (e) {
      console.error("WORKHUB_RAPIDOREACH_CALLBACK_ERROR", e);
      return res.status(500).type("text").send("0");
    }
  };

  app.get("/api/providers/rapidoreach/callback", callback);
  app.post("/api/providers/rapidoreach/callback", callback);
}

module.exports = { registerRapidReach, rapidoreachConfig, generateRapidReachUid, verifyRapidReachHashes, isAllowedRapidReachIp, isRapidReachTestCallback, autoCreditRapidReach };
