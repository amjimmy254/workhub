const crypto = require("crypto");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BLOCKED = /casino|gambl|betting|sportsbook|wager|lottery|poker|deposit|make a purchase|purchase required|purchase to|paid trial|subscription|credit card|crypto|bitcoin|forex|binary option|investment|loan application|pay to (?:join|start|unlock|participate)|payment required|entry fee|activation fee|joining fee|registration fee|processing fee|buy now|in[- ]app purchase|paid membership|premium purchase/i;

function isSafeProviderOffer(parts) {
  const values = Array.isArray(parts) ? parts : [parts];
  const text = values.flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => value !== null && value !== undefined)
    .map(value => typeof value === "object" ? JSON.stringify(value) : String(value))
    .join(" ");
  return !BLOCKED.test(text);
}

function secureEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function ensureProviderSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_offer_clicks (
      click_token text PRIMARY KEY,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      offer_id text NOT NULL,
      offer_name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_click_member_created ON provider_offer_clicks(member_id,created_at DESC)");
  await pool.query("ALTER TABLE provider_offer_clicks ADD COLUMN IF NOT EXISTS consent_version text");
  await pool.query("ALTER TABLE provider_offer_clicks ADD COLUMN IF NOT EXISTS consented_at timestamptz");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_leads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider text NOT NULL,
      provider_transaction_id text NOT NULL,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      offer_id text NOT NULL,
      task_name text NOT NULL,
      provider_payout_usd numeric(18,6) NOT NULL DEFAULT 0,
      provider_reward_value numeric(24,8),
      provider_reward_currency text,
      status text NOT NULL DEFAULT 'provider_confirmed'
        CHECK(status IN ('provider_confirmed','provider_reversed','paid','reversal_after_payment','rejected')),
      reward_kes bigint,
      funding_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      paid_by uuid REFERENCES members(id) ON DELETE SET NULL,
      paid_at timestamptz,
      raw_event jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(provider,provider_transaction_id)
    )
  `);
  await pool.query("ALTER TABLE provider_leads DROP CONSTRAINT IF EXISTS provider_leads_status_check");
  await pool.query("ALTER TABLE provider_leads ADD CONSTRAINT provider_leads_status_check CHECK(status IN ('provider_confirmed','provider_hold','provider_hold_cancelled','provider_reversed','paid','reversal_after_payment','rejected'))");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_leads_status_created ON provider_leads(status,created_at DESC)");
  await pool.query("ALTER TABLE provider_leads ADD COLUMN IF NOT EXISTS provider_kes_per_usd numeric(12,4)");
  await pool.query("ALTER TABLE provider_leads ADD COLUMN IF NOT EXISTS member_share_percent numeric(5,2)");
  await pool.query("ALTER TABLE provider_leads ADD COLUMN IF NOT EXISTS owner_share_percent numeric(5,2)");
  await pool.query("ALTER TABLE provider_leads ADD COLUMN IF NOT EXISTS owner_share_kes bigint");
  await pool.query("ALTER TABLE provider_leads ADD COLUMN IF NOT EXISTS settlement_id uuid REFERENCES provider_settlements(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE referrals ADD COLUMN IF NOT EXISTS qualifying_provider_lead_id uuid REFERENCES provider_leads(id) ON DELETE RESTRICT");
  await pool.query("CREATE TABLE IF NOT EXISTS hubstar_pool(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),balance_kes bigint NOT NULL DEFAULT 0 CHECK(balance_kes>=0),updated_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("INSERT INTO hubstar_pool(singleton,balance_kes) VALUES(true,0) ON CONFLICT(singleton) DO NOTHING");
  await pool.query("CREATE TABLE IF NOT EXISTS hubstar_pool_ledger(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),entry_type text NOT NULL CHECK(entry_type IN ('commission_contribution','referral_reward')),amount_kes bigint NOT NULL CHECK(amount_kes>0),provider_lead_id uuid REFERENCES provider_leads(id) ON DELETE RESTRICT,referral_id uuid REFERENCES referrals(id) ON DELETE RESTRICT,reference text NOT NULL UNIQUE,details jsonb NOT NULL DEFAULT '{}'::jsonb,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("ALTER TABLE hubstar_pool_ledger ADD COLUMN IF NOT EXISTS released_at timestamptz");
  await pool.query("ALTER TABLE hubstar_pool_ledger ADD COLUMN IF NOT EXISTS reversed_at timestamptz");
  await pool.query("ALTER TABLE hubstar_pool_ledger ADD COLUMN IF NOT EXISTS business_fund_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE hubstar_pool_ledger ADD COLUMN IF NOT EXISTS reversal_of_id uuid REFERENCES hubstar_pool_ledger(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE hubstar_pool_ledger DROP CONSTRAINT IF EXISTS hubstar_pool_ledger_entry_type_check");
  await pool.query("ALTER TABLE hubstar_pool_ledger ADD CONSTRAINT hubstar_pool_ledger_entry_type_check CHECK(entry_type IN ('commission_contribution','commission_contribution_reversal','referral_reward'))");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS hubstar_pool_ledger_reversal_once_idx ON hubstar_pool_ledger(reversal_of_id) WHERE reversal_of_id IS NOT NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS hubstar_pool_ledger_created_idx ON hubstar_pool_ledger(created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_leads_member_created ON provider_leads(member_id,created_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_reward_reversals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_lead_id uuid NOT NULL UNIQUE REFERENCES provider_leads(id) ON DELETE RESTRICT,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      original_reward_kes bigint NOT NULL CHECK(original_reward_kes > 0),
      recovered_from_wallet_kes bigint NOT NULL DEFAULT 0 CHECK(recovered_from_wallet_kes >= 0),
      outstanding_member_kes bigint NOT NULL DEFAULT 0 CHECK(outstanding_member_kes >= 0),
      hubstar_recovery_status text NOT NULL DEFAULT 'not_applicable'
        CHECK(hubstar_recovery_status IN ('not_applicable','recovered_to_fund','already_matured','recovery_required')),
      details jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS provider_reward_reversals_member_created_idx ON provider_reward_reversals(member_id,created_at DESC)");
}

const {refundPreMaturityHubstarContribution,releaseMatureHubstarContributions}=require("./hubstar-reconciliation");

async function settleHubstarReferrals(db,ledger){
  const row=(await db.query("SELECT balance_kes FROM hubstar_pool WHERE singleton=true FOR UPDATE")).rows[0];
  let balance=Number(row?.balance_kes||0),paid=0;
  if(balance<20)return 0;
  const referrals=(await db.query("SELECT r.id,r.referrer_member_id,r.referred_member_id FROM referrals r JOIN provider_leads l ON l.id=r.qualifying_provider_lead_id WHERE r.status='qualified' AND r.reward_amount=20 AND l.status='paid' AND l.paid_at<=now()-interval '30 days' ORDER BY r.created_at FOR UPDATE OF r")).rows;
  for(const ref of referrals){
    if(balance<20)break;
    const wallet=(await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[ref.referrer_member_id])).rows[0];
    if(!wallet)continue;
    const next=Number(wallet.earnings_balance)+20;
    await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[next,next,wallet.id]);
    await ledger(db,{memberId:ref.referrer_member_id,walletId:wallet.id,bucket:"earnings",type:"referral_reward",amount:20,balance:next,reference:"hubstar-referral:"+ref.id,description:"HUBSTAR referral reward"});
    await db.query("UPDATE referrals SET status='rewarded',rewarded_at=now(),reward_amount=20 WHERE id=$1",[ref.id]);
    await db.query("UPDATE hubstar_pool SET balance_kes=balance_kes-20,updated_at=now() WHERE singleton=true");
    await db.query("INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,referral_id,reference,details) VALUES('referral_reward',20,$1,$2,$3::jsonb)",[ref.id,"hubstar-reward:"+ref.id,JSON.stringify({referrerMemberId:ref.referrer_member_id,referredMemberId:ref.referred_member_id})]);
    await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'HUBSTAR referral reward earned','KSh 20 has been added to your WORKHUB earnings.','referral')",[ref.referrer_member_id]);
    balance-=20;paid++;
  }
  return paid;
}

function config() {
  return {
    appId: String(process.env.MONLIX_APP_ID || "").trim(),
    apiKey: String(process.env.MONLIX_API_KEY || "").trim(),
    secret: String(process.env.MONLIX_SECRET_KEY || "").trim(),
    enabled: process.env.WORKHUB_MONLIX_ENABLED === "true" && process.env.WORKHUB_MONLIX_APPROVED === "true" && process.env.WORKHUB_MONLIX_CASH_REDEMPTION_APPROVED === "true"
  };
}

async function fetchMonlixOffers() {
  const c = config();
  if (!c.enabled || !c.appId || !c.apiKey || !c.secret) {
    const e = new Error("Monlix is not connected yet. Provider approval and WORKHUB-specific API credentials are required.");
    e.status = 503;
    throw e;
  }
  const token = crypto.createHash("md5").update(c.apiKey + c.secret).digest("hex");
  const url = new URL("https://api.monlix.com/api/static");
  url.searchParams.set("appid", c.appId);
  url.searchParams.set("token", token);
  const response = await fetch(url, {headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error("Monlix offer inventory could not be retrieved.");
  const payload = await response.json();
  const campaigns = Array.isArray(payload?.campaigns) ? payload.campaigns : [];
  return campaigns.filter(o => {
    const countries = Array.isArray(o.countries) ? o.countries.map(x => String(x).toUpperCase()) : [];
    const category = Array.isArray(o.categories) ? o.categories.join(" ") : String(o.categories || "");
    const description = String(o.description || "");
    const name = String(o.name || "");
    const text = [name,description,category].join(" ");
    return countries.some(x => x === "KE" || x === "ALL") &&
      isSafeProviderOffer([name,description,category]) &&
      typeof o.url === "string" && o.url.startsWith("https://api.monlix.com/") &&
      Number.isFinite(Number(o.payout)) && Number(o.payout) > 0;
  }).slice(0,150);
}

function bitlabsConfig() {
  return {appToken:String(process.env.BITLABS_APP_TOKEN||"").trim(),appSecret:String(process.env.BITLABS_APP_SECRET||"").trim(),enabled:process.env.WORKHUB_BITLABS_ENABLED==="true"&&process.env.WORKHUB_BITLABS_APPROVED==="true"&&process.env.WORKHUB_BITLABS_CASH_REDEMPTION_APPROVED==="true"&&process.env.WORKHUB_BITLABS_NO_PAID_OFFERS_CONFIRMED==="true"};
}
function verifyBitlabsCallback(req,secret) {
  const publicUrl=String(process.env.WORKHUB_PUBLIC_URL||"").trim();
  if(!publicUrl)return false;
  let origin;
  try { origin=new URL(publicUrl).origin; } catch { return false; }
  const rawUrl=origin+String(req.originalUrl||"");
  const marker=rawUrl.lastIndexOf("&hash=");
  if(marker<0)return false;
  const supplied=rawUrl.slice(marker+6);
  if(!/^[a-f0-9]{40}$/i.test(supplied)||supplied.includes("&"))return false;
  const expected=crypto.createHmac("sha1",secret).update(rawUrl.slice(0,marker)).digest("hex");
  return secureEqual(expected.toLowerCase(),supplied.toLowerCase());
}
function bitlabsWallUrl(req) {
  const c=bitlabsConfig();
  if(!c.enabled||!c.appToken||!c.appSecret){const e=new Error("This activity is not available yet. WORKHUB is completing the required checks.");e.status=503;throw e;}
  const url=new URL("https://web.bitlabs.ai/");
  url.searchParams.set("uid",String(req.user.id));
  url.searchParams.set("token",c.appToken);
  url.searchParams.set("display_mode","surveys,offers,gaming");
  url.searchParams.set("sdk","TAB");
  return url.toString();
}
function providerConnectionStatus(env = process.env) {
  const truth = key => env[key] === "true";
  const present = key => Boolean(String(env[key] || "").trim());
  const monlixApproved = truth("WORKHUB_MONLIX_APPROVED");
  const monlixCashApproved = truth("WORKHUB_MONLIX_CASH_REDEMPTION_APPROVED");
  const monlixReady = truth("WORKHUB_MONLIX_ENABLED") && monlixApproved && monlixCashApproved && present("MONLIX_APP_ID") && present("MONLIX_API_KEY") && present("MONLIX_SECRET_KEY");
  const pubscaleApproved = truth("WORKHUB_PUBSCALE_APPROVED");
  const pubscaleCashApproved = truth("WORKHUB_PUBSCALE_CASH_REDEMPTION_APPROVED");
  const pubscaleReady = truth("WORKHUB_PUBSCALE_OFFERS_ENABLED") && pubscaleApproved && pubscaleCashApproved && /^[0-9]{8}$/.test(String(env.PUBSCALE_OFFERWALL_APP_ID || "").trim()) && present("PUBSCALE_OFFERWALL_PUB_KEY");
  const bitlabsApproved = truth("WORKHUB_BITLABS_APPROVED");
  const bitlabsCashApproved = truth("WORKHUB_BITLABS_CASH_REDEMPTION_APPROVED");
  const bitlabsFreeOnlyConfirmed = truth("WORKHUB_BITLABS_NO_PAID_OFFERS_CONFIRMED");
  const bitlabsReady = truth("WORKHUB_BITLABS_ENABLED") && bitlabsApproved && bitlabsCashApproved && bitlabsFreeOnlyConfirmed && present("BITLABS_APP_TOKEN") && present("BITLABS_APP_SECRET");
  const timewallCallbackReady = present("TIMEWALL_SECRET_KEY");
  const rapidoreachApproved = truth("WORKHUB_RAPIDOREACH_APPROVED");
  const rapidoreachCashApproved = truth("WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED");
  const rapidoreachReady = rapidoreachApproved && rapidoreachCashApproved && present("RAPIDOREACH_APP_ID") && present("RAPIDOREACH_APP_KEY") && (present("RAPIDOREACH_TRANSACTION_KEY") || present("RAPIDOREACH_APP_SECRET"));
  const cpagrip = cpagripConfig(env);
  const theoremReachPolicyApproved = truth("WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED") && truth("WORKHUB_THEOREMREACH_AGGREGATION_APPROVED");
  const theoremreachReady = truth("WORKHUB_THEOREMREACH_APPROVED") && theoremReachPolicyApproved && present("THEOREMREACH_APP_ID") && present("THEOREMREACH_API_KEY") && present("THEOREMREACH_SECRET_KEY") && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(env.THEOREMREACH_PLACEMENT_ID || "").trim());

  return {
    monlix: { status: monlixReady ? "configured" : (!monlixApproved ? "pending_approval" : (!monlixCashApproved ? "pending_policy_confirmation" : "credentials_required")), canLaunch: monlixReady, message: monlixReady ? "Publisher approval, cash-redemption permission and connection settings are recorded." : "Unavailable until publisher approval and written permission for WORKHUB's KSh cash-redemption model are recorded, with credentials configured." },
    pubscale: { status: pubscaleReady ? "configured" : (!pubscaleApproved ? "pending_approval" : (!pubscaleCashApproved ? "pending_policy_confirmation" : "credentials_required")), canLaunch: pubscaleReady, message: pubscaleReady ? "Publisher approval, cash-redemption permission and connection settings are recorded." : "Unavailable until publisher approval and written permission for WORKHUB's KSh cash-redemption model are recorded, with credentials configured." },
    bitlabs: { status: bitlabsReady ? "configured" : (!bitlabsApproved ? "pending_approval" : (!bitlabsCashApproved || !bitlabsFreeOnlyConfirmed ? "pending_policy_confirmation" : "credentials_required")), canLaunch: bitlabsReady, message: bitlabsReady ? "Publisher approval, cash-redemption permission and free-only offer controls are recorded." : "Unavailable until publisher approval, cash-redemption permission, free-only offer controls and credentials are confirmed." },
    timewall: { status: truth("WORKHUB_TIMEWALL_APPROVED") ? (timewallCallbackReady ? "configured" : "credentials_required") : "pending_approval", canLaunch: false, callbackConfigured: timewallCallbackReady, message: truth("WORKHUB_TIMEWALL_APPROVED") ? (timewallCallbackReady ? "Placement marked approved and callback secret configured; offer launch remains separately gated." : "Placement marked approved; callback secret still needs configuration.") : "Placement approval is pending. No TimeWall offers are being advertised as available." },
    rapidoreach: { status: rapidoreachReady ? "configured" : (!rapidoreachApproved ? "pending_approval" : (!rapidoreachCashApproved ? "pending_policy_confirmation" : "credentials_required")), canLaunch: rapidoreachReady, message: rapidoreachReady ? "Publisher and KSh cash-redemption approvals are recorded." : "Unavailable until publisher approval, written permission for KSh cash redemption and secure WORKHUB credentials are recorded." },
    cpagrip: { status: cpagrip.ready ? "configured" : (cpagrip.enabled ? "credentials_required" : "pending_policy_confirmation"), canLaunch: cpagrip.ready, message: cpagrip.ready ? "Incentive, Kenya, cash-redemption and no-paid-entry approvals are recorded." : "Awaiting written approval for incentivized Kenya traffic and KSh cash redemption, exclusion of paid-entry/purchase offers, and secure postback configuration." },
    theoremreach: { status: theoremreachReady ? "configured" : (!truth("WORKHUB_THEOREMREACH_APPROVED") ? "pending_approval" : (!theoremReachPolicyApproved ? "pending_policy_confirmation" : "credentials_required")), canLaunch: theoremreachReady, callbackConfigured: present("THEOREMREACH_SECRET_KEY"), message: theoremreachReady ? "Publisher, cash-redemption and combined-wall approvals are recorded." : "Unavailable until publisher approval, written cash-redemption permission and written permission to combine its surveys with other offers are recorded, with credentials configured." },
    adswedmedia: {
      status: truth("WORKHUB_ADSWEDMEDIA_ENABLED") && truth("WORKHUB_ADSWEDMEDIA_APPROVED") && truth("WORKHUB_ADSWEDMEDIA_CASH_REDEMPTION_APPROVED") && truth("WORKHUB_ADSWEDMEDIA_KE_APPROVED") && present("ADSWEDMEDIA_PUBLIC_KEY") && present("ADSWEDMEDIA_SECRET_KEY")
        ? "configured"
        : (!truth("WORKHUB_ADSWEDMEDIA_APPROVED") ? "pending_approval" : (!truth("WORKHUB_ADSWEDMEDIA_CASH_REDEMPTION_APPROVED") || !truth("WORKHUB_ADSWEDMEDIA_KE_APPROVED") ? "pending_policy_confirmation" : "credentials_required")),
      canLaunch: truth("WORKHUB_ADSWEDMEDIA_ENABLED") && truth("WORKHUB_ADSWEDMEDIA_APPROVED") && truth("WORKHUB_ADSWEDMEDIA_CASH_REDEMPTION_APPROVED") && truth("WORKHUB_ADSWEDMEDIA_KE_APPROVED") && present("ADSWEDMEDIA_PUBLIC_KEY") && present("ADSWEDMEDIA_SECRET_KEY"),
      callbackConfigured: present("ADSWEDMEDIA_SECRET_KEY"),
      message: "AdSwedMedia availability depends on publisher approval, Kenya eligibility, written cash-redemption permission and secure credentials."
    }
  };
}

function memberProviderConnectionStatus(env = process.env) {
  const statuses = providerConnectionStatus(env);
  for (const status of Object.values(statuses)) {
    status.message = status.canLaunch
      ? "Available. Review the activity details and terms before participating."
      : "Not available yet. WORKHUB is completing the required checks.";
  }
  return statuses;
}


function pubscaleConfig() {
  return {
    secret: String(process.env.PUBSCALE_SECRET_KEY || "").trim(),
    enabled: process.env.WORKHUB_PUBSCALE_ENABLED === "true"
  };
}
function verifyPubscaleSignature(secret, userId, value, token, signature, allowNegative = false) {
  if (!secret || !/^[a-f0-9]{32}$/i.test(String(signature || ""))) return false;
  const amount = Number(value);
  if (!Number.isFinite(amount) || (allowNegative ? amount === 0 : amount <= 0) || Math.abs(amount) > 1000000000) return false;
  const canonical = secret + "." + userId + "." + Math.trunc(amount) + "." + token;
  const expected = crypto.createHash("md5").update(canonical, "utf8").digest("hex");
  return secureEqual(expected.toLowerCase(), String(signature).toLowerCase());
}

function cpagripConfig(env = process.env) {
  const scriptId = String(env.CPAGRIP_SCRIPT_ID || "1924649").trim();
  const password = String(env.CPAGRIP_POSTBACK_PASSWORD || "").trim();
  const enabled = env.WORKHUB_CPAGRIP_ENABLED === "true";
  const incentiveApproved = env.WORKHUB_CPAGRIP_INCENTIVE_APPROVED === "true";
  const cashRedemptionApproved = env.WORKHUB_CPAGRIP_CASH_REDEMPTION_APPROVED === "true";
  const kenyaApproved = env.WORKHUB_CPAGRIP_KE_APPROVED === "true";
  const noPaidOffersConfirmed = env.WORKHUB_CPAGRIP_NO_PAID_OFFERS_CONFIRMED === "true";
  const approved = incentiveApproved && kenyaApproved && cashRedemptionApproved && noPaidOffersConfirmed;
  // A tracking ID identifies a session but does not authenticate a provider callback.
  // Require the shared postback password before any CPAGrip wall can launch or credit.
  const callbackSecure = password.length >= 16;
  const ready = enabled && approved && callbackSecure && /^\d{1,12}$/.test(scriptId);
  return {scriptId,password,enabled,incentiveApproved,kenyaApproved,cashRedemptionApproved,noPaidOffersConfirmed,approved,callbackSecure,ready};
}

// CPAGrip's Global Postback fields documented in the publisher dashboard do not
// include a provider transaction ID. The unique per-session tracking_id therefore
// participates in a deterministic event key, making provider retries idempotent.
function cpagripEventId(trackingId, offerId, payout) {
  return "cpagrip:" + crypto.createHash("sha256")
    .update([String(trackingId),String(offerId),String(payout)].join("|"),"utf8")
    .digest("hex");
}
function verifyCpagripPostback(expected, supplied) {
  return secureEqual(expected, supplied);
}

function registerProviders(app, {pool,auth,admin,tx,json,ledger,id}) {
  app.post("/api/my/cpagrip-wall", auth, async (req,res) => {
    try {
      if (req.body?.consentAccepted !== true) {
        return json(res,{error:"Please review the CPAGrip privacy notice and provide consent before opening offers."},400);
      }
      const config = cpagripConfig();
      if (!config.ready) return json(res,{error:"CPAGrip is unavailable until the provider approves incentivized WORKHUB traffic and the postback is securely configured."},503);
      const trackingId = crypto.randomBytes(24).toString("hex");
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,'cpagrip-wall','CPAGrip offer wall',$3,now())",
        [trackingId,req.user.id,"cpagrip-offers-privacy-consent-2026-12-25"]
      );
      return json(res,{provider:"CPAGrip",url:"/cpagrip/wall/"+trackingId,trackingId});
    } catch(e) {
      console.error("WORKHUB_CPAGRIP_WALL_LAUNCH_ERROR",e);
      return json(res,{error:"The CPAGrip offer wall could not be opened."},400);
    }
  });

  app.get("/cpagrip/wall/:trackingId", async (req,res) => {
    try {
      const config = cpagripConfig();
      const trackingId = String(req.params.trackingId || "");
      if (!config.ready || !/^[a-f0-9]{48}$/i.test(trackingId)) return res.status(404).type("text").send("Offer wall unavailable.");
      const click = (await pool.query(
        "SELECT click_token FROM provider_offer_clicks WHERE click_token=$1 AND offer_id='cpagrip-wall' AND created_at>now()-interval '45 days'",
        [trackingId]
      )).rows[0];
      if (!click) return res.status(404).type("text").send("Offer wall session expired. Return to WORKHUB and open the wall again.");
      const scriptUrl = new URL("https://quartzfiles.com/script_include.php");
      scriptUrl.searchParams.set("id",config.scriptId);
      scriptUrl.searchParams.set("tracking_id",trackingId);
      const html = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>CPAGrip Offers | WORKHUB</title><script type=\"text/javascript\" src=\"" + scriptUrl.toString() + "\"></script></head><body style=\"margin:0;padding:24px;font-family:Arial,sans-serif;background:#f4f7f8;color:#183047\"><main style=\"max-width:900px;margin:0 auto\"><p><a href=\"https://workhub.co.ke\" rel=\"noreferrer\">← Return to WORKHUB</a></p><h1>CPAGrip partner offers</h1><p>Review each offer's requirements and eligibility before participating. WORKHUB records provider confirmations for review; rewards are not added to your wallet until provider settlement and available KES funding have been checked and approved.</p><div id=\"cpagrip-offer-wall\"></div></main></body></html>";
      return res.status(200).set("Cache-Control","no-store").set("X-Robots-Tag","noindex, nofollow").set("Referrer-Policy","no-referrer").type("html").send(html);
    } catch(e) {
      console.error("WORKHUB_CPAGRIP_WALL_RENDER_ERROR",e);
      return res.status(500).type("text").send("The offer wall could not be loaded.");
    }
  });

  app.post("/api/providers/cpagrip/postback", async (req,res) => {
    try {
      const config = cpagripConfig();
      if (!config.approved || !config.callbackSecure) return res.status(503).type("text").send("provider not approved or callback authentication is not configured");
      const p = {...(req.query||{}),...(req.body||{})};
      const trackingId = String(p.tracking_id||"").trim();
      const offerId = String(p.offer_id||"").trim();
      const payoutRaw = String(p.payout??"").trim();
      const payout = Number(payoutRaw);
      if (!verifyCpagripPostback(config.password,p.password) ||
          !/^[a-f0-9]{48}$/i.test(trackingId) ||
          !/^[A-Za-z0-9._-]{1,120}$/.test(offerId) ||
          !/^\d+(?:\.\d{1,6})?$/.test(payoutRaw) ||
          !Number.isFinite(payout) || payout <= 0 || payout > 1000000) {
        return res.status(403).type("text").send("invalid callback");
      }
      const click = (await pool.query(
        "SELECT c.*,m.account_status FROM provider_offer_clicks c JOIN members m ON m.id=c.member_id WHERE c.click_token=$1 AND c.offer_id='cpagrip-wall' AND c.created_at>now()-interval '45 days'",
        [trackingId]
      )).rows[0];
      if (!click || click.account_status !== "active") return res.status(404).type("text").send("unknown tracking id");
      const transactionId = cpagripEventId(trackingId,offerId,payoutRaw);
      await tx(async db => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))",["cpagrip:"+transactionId]);
        const prior = (await db.query(
          "SELECT member_id FROM provider_leads WHERE provider='cpagrip' AND provider_transaction_id=$1 FOR UPDATE",
          [transactionId]
        )).rows[0];
        if (prior) {
          if (prior.member_id !== click.member_id) throw Error("CPAGrip event member mismatch.");
          return;
        }
        await db.query(
          "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,status,raw_event) VALUES('cpagrip',$1,$2,$3,$4,$5,'provider_confirmed',$6::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
          [transactionId,click.member_id,offerId,"CPAGrip offer "+offerId,payout,JSON.stringify({tracking_id:trackingId,offer_id:offerId,payout:payoutRaw,transaction_id_available:false})]
        );
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_CPAGRIP_POSTBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  });

  app.get("/api/postbacks/pubscale", async (req,res) => {
    try {
      const c = pubscaleConfig();
      if (!c.enabled || !c.secret) return res.status(503).type("text").send("provider not configured");
      const q = req.query || {};
      const memberId = String(q.user_id || "").trim();
      const token = String(q.token || "").trim();
      const valueText = String(q.value ?? "").trim();
      const signature = String(q.signature || "").trim();
      const rewardValue = Number(valueText);
      if (!UUID_RE.test(memberId) || token.length < 1 || token.length > 200 ||
          !/^(?:\d+)(?:\.\d+)?$/.test(valueText) ||
          !Number.isFinite(rewardValue) || rewardValue <= 0 || rewardValue > 1000000000 ||
          !verifyPubscaleSignature(c.secret,memberId,valueText,token,signature)) {
        return res.status(403).type("text").send("invalid callback");
      }
      await tx(async db => {
        const member = await db.query("SELECT id FROM members WHERE id=$1 AND account_status='active' FOR SHARE",[memberId]);
        if (!member.rowCount) throw Error("PubScale callback member does not exist or is inactive.");
        const prior = await db.query("SELECT member_id FROM provider_leads WHERE provider='pubscale' AND provider_transaction_id=$1 FOR UPDATE",[token]);
        if (prior.rowCount) {
          if (prior.rows[0].member_id !== memberId) throw Error("PubScale transaction member mismatch.");
          return;
        }
        await db.query(
          "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('pubscale',$1,$2,'pubscale-offer','PubScale offer completion',0,$3,'PubScale app currency','provider_confirmed',$4::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",
          [token,memberId,rewardValue,JSON.stringify({user_id:memberId,value:valueText,token,signature_verified:true})]
        );
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_PUBSCALE_CALLBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  });


  // PubScale chargebacks use the same signed query parameters as S2S rewards.
  // This records an immutable reversal state; wallet debits remain an explicit admin
  // reconciliation step so a reversal cannot silently create a negative/spendable balance.
  app.get("/api/postbacks/pubscale/chargeback", async (req,res) => {
    try {
      const c = pubscaleConfig();
      if (!c.enabled || !c.secret) return res.status(503).type("text").send("provider not configured");
      const q = req.query || {};
      const memberId = String(q.user_id || "").trim();
      const token = String(q.token || "").trim();
      const valueText = String(q.value ?? "").trim();
      const signature = String(q.signature || "").trim();
      const reversalValue = Number(valueText);
      if (!UUID_RE.test(memberId) || token.length < 1 || token.length > 200 ||
          !/^-?(?:\d+)(?:\.\d+)?$/.test(valueText) ||
          !Number.isFinite(reversalValue) || reversalValue === 0 || Math.abs(reversalValue) > 1000000000 ||
          !verifyPubscaleSignature(c.secret,memberId,valueText,token,signature,true)) {
        return res.status(403).type("text").send("invalid callback");
      }
      await tx(async db => {
        const prior = (await db.query(
          "SELECT * FROM provider_leads WHERE provider='pubscale' AND provider_transaction_id=$1 FOR UPDATE",
          [token]
        )).rows[0];
        if (!prior || prior.member_id !== memberId) throw Error("PubScale chargeback does not match a recorded transaction.");
        const originalValue = Number(prior.provider_reward_value);
        if (!Number.isFinite(originalValue) || Math.trunc(Math.abs(reversalValue)) !== Math.trunc(originalValue)) {
          throw Error("PubScale chargeback amount does not match the original reward.");
        }
        if (prior.status === "provider_reversed" || prior.status === "reversal_after_payment") {
          await refundPreMaturityHubstarContribution(db,prior,{provider:"pubscale",chargeback:true,token,value:valueText});
          return;
        }
        await refundPreMaturityHubstarContribution(db,prior,{provider:"pubscale",chargeback:true,token,value:valueText});
        const nextStatus = prior.status === "paid" ? "reversal_after_payment" : "provider_reversed";
        await db.query(
          "UPDATE provider_leads SET status=$1,raw_event=raw_event || $2::jsonb,updated_at=now() WHERE id=$3",
          [nextStatus,JSON.stringify({chargeback:true,chargeback_value:valueText,chargeback_signature_verified:true}),prior.id]
        );
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_PUBSCALE_CHARGEBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  });


  // PubScale native Offers API. This remains feature-gated until PubScale approves
  // WORKHUB and supplies the dedicated App ID and Offerwall Publisher Key.
  let pubscaleOfferCache = { expiresAt: 0, offers: [] };
  async function fetchPubscaleOfferInventory() {
    const enabled = process.env.WORKHUB_PUBSCALE_OFFERS_ENABLED === "true" && process.env.WORKHUB_PUBSCALE_APPROVED === "true" && process.env.WORKHUB_PUBSCALE_CASH_REDEMPTION_APPROVED === "true";
    const appId = String(process.env.PUBSCALE_OFFERWALL_APP_ID || "").trim();
    const pubKey = String(process.env.PUBSCALE_OFFERWALL_PUB_KEY || "").trim();
    if (!enabled) return { status: "pending_approval", message: "PubScale offerwall is awaiting approval. Offers will appear here once approval and credentials are ready.", offers: [] };
    if (!/^[0-9]{8}$/.test(appId) || !pubKey) return { status: "credentials_required", message: "PubScale approval is enabled, but the App ID and Offerwall Publisher Key still need to be configured securely.", offers: [] };
    if (pubscaleOfferCache.expiresAt > Date.now() && pubscaleOfferCache.offers.length) return { status: "ready", offers: pubscaleOfferCache.offers };
    const response = await fetch("https://api-ow.pubscale.com/v1/offer/api", {
      method: "POST",
      headers: { "App-Id": appId, "Pub-Key": pubKey, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        page: 1,
        size: 1000,
        filt: [
          { dim: "platform", match: { type: "any", value: ["web"] } },
          { dim: "country", match: { type: "any", value: ["KE"] } }
        ]
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error("PubScale Offers API returned HTTP " + response.status + ".");
    const payload = await response.json();
    if (!Array.isArray(payload.offers)) throw new Error("PubScale returned an unexpected offers response.");
    const categoryFor = (type, rawCategories) => {
      const tags = Array.isArray(rawCategories) ? rawCategories.map(x => String(x).toUpperCase()) : [];
      const t = String(type || "").toUpperCase();
      const categories = [];
      if (tags.includes("SURVEY")) categories.push("Surveys");
      if (tags.includes("GAMING")) categories.push("Games");
      if (tags.includes("FINANCE") || tags.includes("DEPOSIT")) categories.push("Finance");
      if (t === "CPI" || t === "APK_INSTALL") categories.push("App installs");
      if (t === "CPR" || t === "APK_REGISTER") categories.push("Sign-ups");
      if (t === "CPL") categories.push("Leads");
      if (t === "CPE") categories.push("Engagement");
      if (t === "CPC") categories.push("Clicks");
      if (t === "CPA") categories.push("Actions");
      return [...new Set(categories.length ? categories : ["Other"])];
    };
    const offers = payload.offers.filter(o => {
      const categories = Array.isArray(o.ctg) ? o.ctg.map(x => String(x).toUpperCase()) : [];
      const goals = Array.isArray(o.gls) ? o.gls.flatMap(g => [g.ttl,g.instr]) : [];
      // Finance/deposit categories are excluded conservatively; PubScale's offer API
      // does not provide a reliable universal price/fee flag for every campaign.
      if (categories.some(x => x === "FINANCE" || x === "DEPOSIT")) return false;
      return isSafeProviderOffer([o.name,o.desc?.raw,o.desc?.short,o.off_type,categories,goals]);
    }).map(o => ({
      id: String(o.id || ""),
      name: String(o.name || "Partner offer").slice(0, 180),
      description: String(o.desc?.raw || "").slice(0, 1400),
      type: String(o.off_type || "Offer").slice(0, 40),
      categories: categoryFor(o.off_type, o.ctg),
      platform: String(o.os || "web").slice(0, 24),
      payoutAmount: Number(o.pyt?.amt || 0),
      payoutCurrency: String(o.pyt?.cur || "provider currency").slice(0, 24),
      appPayoutAmount: Number(o.inapp_pyt?.amt || 0),
      appPayoutCurrency: String(o.inapp_pyt?.cur || "").slice(0, 24),
      image: typeof o.crtvs?.ic_url === "string" && o.crtvs.ic_url.startsWith("https://") ? o.crtvs.ic_url : null,
      goals: Array.isArray(o.gls) ? o.gls.slice(0, 20).map(g => ({
        id: String(g.id || ""),
        title: String(g.ttl || "Complete offer step").slice(0, 180),
        instructions: String(g.instr || "").slice(0, 1200),
        payoutAmount: Number(g.pyt?.amt || 0),
        payoutCurrency: String(g.pyt?.cur || o.pyt?.cur || "").slice(0, 24)
      })) : [],
      trackingUrl: String(o.trk_url || "")
    })).filter(o => o.id && o.trackingUrl);
    pubscaleOfferCache = { expiresAt: Date.now() + 5 * 60 * 1000, offers };
    return { status: "ready", offers };
  }

  app.get("/api/my/pubscale-offers", auth, async (req,res) => {
    try {
      const result = await fetchPubscaleOfferInventory();
      return json(res, { provider: "PubScale", ...result });
    } catch(e) {
      console.error("WORKHUB_PUBSCALE_OFFERS_FETCH_FAILED", { message: e.message });
      return json(res, { provider: "PubScale", status: "temporarily_unavailable", message: "PubScale offers could not be loaded right now. Please try again later.", offers: [] }, 502);
    }
  });

  app.post("/api/my/pubscale-offers/:offerId/launch", auth, async (req,res) => {
    try {
      if (req.body?.consentAccepted !== true) return json(res,{error:"Please review the PubScale privacy notice and provide consent before opening this activity."},400);
      const result = await fetchPubscaleOfferInventory();
      if (result.status !== "ready") return json(res, { error: result.message }, 503);
      const offer = result.offers.find(o => o.id === String(req.params.offerId));
      if (!offer) return json(res, { error: "This PubScale offer is no longer available for Kenya." }, 404);
      const target = new URL(offer.trackingUrl);
      if (target.protocol !== "https:" || target.hostname !== "api-ow.pubscale.com" || !target.pathname.startsWith("/v2/tracking/click")) {
        return json(res, { error: "PubScale supplied an invalid tracking link." }, 502);
      }
      target.searchParams.set("user_id", String(req.user.id));
      target.searchParams.set("sub_source", "workhub");
      for (const key of ["gaid", "idfa"]) {
        const value = target.searchParams.get(key);
        if (value && value.includes("{")) target.searchParams.delete(key);
      }
      const consentToken = crypto.randomBytes(24).toString("hex");
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,$3,$4,$5,now())",
        [consentToken,req.user.id,"pubscale:"+String(offer.id),String(offer.name||"PubScale activity").slice(0,180),"pubscale-activity-consent-2026-12-25"]
      );
      return json(res, { url: target.toString() });
    } catch(e) {
      return json(res, { error: e.message || "Could not launch this PubScale offer." }, 400);
    }
  });

  app.get("/api/my/provider-status",auth,(req,res)=>json(res,{providers:memberProviderConnectionStatus()}));

  app.post("/api/my/bitlabs-wall",auth,async(req,res)=>{
    try{
      if(req.body?.consentAccepted!==true)return json(res,{error:"Please review BitLabs' privacy notice and provide consent before opening surveys."},400);
      const url=bitlabsWallUrl(req);
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,'bitlabs-wall','BitLabs survey wall',$3,now())",
        [crypto.randomBytes(24).toString("hex"),req.user.id,"bitlabs-survey-consent-2026-12-25"]
      );
      return json(res,{provider:"BitLabs",url});
    }catch(e){return json(res,{error:e.message},e.status||503);}
  });
  const bitlabsCallback=async(req,res)=>{
    try {
      const c=bitlabsConfig();
      if(!c.enabled||!c.appSecret)return res.status(503).type("text").send("provider disabled");
      if(!verifyBitlabsCallback(req,c.appSecret))return res.status(403).type("text").send("invalid signature");
      const q=req.query||{};
      const memberId=String(q.uid||"").trim(),txId=String(q.tx||"").trim();
      const state=String(q.offer_state||"").trim().toUpperCase();
      const reward=Number(q.val||0),usd=Number(q.usd||0);
      const offerId=String(q.offer_id||"bitlabs").slice(0,120);
      const taskName=String(q.task_name||q.offer_name||"BitLabs assignment").slice(0,300);
      const ref=String(q.ref||"").trim();
      if(!UUID_RE.test(memberId)||txId.length<1||txId.length>200||!["COMPLETED","PENDING","RECONCILED","NONE"].includes(state)||!Number.isFinite(reward)||reward<0||!Number.isFinite(usd)||usd<0)return res.status(400).type("text").send("invalid callback");
      if(state==="PENDING"||state==="NONE")return res.status(200).type("text").send("ok");
      await tx(async db=>{
        const targetTx=state==="RECONCILED"&&ref?ref:txId;
        const prior=(await db.query("SELECT * FROM provider_leads WHERE provider='bitlabs' AND provider_transaction_id=$1 FOR UPDATE",[targetTx])).rows[0];
        if(state==="COMPLETED") {
          if(prior) {
            if(prior.member_id!==memberId)throw Error("BitLabs transaction member mismatch");
            if(prior.status!=="paid")await db.query("UPDATE provider_leads SET status='provider_confirmed',provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency='BitLabs app currency',task_name=$3,raw_event=$4::jsonb,updated_at=now() WHERE id=$5",[usd,reward,taskName,JSON.stringify({state,txId,offerId,taskName,reward,usd,ref}),prior.id]);
          } else {
            await db.query("INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('bitlabs',$1,$2,$3,$4,$5,$6,'BitLabs app currency','provider_confirmed',$7::jsonb)",[txId,memberId,offerId,taskName,usd,reward,JSON.stringify({state,txId,offerId,taskName,reward,usd,ref})]);
          }
        } else if(state==="RECONCILED") {
          if(prior) {
            if(prior.member_id!==memberId)throw Error("BitLabs reconciliation member mismatch");
            await refundPreMaturityHubstarContribution(db,prior,{provider:"bitlabs",state,txId,ref,reward,usd});
            await db.query("UPDATE provider_leads SET status=CASE WHEN status IN ('paid','reversal_after_payment') THEN 'reversal_after_payment' ELSE 'provider_reversed' END,updated_at=now(),raw_event=$1::jsonb WHERE id=$2",[JSON.stringify({state,txId,ref,reward,usd,offerId}),prior.id]);
          } else {
            await db.query("INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('bitlabs',$1,$2,$3,$4,$5,$6,'BitLabs app currency','provider_reversed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",[txId,memberId,offerId,taskName,usd,reward,JSON.stringify({state,txId,ref,reward,usd,offerId})]);
          }
        }
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_BITLABS_CALLBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  };
  app.get("/api/providers/bitlabs/callback",bitlabsCallback);
  app.get("/api/my/provider-offers", auth, async (req,res) => {
    try {
      const offers = await fetchMonlixOffers();
      return json(res, {
        provider:"Monlix",
        cpagrip: providerConnectionStatus().cpagrip,
        offers:offers.map(o=>({
          id:String(o.id),
          name:String(o.name || "Partner assignment").slice(0,180),
          description:String(o.description || "").slice(0,1200),
          payoutUsd:Number(o.payout),
          categories:Array.isArray(o.categories)?o.categories.map(String):[],
          platform:String(o.os || o.oss || "all"),
          image:typeof o.image==="string" && /^https:\/\//.test(o.image)?o.image:null
        }))
      });
    } catch(e) {
      return json(res,{error:e.message},e.status||502);
    }
  });

  app.post("/api/my/provider-offers/:offerId/launch", auth, async (req,res) => {
    try {
      if (req.body?.consentAccepted !== true) return json(res,{error:"Please review Monlix's privacy notice and provide consent before opening this activity."},400);
      const offers = await fetchMonlixOffers();
      const offer = offers.find(o=>String(o.id)===String(req.params.offerId));
      if (!offer) return json(res,{error:"This offer is no longer available for Kenya."},404);
      const clickToken=crypto.randomBytes(24).toString("hex");
      const target=String(offer.url).replace(/\{\{userid\}\}/gi,req.user.id);
      const parsed=new URL(target);
      parsed.searchParams.set("subId",clickToken);
      if(parsed.protocol!=="https:"||parsed.hostname!=="api.monlix.com")return json(res,{error:"Provider tracking link is invalid."},502);
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name,consent_version,consented_at) VALUES($1,$2,$3,$4,$5,now())",
        [clickToken,req.user.id,String(offer.id),String(offer.name||"Partner assignment").slice(0,180),"monlix-activity-consent-2026-12-25"]
      );
      return json(res,{url:parsed.toString()});
    } catch(e) {
      return json(res,{error:e.message},e.status||400);
    }
  });

  const monlixPostback = async (req,res) => {
    try {
      const c=config();
      if(!c.enabled||!c.secret)return res.status(503).type("text").send("provider disabled");
      const p={...(req.query||{}),...(req.body||{})};
      if(!secureEqual(p.secretKey,c.secret))return res.status(403).type("text").send("invalid secret");
      const clickToken=String(p.subId||"").trim();
      const providerUserId=String(p.userId||"").trim();
      const transactionId=String(p.transactionId||"").trim();
      const taskName=String(p.taskName||"Partner assignment").trim().slice(0,300);
      const status=String(p.status||"");
      const payout=Number(p.payout||0);
      const rewardValue=Number(p.rewardValue||0);
      if(!/^[a-f0-9]{48}$/i.test(clickToken)||!UUID_RE.test(providerUserId)||transactionId.length<5||transactionId.length>200||!["1","2"].includes(status)||!Number.isFinite(payout)||payout<0) {
        return res.status(400).type("text").send("invalid callback");
      }
      const click=(await pool.query(
        "SELECT * FROM provider_offer_clicks WHERE click_token=$1 AND member_id=$2 AND created_at>now()-interval '45 days'",
        [clickToken,providerUserId]
      )).rows[0];
      if(!click)return res.status(404).type("text").send("unknown click");
      await tx(async db=>{
        const prior=(await db.query("SELECT * FROM provider_leads WHERE provider='monlix' AND provider_transaction_id=$1 FOR UPDATE",[transactionId])).rows[0];
        if(status==="1") {
          if(prior)return;
          await db.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('monlix',$1,$2,$3,$4,$5,$6,$7,'provider_confirmed',$8::jsonb)",
            [transactionId,click.member_id,click.offer_id,taskName,payout,Number.isFinite(rewardValue)?rewardValue:null,String(p.rewardCurrency||"").slice(0,40)||null,JSON.stringify({status,userId:providerUserId,subId:clickToken,transactionId,payout,rewardValue:p.rewardValue||null})]
          );
        } else if(prior) {
          await refundPreMaturityHubstarContribution(db,prior,{provider:"monlix",status,transactionId,payout});
          await db.query(
            "UPDATE provider_leads SET status=CASE WHEN status IN ('paid','reversal_after_payment') THEN 'reversal_after_payment' ELSE 'provider_reversed' END,updated_at=now(),raw_event=$1::jsonb WHERE id=$2",
            [JSON.stringify({status,transactionId,chargeback:true}),prior.id]
          );
        } else {
          await db.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,status,raw_event) VALUES('monlix',$1,$2,$3,$4,$5,'provider_reversed',$6::jsonb)",
            [transactionId,click.member_id,click.offer_id,taskName,payout,JSON.stringify({status,transactionId,chargeback:true})]
          );
        }
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_MONLIX_POSTBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  };
  app.get("/api/providers/monlix/postback",monlixPostback);
  app.post("/api/providers/monlix/postback",monlixPostback);

  // TimeWall publisher postback. The callback is recorded for owner review;
  // it never credits member earnings directly.
  const timewallAllowedIps = new Set(["18.156.132.55","51.81.120.73","142.111.248.18"]);
  const timewallBaseUrl = "https://workhub.co.ke/api/postbacks/timewall/";
  const timewallSignatureValid = (req, secret) => {
    const q = req.query || {};
    const supplied = String(q.signature || "");
    if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
    const keys = Object.keys(q).filter(k => k !== "signature").sort((a,b) => Buffer.compare(Buffer.from(a,"utf8"),Buffer.from(b,"utf8")));
    if (keys.some(k => !/^[A-Za-z][A-Za-z0-9_]*$/.test(k) || (typeof q[k] !== "string" && typeof q[k] !== "number"))) return false;
    const canonical = keys.map(k => k + String(q[k])).join("");
    const expected = crypto.createHmac("sha256",secret).update(timewallBaseUrl + canonical,"utf8").digest("hex");
    return secureEqual(expected.toLowerCase(),supplied.toLowerCase());
  };
  const timewallPostback = async (req,res) => {
    try {
      const secret = String(process.env.TIMEWALL_SECRET_KEY || "").trim();
      if (!secret) return res.status(503).type("text").send("provider not configured");
      const remoteIp = String(req.ip || "").replace(/^::ffff:/,"");
      if (!timewallAllowedIps.has(remoteIp)) return res.status(403).type("text").send("IP not allowed");
      if (!timewallSignatureValid(req,secret)) return res.status(403).type("text").send("invalid signature");

      const q = req.query || {};
      const memberId = String(q.userID || "").trim();
      const transactionId = String(q.transactionID || "").trim();
      const revenueRaw = String(q.revenue ?? "");
      const revenue = Number(revenueRaw);
      const currencyAmountRaw = q.currencyAmount == null ? "" : String(q.currencyAmount);
      const currencyAmount = currencyAmountRaw === "" ? null : Number(currencyAmountRaw);
      const eventType = String(q.type || "").trim().toLowerCase().replace(/-/g,"_");
      const offerName = String(q.offername || "TimeWall assignment").trim().slice(0,180);
      const offerDetail = String(q.offerdetail || "").trim().slice(0,1000);
      const reason = String(q.reason || "").trim().slice(0,500);
      const currency = String(q.currency || "").trim().slice(0,40);
      const withdrawalId = String(q.withdrawid || "").trim().slice(0,200);
      const providerIp = String(q.ip || "").trim().slice(0,64);

      if (!UUID_RE.test(memberId) || transactionId.length < 1 || transactionId.length > 200 ||
          !revenueRaw || !Number.isFinite(revenue) || revenue < 0 ||
          (currencyAmountRaw !== "" && (!Number.isFinite(currencyAmount) || currencyAmount < 0)) ||
          !eventType) return res.status(400).type("text").send("invalid callback");

      const event = {eventType,memberId,transactionId,revenue:revenueRaw,currencyAmount:currencyAmountRaw || null,currency,offerName,offerDetail,reason,withdrawalId,providerIp};
      let nextStatus = null;
      if (["conversion","completed","complete","credit","success","1"].includes(eventType)) {
        if (revenue <= 0) return res.status(400).type("text").send("invalid revenue");
        nextStatus = "provider_confirmed";
      } else if (["hold","pending"].includes(eventType)) {
        nextStatus = "provider_hold";
      } else if (["hold_cancelled","hold_canceled"].includes(eventType)) {
        nextStatus = "provider_hold_cancelled";
      } else if (["chargeback","reversal","reversed","debit","2"].includes(eventType)) {
        nextStatus = "provider_reversed";
      } else {
        // Non-conversion notifications (for example payout/withdrawal notices)
        // are acknowledged but never treated as member earnings.
        return res.status(200).type("text").send("ignored");
      }

      await tx(async db => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))",["timewall:" + transactionId]);
        const member = (await db.query("SELECT id FROM members WHERE id=$1 AND account_status='active'",[memberId])).rows[0];
        if (!member) throw Error("TimeWall member ID is not an active WORKHUB account.");
        const prior = (await db.query("SELECT * FROM provider_leads WHERE provider='timewall' AND provider_transaction_id=$1 FOR UPDATE",[transactionId])).rows[0];
        if (prior && prior.member_id !== memberId) throw Error("TimeWall transaction member mismatch.");

        if (prior) {
          if(nextStatus==="provider_reversed")await refundPreMaturityHubstarContribution(db,prior,{provider:"timewall",event});
          let status = nextStatus;
          if (nextStatus === "provider_reversed" && ["paid","reversal_after_payment"].includes(prior.status)) status = "reversal_after_payment";
          if (prior.status === "paid" && nextStatus !== "provider_reversed") status = "paid";
          await db.query(
            "UPDATE provider_leads SET provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency=$3,task_name=$4,status=$5,raw_event=$6::jsonb,updated_at=now() WHERE id=$7",
            [revenue,currencyAmount,currency || null,offerName + (offerDetail ? " — " + offerDetail : ""),status,JSON.stringify(event),prior.id]
          );
        } else {
          await db.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('timewall',$1,$2,'timewall',$3,$4,$5,$6,$7,$8::jsonb)",
            [transactionId,memberId,offerName + (offerDetail ? " — " + offerDetail : ""),revenue,currencyAmount,currency || null,nextStatus,JSON.stringify(event)]
          );
        }
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_TIMEWALL_POSTBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  };
  app.get("/api/postbacks/timewall",timewallPostback);
  app.get("/api/postbacks/timewall/",timewallPostback);

  app.post("/api/internal/hubstar/release",async(req,res)=>{
    const got=String(req.get("x-workhub-cron-secret")||""),expected=String(process.env.WORKHUB_CRON_SECRET||"");
    if(!expected||got.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(expected)))return json(res,{error:"Unauthorized scheduler request."},401);
    try{
      const result=await tx(async db=>{
        const contributions=await releaseMatureHubstarContributions(db);
        const rewards=await settleHubstarReferrals(db,ledger);
        return {contributions,rewards};
      });
      return json(res,{message:"Mature HUBSTAR contributions and referral rewards processed.",...result});
    }catch(e){console.error("WORKHUB_HUBSTAR_RELEASE_ERROR",e);return json(res,{error:"HUBSTAR reward release failed."},500);}
  });


  app.get("/api/admin/provider-leads",auth,admin,async(req,res)=>{
    const [r,settings,settlements,poolState]=await Promise.all([
      pool.query(
        "SELECT l.id,l.provider,l.provider_transaction_id,l.member_id,l.offer_id,l.task_name,l.provider_payout_usd,l.provider_reward_value,l.provider_reward_currency,l.status,l.reward_kes,l.provider_kes_per_usd,l.member_share_percent,l.owner_share_percent,l.owner_share_kes,l.settlement_id,l.created_at,m.full_name AS member_name,m.email,hc.id AS hubstar_contribution_id,hc.amount_kes AS hubstar_contribution_kes,hc.released_at AS hubstar_released_at,hc.reversed_at AS hubstar_reversed_at,hr.amount_kes AS hubstar_reversal_kes,hr.created_at AS hubstar_reversal_at,hr.details AS hubstar_reversal_details,bf.source_name AS hubstar_fund_name FROM provider_leads l JOIN members m ON m.id=l.member_id LEFT JOIN LATERAL (SELECT id,amount_kes,business_fund_id,released_at,reversed_at FROM hubstar_pool_ledger WHERE provider_lead_id=l.id AND entry_type='commission_contribution' ORDER BY created_at DESC LIMIT 1) hc ON true LEFT JOIN LATERAL (SELECT amount_kes,created_at,details FROM hubstar_pool_ledger WHERE reversal_of_id=hc.id AND entry_type='commission_contribution_reversal' LIMIT 1) hr ON true LEFT JOIN business_funds bf ON bf.id=hc.business_fund_id ORDER BY l.created_at DESC LIMIT 200"
      ),
      pool.query("SELECT provider_kes_per_usd,provider_member_share_percent,provider_owner_share_percent FROM workhub_finance_settings WHERE singleton=true"),
      pool.query("SELECT id,provider_name,provider_reference,kes_amount,allocated_kes,business_fund_id FROM provider_settlements WHERE status='converted' AND kes_amount>0 ORDER BY converted_at DESC LIMIT 100"),
      pool.query("SELECT balance_kes FROM hubstar_pool WHERE singleton=true")
    ]);
    const rate=Number(settings.rows[0]?.provider_kes_per_usd??130);
    const memberShare=Number(settings.rows[0]?.provider_member_share_percent??43);
    const ownerShare=Number(settings.rows[0]?.provider_owner_share_percent??57);
    const leads=r.rows.map(l=>{
      // Retain legacy Moonetix transactions for financial audit only; the retired
      // integration has no live reward calculation or approval path.
      if(l.provider==="moonetix") return {...l,integrationRetired:true,calculatedGrossKes:null,calculatedRewardKes:null,calculationRate:null,calculationMemberSharePercent:null,calculationOwnerSharePercent:null};
      const leadRate=rate;
      const leadMemberShare=memberShare;
      const leadOwnerShare=ownerShare;
      const grossKes=Math.round(Number(l.provider_payout_usd||0)*leadRate);
      const fixedReward=l.provider==="theoremreach"||l.provider==="torox";
      const calculatedRewardKes=fixedReward
        ? Math.round(Number(l.provider_reward_value||0))
        : Math.round(grossKes*leadMemberShare/100);
      return {...l,calculatedGrossKes:grossKes,calculatedRewardKes,calculationRate:leadRate,calculationMemberSharePercent:fixedReward?null:leadMemberShare,calculationOwnerSharePercent:fixedReward?null:leadOwnerShare};
    });
    const funds=await pool.query("SELECT id,source_name,available_amount FROM business_funds WHERE available_amount>0 ORDER BY created_at DESC LIMIT 100");
    return json(res,{leads,funds:funds.rows,settlements:settlements.rows.map(x=>({...x,unallocatedKes:Math.max(0,Number(x.kes_amount||0)-Number(x.allocated_kes||0))})).filter(x=>Number(x.unallocatedKes)>0),hubstar:{balanceKes:Number(poolState.rows[0]?.balance_kes||0),contributionPercent:10,rewardKes:20},rewardSettings:{kesPerUsd:rate,memberSharePercent:memberShare,ownerSharePercent:ownerShare},connection:{monlixEnabled:config().enabled,credentialsConfigured:Boolean(config().appId&&config().apiKey&&config().secret),bitlabsEnabled:bitlabsConfig().enabled,bitlabsCredentialsConfigured:Boolean(bitlabsConfig().appToken&&bitlabsConfig().appSecret),timewallConfigured:Boolean(process.env.TIMEWALL_SECRET_KEY)}});
  });

  app.post("/api/admin/provider-leads/:id/approve",auth,admin,async(req,res)=>{
    try {
      const fundingId=String(req.body.fundingId||"");
      const settlementId=String(req.body.settlementId||"");
      let paidSummary;
      await tx(async db=>{
        const lead=(await db.query("SELECT * FROM provider_leads WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
        if(!lead)throw Error("Provider lead not found.");
        if(lead.provider==="moonetix")throw Error("Moonetix has been removed from WORKHUB. Its historical record is retained for audit and cannot be paid through the retired integration.");
        if(lead.status!=="provider_confirmed")throw Error("Only a provider-confirmed lead can be approved and paid.");
        const settings=(await db.query("SELECT provider_kes_per_usd,provider_member_share_percent,provider_owner_share_percent FROM workhub_finance_settings WHERE singleton=true FOR SHARE")).rows[0];
        const rate=Number(settings?.provider_kes_per_usd??130);
        const memberShare=Number(settings?.provider_member_share_percent??43);
        const ownerShare=Number(settings?.provider_owner_share_percent??57);
        const payoutUsd=Number(lead.provider_payout_usd);
        if(!Number.isFinite(payoutUsd)||payoutUsd<=0)throw Error("This provider did not report a valid USD payout. No reward can be calculated.");
        if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(memberShare)||!Number.isFinite(ownerShare)||Math.abs(memberShare+ownerShare-100)>0.0001)throw Error("Provider reward settings are invalid. Check the admin payout settings.");
        const grossKes=Math.round(payoutUsd*rate);
        // TheoremReach sends the final member-currency reward. Do not
        // apply WORKHUB's member split a second time.
        const reward=(lead.provider==="theoremreach"||lead.provider==="torox")
          ? Math.round(Number(lead.provider_reward_value||0))
          : Math.round(grossKes*memberShare/100);
        const ownerShareKes=grossKes-reward;
        if(!Number.isSafeInteger(reward)||reward<1)throw Error("The calculated member reward is below KSh 1.");
        if((lead.provider==="theoremreach"||lead.provider==="torox")&&reward>grossKes)throw Error("The provider-reported member reward exceeds the calculated gross KSh value. Reconcile the provider payout before approval.");
        if(!settlementId)throw Error("Select the converted provider settlement that funded this partner task.");
        const settlement=(await db.query("SELECT * FROM provider_settlements WHERE id=$1 FOR UPDATE",[settlementId])).rows[0];
        if(!settlement||settlement.status!=="converted"||!settlement.business_fund_id)throw Error("Choose a provider settlement converted into verified KES.");
        if(String(settlement.business_fund_id)!==fundingId)throw Error("The selected KES fund must match the selected provider settlement.");
        if(Number(settlement.allocated_kes||0)+grossKes>Number(settlement.kes_amount||0))throw Error("This provider settlement does not have enough unallocated KES for this task.");
        const hubstarContribution=Math.floor(ownerShareKes*0.10);
        const totalFundDebit=reward+hubstarContribution;
        const fund=(await db.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[fundingId])).rows[0];
        if(!fund||Number(fund.available_amount)<totalFundDebit)throw Error("The selected verified KES fund must cover the member reward and HUBSTAR contribution.");
        const wallet=(await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[lead.member_id])).rows[0];
        if(!wallet)throw Error("Member wallet not found.");
        const next=Number(wallet.earnings_balance)+reward;
        await db.query("UPDATE business_funds SET available_amount=available_amount-$1 WHERE id=$2",[totalFundDebit,fund.id]);
        await db.query("UPDATE provider_settlements SET allocated_kes=allocated_kes+$1 WHERE id=$2",[grossKes,settlement.id]);
        if(hubstarContribution>0)await db.query("INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reference,details) VALUES('commission_contribution',$1,$2,$3,$4,$5::jsonb)",[hubstarContribution,lead.id,fund.id,"hubstar-contribution:"+lead.id,JSON.stringify({settlementId:settlement.id,ownerShareKes,allocationPercent:10})]);
        await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[next,next,wallet.id]);
        await ledger(db,{memberId:lead.member_id,walletId:wallet.id,bucket:"earnings",type:"provider_task_reward",amount:reward,balance:next,reference:"provider-reward:"+lead.id,description:"Approved partner task: "+lead.task_name});
        await db.query("UPDATE provider_leads SET status='paid',reward_kes=$1,funding_id=$2,settlement_id=$3,paid_by=$4,paid_at=now(),provider_kes_per_usd=$5,member_share_percent=$6,owner_share_percent=$7,owner_share_kes=$8,updated_at=now() WHERE id=$9",[reward,fund.id,settlement.id,req.user.id,rate,memberShare,ownerShare,ownerShareKes,lead.id]);
        const referral=(await db.query("SELECT * FROM referrals WHERE referred_member_id=$1 AND status IN ('pending','qualified') FOR UPDATE",[lead.member_id])).rows[0];
        if(referral){
          const prior=(await db.query("SELECT count(*)::int AS n FROM provider_leads WHERE member_id=$1 AND status='paid' AND id<>$2",[lead.member_id,lead.id])).rows[0];
          if(Number(prior.n)===0)await db.query("UPDATE referrals SET status='qualified',reward_amount=20,qualifying_provider_lead_id=$1 WHERE id=$2",[lead.id,referral.id]);
        }
        await settleHubstarReferrals(db,ledger);
        await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Partner work approved',$2,'task_review')",[lead.member_id,"Your completed partner assignment was verified and KSh "+reward.toLocaleString("en-KE")+" has been added to your WORKHUB earnings balance."]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_task_reward_paid','provider_lead',$2,$3::jsonb)",[req.user.id,lead.id,JSON.stringify({provider:lead.provider,providerTransactionId:lead.provider_transaction_id,memberId:lead.member_id,providerPayoutUsd:payoutUsd,grossKes,kesPerUsd:rate,memberSharePercent:memberShare,ownerSharePercent:ownerShare,rewardKes:reward,ownerShareKes,hubstarContributionKes:hubstarContribution,settlementId:settlement.id,fundingId:fund.id})]);
        paidSummary={rewardKes:reward,grossKes,ownerShareKes,hubstarContributionKes:hubstarContribution,kesPerUsd:rate,memberSharePercent:memberShare,ownerSharePercent:ownerShare};
      });
      return json(res,{message:"Work approved against the matching converted provider settlement. Member reward and HUBSTAR contribution funded.",...paidSummary});
    } catch(e) { return json(res,{error:e.message},400); }
  });

  app.post("/api/admin/provider-leads/:id/reject",auth,admin,async(req,res)=>{
    try {
      const note=String(req.body.note||"").trim();
      if(note.length<10||note.length>1000)throw Error("Enter a clear reason for rejecting this provider lead.");
      await tx(async db=>{
        const lead=(await db.query("SELECT * FROM provider_leads WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
        if(!lead||lead.status!=="provider_confirmed")throw Error("Only pending provider-confirmed leads can be rejected.");
        await db.query("UPDATE provider_leads SET status='rejected',updated_at=now() WHERE id=$1",[lead.id]);
        await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Partner work not approved',$2,'task_review')",[lead.member_id,"Your partner assignment was not approved: "+note]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_task_reward_rejected','provider_lead',$2,$3::jsonb)",[req.user.id,lead.id,JSON.stringify({provider:lead.provider,providerTransactionId:lead.provider_transaction_id,reason:note})]);
      });
      return json(res,{message:"Provider lead rejected; no worker reward was credited."});
    } catch(e) { return json(res,{error:e.message},400); }
  });
}

module.exports = {ensureProviderSchema,registerProviders,isSafeProviderOffer,providerConnectionStatus,memberProviderConnectionStatus,cpagripConfig,cpagripEventId,verifyCpagripPostback};
