const crypto = require("crypto");

async function ensureCampaignLaunchSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_launch_controls (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL UNIQUE REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      campaign_budget_kes bigint NOT NULL CHECK(campaign_budget_kes > 0),
      reserved_budget_kes bigint NOT NULL CHECK(reserved_budget_kes > 0),
      status text NOT NULL DEFAULT 'awaiting_reservation'
        CHECK(status IN ('awaiting_reservation','reserved','live','paused','closed')),
      reservation_reference text,
      reservation_evidence text,
      reservation_confirmed_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      reservation_confirmed_at timestamptz,
      launch_approved_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      launched_at timestamptz,
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK(reserved_budget_kes >= campaign_budget_kes),
      CHECK(status NOT IN ('reserved','live','paused','closed') OR
        (length(coalesce(reservation_reference,'')) >= 6 AND length(coalesce(reservation_evidence,'')) >= 20 AND reservation_confirmed_by IS NOT NULL AND reservation_confirmed_at IS NOT NULL)),
      CHECK(status <> 'live' OR (launch_approved_by IS NOT NULL AND launched_at IS NOT NULL))
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_launch_controls_status_idx ON campaign_launch_controls(status,updated_at DESC)");
}

function registerCampaignLaunchRoutes(app, {pool,auth,admin,json}) {
  app.get("/api/admin/advertiser/launch-controls",auth,admin,async(req,res)=>{
    try {
      const r=await pool.query(`
        SELECT l.*,c.campaign_reference,c.campaign_name,c.status AS campaign_status,
          c.budget_kes,c.start_date,c.end_date,p.status AS payment_status,
          p.external_reference,pa.business_name
        FROM campaign_launch_controls l
        JOIN advertiser_campaigns c ON c.id=l.campaign_id
        JOIN advertiser_campaign_payments p ON p.id=c.payment_id
        JOIN advertiser_campaign_requests pa ON pa.id=c.request_id
        ORDER BY l.created_at DESC LIMIT 200
      `);
      return json(res,{launchControls:r.rows,financialBalancesChanged:false});
    } catch(e) {
      console.error("WORKHUB_LAUNCH_CONTROL_QUEUE_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Campaign launch-control queue is temporarily unavailable."},503);
    }
  });

  app.post("/api/admin/advertiser/campaigns/:id/launch-control",auth,admin,async(req,res)=>{
    try {
      const campaign=(await pool.query(`
        SELECT c.id,c.campaign_reference,c.budget_kes,c.status,p.status AS payment_status,
          p.business_fund_id,p.reward_budget_kes
        FROM advertiser_campaigns c
        JOIN advertiser_campaign_payments p ON p.id=c.payment_id
        WHERE c.id=$1
      `,[req.params.id])).rows[0];
      if(!campaign) return json(res,{error:"Campaign not found."},404);
      if(campaign.status!=="approved"||campaign.payment_status!=="funded"||!campaign.business_fund_id)
        return json(res,{error:"Only an approved campaign backed by a provider-confirmed funded payment can enter launch review."},409);
      const budget=Number(campaign.budget_kes);
      if(!Number.isSafeInteger(budget)||budget<1||budget>Number(campaign.reward_budget_kes))
        return json(res,{error:"Campaign budget exceeds the funded reward budget."},409);
      const existing=await pool.query("SELECT id,status FROM campaign_launch_controls WHERE campaign_id=$1",[campaign.id]);
      if(existing.rowCount) return json(res,{error:"A launch-control record already exists for this campaign.",launchControl:existing.rows[0]},409);
      const r=await pool.query(`
        INSERT INTO campaign_launch_controls(campaign_id,campaign_budget_kes,reserved_budget_kes,created_by)
        VALUES($1,$2,$2,$3) RETURNING *
      `,[campaign.id,budget,req.user.id]);
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,'launch_reservation_requested','advertiser_campaign',$2,$3::jsonb)",[req.user.id,campaign.id,JSON.stringify({budgetKes:budget,financialBalancesChanged:false})]);
      return json(res,{launchControl:r.rows[0],message:"Reservation intent recorded. This does not move or reserve money in WORKHUB's financial ledger. A finance administrator must first ring-fence the funds under the approved finance process and record verifiable evidence.",financialBalancesChanged:false},201);
    } catch(e) {
      if(e.code==="23505") return json(res,{error:"A launch-control record already exists for this campaign."},409);
      console.error("WORKHUB_LAUNCH_CONTROL_CREATE_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Launch control could not be created."},503);
    }
  });

  app.patch("/api/admin/advertiser/launch-controls/:id",auth,admin,async(req,res)=>{
    const action=String(req.body?.action||"").trim();
    const reference=String(req.body?.reservationReference||"").trim();
    const evidence=String(req.body?.reservationEvidence||"").trim();
    if(!["confirm_reservation","launch","pause","close"].includes(action))
      return json(res,{error:"Choose confirm_reservation, launch, pause or close."},400);
    if(action==="confirm_reservation"&&(reference.length<6||reference.length>160||evidence.length<20||evidence.length>2000))
      return json(res,{error:"A reservation reference and at least 20 characters of verifiable evidence are required."},400);
    const client=await pool.connect();
    try {
      await client.query("BEGIN");
      const current=(await client.query("SELECT l.*,c.status AS campaign_status,c.budget_kes AS campaign_budget_kes,c.traffic_policy,p.status AS payment_status FROM campaign_launch_controls l JOIN advertiser_campaigns c ON c.id=l.campaign_id JOIN advertiser_campaign_payments p ON p.id=c.payment_id WHERE l.id=$1 FOR UPDATE OF l,c",[req.params.id])).rows[0];
      if(!current){await client.query("ROLLBACK");return json(res,{error:"Launch-control record not found."},404);}
      let next;
      if(action==="confirm_reservation"){
        if(current.status!=="awaiting_reservation"){await client.query("ROLLBACK");return json(res,{error:"Only a pending reservation can be confirmed."},409);}
        next=(await client.query("UPDATE campaign_launch_controls SET status='reserved',reservation_reference=$1,reservation_evidence=$2,reservation_confirmed_by=$3,reservation_confirmed_at=now(),updated_at=now() WHERE id=$4 RETURNING *",[reference,evidence,req.user.id,current.id])).rows[0];
      } else if(action==="launch"){
        if(current.traffic_policy!=="non_incentivized"){
          const permission=(await client.query("SELECT 1 FROM advertiser_campaign_traffic_permissions WHERE campaign_id=$1 AND status=$2 AND length(coalesce(provider_name,$3))>=2 AND evidence_type IS NOT NULL AND length(coalesce(evidence_reference,$3))>=6 AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL",[current.campaign_id,"approved",""])).rowCount;
          if(!permission){await client.query("ROLLBACK");return json(res,{error:"Incentivized or mixed traffic cannot launch without current provider-specific permission approval."},409);}
        }
        if(current.status!=="reserved"||current.campaign_status!=="approved"||current.payment_status!=="funded"){await client.query("ROLLBACK");return json(res,{error:"Campaign must remain approved and funded, with reservation confirmed, before launch."},409);}
        const reserveEvidence=await client.query(`
          SELECT COALESCE(SUM(CASE
            WHEN journal_type='campaign_reserve' THEN amount_kes
            WHEN journal_type='campaign_release' THEN -amount_kes
            ELSE 0 END),0)::text AS net_reserved_kes
          FROM campaign_finance_journals
          WHERE campaign_id=$1 AND status='posted'
        `,[current.campaign_id]);
        let netReserved;
        try { netReserved=BigInt(reserveEvidence.rows[0]?.net_reserved_kes ?? "0"); } catch { netReserved=0n; }
        if(netReserved<BigInt(current.campaign_budget_kes)){
          await client.query("ROLLBACK");
          return json(res,{error:"Campaign cannot go live until posted campaign-ledger reserve journals cover the full campaign budget. Manual reservation evidence alone is not a financial reserve."},409);
        }
        if(current.reservation_confirmed_by===req.user.id){await client.query("ROLLBACK");return json(res,{error:"A different administrator must approve launch from the person who confirmed the reservation."},409);}
        const placements=await client.query("SELECT 1 FROM publisher_campaign_placements WHERE campaign_id=$1 AND status='approved' LIMIT 1",[current.campaign_id]);
        if(!placements.rowCount){await client.query("ROLLBACK");return json(res,{error:"Approve at least one eligible publisher placement before launch."},409);}
        next=(await client.query("UPDATE campaign_launch_controls SET status='live',launch_approved_by=$1,launched_at=now(),updated_at=now() WHERE id=$2 RETURNING *",[req.user.id,current.id])).rows[0];
      } else {
        if(action==="pause"&&!["live","reserved"].includes(current.status)){await client.query("ROLLBACK");return json(res,{error:"Only a live or reserved campaign can be paused."},409);}
        if(action==="close"&&current.status!=="paused"){await client.query("ROLLBACK");return json(res,{error:"Pause the campaign first. Closing only stops campaign delivery; it does not release reserved funds. Reserve release remains a separate finance-controlled process after outstanding conversions and publisher obligations are reconciled."},409);}
        if(action==="close"){
          const outstanding=(await client.query("SELECT COUNT(*)::int AS pending_count FROM campaign_conversions WHERE campaign_id=$1 AND status='pending'",[current.campaign_id])).rows[0];
          if(Number(outstanding?.pending_count||0)>0){await client.query("ROLLBACK");return json(res,{error:"This campaign has pending conversions. Resolve them before closing; reserved funds remain ring-fenced."},409);}
        }
        const status=action==="pause"?"paused":"closed";
        next=(await client.query("UPDATE campaign_launch_controls SET status=$1,updated_at=now() WHERE id=$2 RETURNING *",[status,current.id])).rows[0];
      }
      await client.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,$2,'campaign_launch_control',$3,$4::jsonb)",[req.user.id,"launch_control_"+action,current.id,JSON.stringify({status:next.status,financialBalancesChanged:false})]);
      await client.query("COMMIT");
      return json(res,{launchControl:next,financialBalancesChanged:false,message:action==="confirm_reservation"?"Reservation evidence recorded; this is an administrative attestation and does not alter financial balances.":action==="launch"?"Campaign launch approved. Traffic is enabled only while this control remains live.":"Launch-control status updated."});
    } catch(e) {
      await client.query("ROLLBACK").catch(()=>{});
      console.error("WORKHUB_LAUNCH_CONTROL_UPDATE_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Launch-control update could not be saved."},503);
    } finally {client.release();}
  });
}

module.exports={ensureCampaignLaunchSchema,registerCampaignLaunchRoutes};
