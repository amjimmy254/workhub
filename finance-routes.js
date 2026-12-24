const crypto = require("crypto");

function isWithdrawalConfigurationReady(env = process.env) {
  if (env.WORKHUB_WITHDRAWALS_ENABLED !== "true" ||
      env.PALPLUSS_B2C_FEES_CONFIRMED !== "true" ||
      env.WORKHUB_PALPLUSS_PAYOUTS_AUTHORIZED !== "true" ||
      !String(env.PALPLUSS_API_KEY || "").trim()) return false;
  const secret = String(env.PALPLUSS_WEBHOOK_SECRET || "").trim();
  if (!secret.startsWith("whsec_")) return false;
  const secretBytes = Buffer.from(secret.slice(6), "base64");
  if (secretBytes.length < 24 || secretBytes.length > 64) return false;
  try {
    const publicUrl = new URL(String(env.WORKHUB_PUBLIC_URL || ""));
    const apiUrl = new URL(String(env.PALPLUSS_API_BASE_URL || "https://api.palpluss.com/v1"));
    if (publicUrl.protocol !== "https:" || !publicUrl.hostname || apiUrl.protocol !== "https:" || !apiUrl.hostname) return false;
  } catch {
    return false;
  }
  return true;
}

async function ensureFinanceSchema(pool) {
  await pool.query("ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS provider_amount bigint");
  await pool.query("ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS workhub_fee bigint");
  await pool.query("ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS provider_fee bigint");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workhub_finance_settings (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
      minimum_withdrawal_balance bigint,
      provider_kes_per_usd numeric(12,4) NOT NULL DEFAULT 130,
      provider_member_share_percent numeric(5,2) NOT NULL DEFAULT 43,
      provider_owner_share_percent numeric(5,2) NOT NULL DEFAULT 57,
      updated_by uuid REFERENCES members(id) ON DELETE SET NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("ALTER TABLE workhub_finance_settings ADD COLUMN IF NOT EXISTS provider_kes_per_usd numeric(12,4) NOT NULL DEFAULT 130");
  await pool.query("ALTER TABLE workhub_finance_settings ADD COLUMN IF NOT EXISTS provider_member_share_percent numeric(5,2) NOT NULL DEFAULT 43");
  await pool.query("ALTER TABLE workhub_finance_settings ADD COLUMN IF NOT EXISTS provider_owner_share_percent numeric(5,2) NOT NULL DEFAULT 57");
  await pool.query("INSERT INTO workhub_finance_settings(singleton,minimum_withdrawal_balance,provider_kes_per_usd,provider_member_share_percent,provider_owner_share_percent) VALUES(true,800,130,43,57) ON CONFLICT(singleton) DO NOTHING");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_settlements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_name text NOT NULL,
      provider_reference text NOT NULL UNIQUE,
      crypto_amount numeric(24,8) NOT NULL CHECK(crypto_amount > 0),
      currency text NOT NULL,
      status text NOT NULL DEFAULT 'received' CHECK(status IN ('received','converted')),
      kes_amount bigint,
      kes_per_crypto_unit numeric(24,10),
      conversion_reference text,
      evidence_note text NOT NULL,
      received_at timestamptz NOT NULL DEFAULT now(),
      converted_at timestamptz,
      business_fund_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      recorded_by uuid REFERENCES members(id) ON DELETE SET NULL
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_settlements_status_received ON provider_settlements(status, received_at DESC)");
  await pool.query("ALTER TABLE provider_settlements ADD COLUMN IF NOT EXISTS allocated_kes bigint NOT NULL DEFAULT 0 CHECK(allocated_kes>=0)");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS member_payout_methods (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      method_type text NOT NULL CHECK(method_type IN ('mpesa','bank','paypal','crypto')),
      label text NOT NULL CHECK(length(label) BETWEEN 2 AND 60),
      destination text NOT NULL CHECK(length(destination) BETWEEN 3 AND 500),
      network text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(member_id,id)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_member_payout_methods_member ON member_payout_methods(member_id,created_at DESC)");

}

function registerFinance(app, {pool, auth, admin, tx, json}) {

  app.get("/api/my/payout-methods", auth, async (req,res) => {
    const r = await pool.query(
      "SELECT id,method_type AS type,label,destination,network,created_at FROM member_payout_methods WHERE member_id=$1 ORDER BY created_at DESC",
      [req.user.id]
    );
    const withdrawalsEnabled=isWithdrawalConfigurationReady(process.env);
    return json(res,{withdrawalsEnabled,methods:r.rows.map(m=>({...m,available:m.type==="mpesa"&&withdrawalsEnabled}))});
  });

  app.post("/api/my/payout-methods", auth, async (req,res) => {
    try {
      const type=String(req.body.type||"").trim().toLowerCase();
      const label=String(req.body.label||"").trim();
      const destination=String(req.body.destination||"").trim();
      const network=String(req.body.network||"").trim();
      if(!["mpesa","bank","paypal","crypto"].includes(type)) throw Error("Choose M-Pesa, Bank, PayPal or Crypto.");
      if(label.length<2||label.length>60) throw Error("Enter a label between 2 and 60 characters.");
      if(destination.length<3||destination.length>500) throw Error("Enter a valid payout destination.");
      if(type==="mpesa"&&!/^(?:\+?254|0)7\d{8}$/.test(destination.replace(/[\s-]/g,""))) throw Error("Enter a valid Kenyan M-Pesa number.");
      if(type==="paypal"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) throw Error("Enter a valid PayPal email address.");
      if(type==="crypto"&&(!network||network.length>80)) throw Error("Enter the crypto network.");
      const r=await pool.query(
        "INSERT INTO member_payout_methods(member_id,method_type,label,destination,network) VALUES($1,$2,$3,$4,$5) RETURNING id,method_type AS type,label,destination,network,created_at",
        [req.user.id,type,label,destination,network||null]
      );
      return json(res,{message:"Payout method saved.",method:{...r.rows[0],available:type==="mpesa"}},201);
    } catch(e) { return json(res,{error:e.message},400); }
  });

  app.put("/api/my/payout-methods/:id", auth, async (req,res) => {
    try {
      const type=String(req.body.type||"").trim().toLowerCase();
      const label=String(req.body.label||"").trim();
      const destination=String(req.body.destination||"").trim();
      const network=String(req.body.network||"").trim();
      if(!["mpesa","bank","paypal","crypto"].includes(type)) throw Error("Choose a valid payout method.");
      if(label.length<2||label.length>60||destination.length<3||destination.length>500) throw Error("A valid label and destination are required.");
      if(type==="mpesa"&&!/^(?:\+?254|0)7\d{8}$/.test(destination.replace(/[\s-]/g,""))) throw Error("Enter a valid Kenyan M-Pesa number.");
      if(type==="paypal"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) throw Error("Enter a valid PayPal email address.");
      if(type==="crypto"&&(!network||network.length>80)) throw Error("Enter the crypto network.");
      const r=await pool.query(
        "UPDATE member_payout_methods SET method_type=$1,label=$2,destination=$3,network=$4,updated_at=now() WHERE id=$5 AND member_id=$6 RETURNING id,method_type AS type,label,destination,network,created_at",
        [type,label,destination,network||null,req.params.id,req.user.id]
      );
      if(!r.rowCount) throw Error("Payout method not found.");
      return json(res,{message:"Payout method updated.",method:{...r.rows[0],available:type==="mpesa"}});
    } catch(e) { return json(res,{error:e.message},400); }
  });

  app.delete("/api/my/payout-methods/:id", auth, async (req,res) => {
    const r=await pool.query("DELETE FROM member_payout_methods WHERE id=$1 AND member_id=$2",[req.params.id,req.user.id]);
    if(!r.rowCount) return json(res,{error:"Payout method not found."},404);
    return json(res,{message:"Payout method removed."});
  });

  app.get("/api/my/withdrawal-eligibility", auth, async (req, res) => {
    const r = await pool.query("SELECT minimum_withdrawal_balance FROM workhub_finance_settings WHERE singleton=true");
    const threshold = r.rows[0]?.minimum_withdrawal_balance;
    const balance = Number(req.user.earnings_balance || 0);
    return json(res, {
      approvedEarningsBalance: balance,
      minimumBalance: threshold == null ? null : Number(threshold),
      eligible: threshold == null ? false : balance >= Number(threshold),
      configured: threshold != null
    });
  });

  app.get("/api/admin/finance", auth, admin, async (req, res) => {
    const [s, f, p] = await Promise.all([
      pool.query("SELECT minimum_withdrawal_balance,provider_kes_per_usd,provider_member_share_percent,provider_owner_share_percent,updated_at FROM workhub_finance_settings WHERE singleton=true"),
      pool.query("SELECT id,source_name,external_reference,gross_amount,available_amount,reserved_amount,created_at FROM business_funds ORDER BY created_at DESC LIMIT 100"),
      pool.query("SELECT id,provider_name,provider_reference,crypto_amount,currency,status,kes_amount,kes_per_crypto_unit,conversion_reference,received_at,converted_at,evidence_note,allocated_kes,business_fund_id FROM provider_settlements ORDER BY received_at DESC LIMIT 100")
    ]);
    return json(res, {
      withdrawalsEnabled: isWithdrawalConfigurationReady(process.env),
      minimumWithdrawalBalance: s.rows[0]?.minimum_withdrawal_balance == null ? null : Number(s.rows[0].minimum_withdrawal_balance),
      providerKesPerUsd: Number(s.rows[0]?.provider_kes_per_usd ?? 130),
      providerMemberSharePercent: Number(s.rows[0]?.provider_member_share_percent ?? 43),
      providerOwnerSharePercent: Number(s.rows[0]?.provider_owner_share_percent ?? 57),
      ownerPayoutFunds: f.rows,
      providerSettlements: p.rows.map(x=>({...x,unallocatedKes:Math.max(0,Number(x.kes_amount||0)-Number(x.allocated_kes||0))})),
      totals: {
        availableKes: f.rows.reduce((n, x) => n + Number(x.available_amount || 0), 0),
        reservedKes: f.rows.reduce((n, x) => n + Number(x.reserved_amount || 0), 0),
        cryptoAwaitingConversion: p.rows.filter(x => x.status === "received").length
      }
    });
  });

  // Read-only PalPluss diagnostics. This never initiates a payment or changes provider settings.
  app.get("/api/admin/finance/palpluss-readiness", auth, admin, async (req, res) => {
    const key=String(process.env.PALPLUSS_API_KEY||"").trim();
    const webhookSecret=String(process.env.PALPLUSS_WEBHOOK_SECRET||"").trim();
    let publicUrlOk=false;
    try { const u=new URL(String(process.env.WORKHUB_PUBLIC_URL||"")); publicUrlOk=u.protocol==="https:"&&u.hostname=== "workhub.co.ke"; } catch {}
    const webhookConfigured=webhookSecret.startsWith("whsec_")&&Buffer.from(webhookSecret.slice(6),"base64").length>=24&&publicUrlOk;
    const businessKycApproved=process.env.PALPLUSS_BUSINESS_KYC_APPROVED==="true";
    const collectionChannelApproved=process.env.PALPLUSS_COLLECTION_CHANNEL_APPROVED==="true";
    const signingDomainConfirmed=process.env.PALPLUSS_SIGNING_DOMAIN_CONFIRMED==="true";
    const advertiserCollectionsApproved=process.env.PALPLUSS_ADVERTISER_COLLECTIONS_APPROVED==="true";
    const advertiserCollectionsEnabled=process.env.WORKHUB_ADVERTISER_COLLECTIONS_ENABLED==="true"&&businessKycApproved&&collectionChannelApproved&&signingDomainConfirmed&&advertiserCollectionsApproved;
    if(!key) return json(res,{configured:false,keyMode:"missing",liveMode:false,webhookConfigured,businessKycApproved,collectionChannelApproved,signingDomainConfirmed,advertiserCollectionsApproved,advertiserCollectionsEnabled,serviceWalletBalanceKes:null,collectionReadiness:"not_configured",message:"PalPluss API key is not configured."});
    if(!key.startsWith("pp_live_")&&!key.startsWith("pp_test_")) return json(res,{configured:true,keyMode:"unrecognized",liveMode:false,webhookConfigured,businessKycApproved,collectionChannelApproved,signingDomainConfirmed,advertiserCollectionsApproved,advertiserCollectionsEnabled,serviceWalletBalanceKes:null,collectionReadiness:"blocked",message:"The configured PalPluss key prefix is not recognized."});
    const base=(process.env.PALPLUSS_API_BASE_URL||"https://api.palpluss.com/v1").replace(/\/$/,"");
    const headers={Authorization:"Basic "+Buffer.from(key+":").toString("base64"),Accept:"application/json"};
    try {
      const keyResponse=await fetch(base+"/api-key",{headers,cache:"no-store",signal:AbortSignal.timeout(12000)});
      const keyBody=await keyResponse.json().catch(()=>({}));
      if(!keyResponse.ok||keyBody.success!==true) return json(res,{configured:true,keyMode:key.startsWith("pp_live_")?"live":"test",liveMode:false,webhookConfigured,serviceWalletBalanceKes:null,collectionReadiness:"blocked",message:"PalPluss did not validate the configured API key."});
      const liveMode=keyBody.data?.livemode===true&&keyBody.data?.mode==="live";
      let serviceWalletBalanceKes=null,serviceWalletChecked=false;
      let walletMessage=null;
      if(liveMode){
        const walletResponse=await fetch(base+"/wallets/service/balance",{headers,cache:"no-store",signal:AbortSignal.timeout(12000)});
        const walletBody=await walletResponse.json().catch(()=>({}));
        serviceWalletChecked=walletResponse.ok&&walletBody.success===true;
        if(serviceWalletChecked&&Number.isFinite(Number(walletBody.data?.availableBalance)))serviceWalletBalanceKes=Number(walletBody.data.availableBalance);
        else walletMessage="Service-wallet balance could not be verified.";
      }
      const ready=liveMode&&webhookConfigured&&serviceWalletChecked&&serviceWalletBalanceKes!==null&&serviceWalletBalanceKes>0;
      return json(res,{
        configured:true,keyMode:liveMode?"live":"test",liveMode,
        webhookConfigured,businessKycApproved,collectionChannelApproved,signingDomainConfirmed,advertiserCollectionsApproved,advertiserCollectionsEnabled,serviceWalletChecked,serviceWalletBalanceKes,
        collectionReadiness:ready?"preflight_passed":"needs_attention",
        message:!liveMode?"The key is not in live mode.":!webhookConfigured?"Configure the signed PalPluss webhook secret and WORKHUB public URL.":!serviceWalletChecked?(walletMessage||"Service-wallet check failed."):serviceWalletBalanceKes===null?"PalPluss did not return a usable service-wallet balance.":serviceWalletBalanceKes<=0?"The service wallet has no available balance; confirm transaction fees can be covered.":"Live key, signed webhook configuration and service-wallet balance were verified. This check does not confirm KYC, payment-channel approval or campaign checkout."
      });
    } catch(e) {
      console.error("WORKHUB_PALPLUSS_READINESS_FAILED",{name:e?.name||"Error"});
      return json(res,{configured:true,keyMode:key.startsWith("pp_live_")?"live":"test",liveMode:false,webhookConfigured,businessKycApproved,collectionChannelApproved,signingDomainConfirmed,advertiserCollectionsApproved,advertiserCollectionsEnabled,serviceWalletBalanceKes:null,collectionReadiness:"check_failed",message:"PalPluss could not be reached. No payment was initiated."},503);
    }
  });

  app.put("/api/admin/finance/provider-reward-settings", auth, admin, async (req, res) => {
    const rate = Number(req.body.kesPerUsd);
    const memberShare = Number(req.body.memberSharePercent);
    const ownerShare = Number(req.body.ownerSharePercent);
    if (!Number.isFinite(rate) || rate < 1 || rate > 10000 ||
        !Number.isFinite(memberShare) || !Number.isFinite(ownerShare) ||
        memberShare < 0 || ownerShare < 0 || memberShare > 100 || ownerShare > 100 ||
        Math.abs(memberShare + ownerShare - 100) > 0.0001) {
      return json(res, {error: "Enter a valid KSh-per-USD rate and reward shares that total exactly 100%."}, 400);
    }
    await pool.query(
      "UPDATE workhub_finance_settings SET provider_kes_per_usd=$1,provider_member_share_percent=$2,provider_owner_share_percent=$3,updated_by=$4,updated_at=now() WHERE singleton=true",
      [rate, memberShare, ownerShare, req.user.id]
    );
    await pool.query(
      "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_reward_settings_updated','finance_settings',$2,$3::jsonb)",
      [req.user.id, crypto.randomUUID(), JSON.stringify({kesPerUsd:rate,memberSharePercent:memberShare,ownerSharePercent:ownerShare})]
    );
    return json(res, {message:"Provider reward settings saved.",kesPerUsd:rate,memberSharePercent:memberShare,ownerSharePercent:ownerShare});
  });

  app.put("/api/admin/finance/withdrawal-threshold", auth, admin, async (req, res) => {
    const value = req.body.minimumBalance;
    if (value !== null && (!Number.isSafeInteger(Number(value)) || Number(value) < 1 || Number(value) > 10000000)) {
      return json(res, {error: "Minimum account balance must be a whole KSh amount between 1 and 10,000,000, or null to leave it unset."}, 400);
    }
    await pool.query(
      "UPDATE workhub_finance_settings SET minimum_withdrawal_balance=$1,updated_by=$2,updated_at=now() WHERE singleton=true",
      [value === null ? null : Number(value), req.user.id]
    );
    await pool.query(
      "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'withdrawal_balance_threshold_updated','finance_settings',$2,$3::jsonb)",
      [req.user.id, crypto.randomUUID(), JSON.stringify({minimumBalance: value === null ? null : Number(value)})]
    );
    return json(res, {message: "Minimum withdrawal account-balance threshold saved.", minimumBalance: value === null ? null : Number(value)});
  });

  app.post("/api/admin/business-funds", auth, admin, async (req, res) => {
    try {
      const sourceName=String(req.body.sourceName||"Owner direct funding").trim();
      const reference=String(req.body.externalReference||"").trim();
      const amount=Number(req.body.amountKes);
      const note=String(req.body.evidenceNote||"").trim();
      if(sourceName.length<3||sourceName.length>100||reference.length<4||reference.length>180||
         !Number.isSafeInteger(amount)||amount<1||note.length<10||req.body.confirmedReceived!==true) {
        throw Error("Enter a valid source, unique payment reference, whole-KSh amount and evidence, and confirm the money has actually been received.");
      }
      const fundId=crypto.randomUUID();
      await tx(async c=>{
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))",["workhub-business-fund:"+reference]);
        const duplicate=await c.query("SELECT id FROM business_funds WHERE external_reference=$1 LIMIT 1",[reference]);
        if(duplicate.rowCount)throw Error("That funding reference has already been recorded.");
        const inserted=await c.query(
          "INSERT INTO business_funds(id,source_name,external_reference,gross_amount,available_amount,reserved_amount,evidence_note,recorded_by) VALUES($1,$2,$3,$4,$4,0,$5,$6) RETURNING id",
          [fundId,sourceName,reference,amount,note,req.user.id]
        );
        await c.query(
          "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'owner_business_funding_recorded','business_fund',$2,$3::jsonb)",
          [req.user.id,inserted.rows[0].id,JSON.stringify({sourceName,externalReference:reference,amountKes:amount,evidenceNote:note})]
        );
      });
      return json(res,{message:"Received business funding recorded. It is now available for funded WORKHUB rewards and tasks.",fundId,availableAmount:amount},201);
    } catch(e) {
      return json(res,{error:e.message||"Business funding could not be recorded."},400);
    }
  });

  app.post("/api/admin/provider-settlements", auth, admin, async (req, res) => {
    try {
      const provider = String(req.body.providerName || "").trim();
      const reference = String(req.body.providerReference || "").trim();
      const currency = String(req.body.currency || "").trim().toUpperCase();
      const amount = Number(req.body.cryptoAmount);
      const note = String(req.body.evidenceNote || "").trim();
      if (provider.length < 2 || provider.length > 100 || reference.length < 6 || reference.length > 180 ||
          !/^[A-Z0-9]{2,12}$/.test(currency) || !Number.isFinite(amount) || amount <= 0 || note.length < 10) {
        throw Error("Enter the provider, unique settlement reference, crypto amount, currency and receipt/evidence note.");
      }
      const r = await pool.query(
        "INSERT INTO provider_settlements(provider_name,provider_reference,crypto_amount,currency,evidence_note,recorded_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [provider, reference, amount, currency, note, req.user.id]
      );
      await pool.query(
        "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_crypto_settlement_recorded','provider_settlement',$2,$3::jsonb)",
        [req.user.id, r.rows[0].id, JSON.stringify({providerName:provider,providerReference:reference,cryptoAmount:amount,currency})]
      );
      return json(res, {message: "Received provider settlement recorded. Convert it to KES to replenish the owner payout fund.", settlementId: r.rows[0].id}, 201);
    } catch (e) {
      return json(res, {error: e.code === "23505" ? "That provider settlement reference has already been recorded." : e.message}, 400);
    }
  });

  app.post("/api/admin/provider-settlements/:id/convert", auth, admin, async (req, res) => {
    try {
      const kes = Number(req.body.kesAmount);
      const rate = Number(req.body.kesPerCryptoUnit);
      const ref = String(req.body.conversionReference || "").trim();
      const note = String(req.body.evidenceNote || "").trim();
      if (!Number.isSafeInteger(kes) || kes < 1 || !Number.isFinite(rate) || rate <= 0 || ref.length < 4 || note.length < 10) {
        throw Error("Enter the actual KES received, conversion rate, exchange reference and evidence note.");
      }
      const fundId = crypto.randomUUID();
      await tx(async c => {
        const s = (await c.query("SELECT * FROM provider_settlements WHERE id=$1 FOR UPDATE", [req.params.id])).rows[0];
        if (!s) throw Error("Provider settlement not found.");
        if (s.status !== "received") throw Error("This provider settlement has already been converted.");
        const f = await c.query(
          "INSERT INTO business_funds(source_name,external_reference,gross_amount,available_amount,reserved_amount,evidence_note,recorded_by) VALUES($1,$2,$3,$3,0,$4,$5) RETURNING id",
          ["Provider settlement converted to KES: " + s.provider_name, "WHFX-" + fundId, kes,
           "Provider reference: " + s.provider_reference + ". Crypto received: " + s.crypto_amount + " " + s.currency + ". Conversion reference: " + ref + ". " + note, req.user.id]
        );
        await c.query(
          "UPDATE provider_settlements SET status='converted',kes_amount=$1,kes_per_crypto_unit=$2,conversion_reference=$3,converted_at=now(),business_fund_id=$4 WHERE id=$5",
          [kes, rate, ref, f.rows[0].id, s.id]
        );
        await c.query(
          "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_settlement_converted','provider_settlement',$2,$3::jsonb)",
          [req.user.id, s.id, JSON.stringify({kesAmount:kes,kesPerCryptoUnit:rate,conversionReference:ref,ownerFundId:f.rows[0].id})]
        );
      });
      return json(res, {message: "KES conversion recorded and added to the owner payout fund."});
    } catch (e) {
      return json(res, {error: e.message}, 400);
    }
  });
}

module.exports = {ensureFinanceSchema, registerFinance, isWithdrawalConfigurationReady};
