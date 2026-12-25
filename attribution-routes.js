const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

async function ensureAttributionSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS publisher_campaign_placements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      placement_reference text NOT NULL UNIQUE,
      publisher_application_id uuid NOT NULL REFERENCES publisher_applications(id) ON DELETE RESTRICT,
      campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      placement_name text NOT NULL,
      landing_url text NOT NULL,
      tracking_token_hash text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','paused','rejected')),
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      approved_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      approved_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(publisher_application_id,campaign_id,placement_name)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS publisher_campaign_placements_campaign_idx ON publisher_campaign_placements(campaign_id,status)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_clicks (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      click_reference text NOT NULL UNIQUE,
      placement_id uuid NOT NULL REFERENCES publisher_campaign_placements(id) ON DELETE RESTRICT,
      campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      country_code char(2),
      source_ip_hash text,
      user_agent_hash text,
      clicked_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'eligible' CHECK(status IN ('eligible','converted','expired','blocked'))
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_clicks_campaign_clicked_idx ON campaign_clicks(campaign_id,clicked_at DESC)");
  await pool.query("ALTER TABLE campaign_clicks ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members(id) ON DELETE RESTRICT");
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_clicks_member_clicked_idx ON campaign_clicks(member_id,clicked_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS campaign_member_click_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token_hash text NOT NULL UNIQUE, member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT, placement_id uuid NOT NULL REFERENCES publisher_campaign_placements(id) ON DELETE RESTRICT, campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT, expires_at timestamptz NOT NULL, consumed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_member_click_tokens_expiry_idx ON campaign_member_click_tokens(expires_at) WHERE consumed_at IS NULL");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_conversions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      placement_id uuid NOT NULL REFERENCES publisher_campaign_placements(id) ON DELETE RESTRICT,
      click_id uuid NOT NULL REFERENCES campaign_clicks(id) ON DELETE RESTRICT,
      advertiser_event_id text NOT NULL,
      conversion_event text NOT NULL,
      reward_amount_kes bigint NOT NULL CHECK(reward_amount_kes > 0),
      status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','rejected','reversed')),
      validation_note text,
      received_at timestamptz NOT NULL DEFAULT now(),
      reviewed_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      reviewed_at timestamptz,
      UNIQUE(campaign_id,advertiser_event_id)
    )
  `);
  await pool.query("ALTER TABLE campaign_conversions ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members(id) ON DELETE RESTRICT");
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_conversions_member_received_idx ON campaign_conversions(member_id,received_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_conversions_campaign_status_idx ON campaign_conversions(campaign_id,status,received_at DESC)");
  await pool.query(`CREATE TABLE IF NOT EXISTS advertiser_webhook_delivery_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    advertiser_request_id uuid NOT NULL REFERENCES advertiser_campaign_requests(id) ON DELETE CASCADE,
    campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE CASCADE,
    event_reference text NOT NULL,
    delivery_result text NOT NULL CHECK(delivery_result IN ('accepted','rejected','duplicate')),
    error_code text CHECK(error_code IS NULL OR error_code IN ('CLICK_UNAVAILABLE','CAMPAIGN_INELIGIBLE','EVENT_MISMATCH','COUNTRY_NOT_ALLOWED','CAMPAIGN_CAP_REACHED','DUPLICATE_EVENT')),
    retryable boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_webhook_delivery_logs_owner_created_idx ON advertiser_webhook_delivery_logs(advertiser_request_id,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_webhook_delivery_logs_retention_idx ON advertiser_webhook_delivery_logs(created_at)");
  await pool.query(`CREATE TABLE IF NOT EXISTS advertiser_api_credentials (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), credential_id text NOT NULL UNIQUE,
    advertiser_request_id uuid NOT NULL REFERENCES advertiser_campaign_requests(id) ON DELETE CASCADE,
    campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE CASCADE,
    scope text NOT NULL CHECK(scope='conversion:write'),
    secret_ciphertext text NOT NULL, secret_iv text NOT NULL, secret_tag text NOT NULL, secret_hash text NOT NULL,
    status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked','expired')),
    expires_at timestamptz NOT NULL, last_used_at timestamptz, revoked_at timestamptz,
    created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT, created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_api_credentials_owner_created_idx ON advertiser_api_credentials(advertiser_request_id,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_api_credentials_campaign_status_idx ON advertiser_api_credentials(campaign_id,status,expires_at)");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS advertiser_api_credentials_one_active_per_campaign_idx ON advertiser_api_credentials(campaign_id) WHERE status='active'");

  await pool.query("DELETE FROM advertiser_webhook_delivery_logs WHERE created_at < now() - interval '90 days'");


  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_traffic_permissions (
      campaign_id uuid PRIMARY KEY REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
      status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
      evidence_type text NOT NULL CHECK(evidence_type IN ('provider_contract','provider_policy','written_approval','other')),
      evidence_reference text NOT NULL,
      review_note text,
      submitted_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      reviewed_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      reviewed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK(status <> 'approved' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND length(trim(evidence_reference)) >= 6))
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_traffic_permissions_status_idx ON campaign_traffic_permissions(status,updated_at DESC)");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS campaign_tracking_audit (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_member_id uuid REFERENCES members(id) ON DELETE RESTRICT,
      action text NOT NULL,
      target_type text NOT NULL,
      target_id uuid,
      details jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
}


function credentialEncryptionKey(){const raw=process.env.WORKHUB_CREDENTIAL_ENCRYPTION_KEY||"";if(!/^[A-Za-z0-9+/]{43}=$/.test(raw))return null;const key=Buffer.from(raw,"base64");return key.length===32&&key.toString("base64")===raw?key:null;}
function encryptCredentialSecret(secret,key){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key,iv);const ciphertext=Buffer.concat([cipher.update(secret,"utf8"),cipher.final()]);return{ciphertext:ciphertext.toString("base64"),iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64")};}
function decryptCredentialSecret(row,key){const decipher=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(row.secret_iv,"base64"));decipher.setAuthTag(Buffer.from(row.secret_tag,"base64"));return Buffer.concat([decipher.update(Buffer.from(row.secret_ciphertext,"base64")),decipher.final()]).toString("utf8");}
function sameOriginHttps(req){const origin=String(req.get("origin")||""),host=String(req.get("host")||"");try{const parsed=new URL(origin);return parsed.protocol==="https:"&&parsed.host===host;}catch{return false;}}

function registerAttributionRoutes(app, { pool, auth, admin, json }) {
  const clickLimit = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
  const postbackLimit = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
  const credentialLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

  app.post("/api/admin/advertiser/placements", auth, admin, async (req, res) => {
    try {
      const b = req.body || {};
      const applicationId = String(b.publisherApplicationId || "").trim();
      const campaignId = String(b.campaignId || "").trim();
      const name = String(b.placementName || "").trim().replace(/\\s+/g, " ");
      const landing = String(b.landingUrl || "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(applicationId) || !/^[0-9a-f-]{36}$/i.test(campaignId) || name.length < 3 || name.length > 120) return json(res, { error: "Select an approved publisher application and campaign, and enter a placement name." }, 400);
      let url;
      try { url = new URL(landing); } catch { return json(res, { error: "Landing URL must be a valid HTTPS URL." }, 400); }
      if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return json(res, { error: "Landing URL must be a public HTTPS URL without embedded credentials." }, 400);
      const eligibility = await pool.query(
        "SELECT pa.id AS publisher_id,c.id AS campaign_id FROM publisher_applications pa CROSS JOIN advertiser_campaigns c WHERE pa.id=$1 AND pa.status='approved' AND c.id=$2 AND c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)",
        [applicationId, campaignId]
      );
      if (!eligibility.rowCount) return json(res, { error: "Both the publisher application and campaign must be approved, and the campaign must allow publisher placements and be within its dates." }, 409);
      const token = crypto.randomBytes(32).toString("base64url");
      const hash = crypto.createHash("sha256").update(token).digest("hex");
      const reference = "WH-PLC-" + crypto.randomBytes(5).toString("hex").toUpperCase();
      const created = await pool.query(
        "INSERT INTO publisher_campaign_placements(placement_reference,publisher_application_id,campaign_id,placement_name,landing_url,tracking_token_hash,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,placement_reference,status",
        [reference, applicationId, campaignId, name, url.toString(), hash, req.user.id]
      );
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,'placement_created','publisher_campaign_placement',$2,$3::jsonb)", [req.user.id, created.rows[0].id, JSON.stringify({ campaignId, publisherApplicationId: applicationId, placementReference: reference })]);
      const publicBaseRaw = String(process.env.WORKHUB_PUBLIC_URL || "https://workhub.co.ke");
      const publicBase = publicBaseRaw.endsWith("/") ? publicBaseRaw.slice(0, -1) : publicBaseRaw;
      const embedCode = '<script async src="' + publicBase + '/placement-widget.js" data-placement-token="' + token + '"></script>';
      return json(res, { placement: created.rows[0], trackingToken: token, embedCode, message: "Placement created in pending review. The embed code is shown once and works only on the verified publisher domain after placement approval." }, 201);
    } catch (e) {
      if (e.code === "23505") return json(res, { error: "A placement with this name already exists for this publisher and campaign." }, 409);
      console.error("WORKHUB_PLACEMENT_CREATE_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Placement could not be created." }, 503);
    }
  });

  // Publisher self-service: list owned placements without exposing token material.
  app.get("/api/my/publisher-placements", auth, async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT p.id,p.placement_reference,p.placement_name,p.landing_url,p.status,p.created_at,
          c.campaign_name,c.status AS campaign_status,lc.status AS launch_status,
          EXISTS(SELECT 1 FROM publisher_properties pp WHERE pp.application_id=pa.id
            AND pp.member_id=pa.member_id AND pp.verification_status='verified'
            AND pp.review_status='approved'
            AND (lower(regexp_replace(pp.hostname,'^www\\.','','i'))=lower(regexp_replace(split_part(regexp_replace(p.landing_url,'^https?://','','i'), '/', 1),'^www\\.','','i'))
              OR lower(regexp_replace(split_part(regexp_replace(p.landing_url,'^https?://','','i'), '/', 1),'^www\\.','','i')) LIKE '%.'||lower(regexp_replace(pp.hostname,'^www\\.','','i')))) AS domain_verified
        FROM publisher_campaign_placements p
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id AND pa.member_id=$1
        JOIN publisher_workspace_access x ON x.application_id=pa.id AND x.member_id=pa.member_id AND x.status='active'
        JOIN advertiser_campaigns c ON c.id=p.campaign_id
        LEFT JOIN campaign_launch_controls lc ON lc.campaign_id=c.id
        WHERE pa.status='approved'
        ORDER BY p.created_at DESC LIMIT 100
      `, [req.user.id]);
      return json(res, { placements: result.rows });
    } catch (e) {
      console.error("WORKHUB_MY_PUBLISHER_PLACEMENTS_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Your publisher placements are temporarily unavailable." }, 503);
    }
  });

  // Tokens are stored only as hashes. A publisher can request a fresh one-time
  // embed code for an owned, approved placement; this invalidates the previous code.
  const publisherEmbedLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
  app.post("/api/my/publisher-placements/:id/embed-code", auth, publisherEmbedLimit, async (req, res) => {
    const id = String(req.params.id || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(res, { error: "Placement was not found." }, 404);
    try {
      const eligible = await pool.query(`
        SELECT p.id,p.placement_reference,p.placement_name,p.publisher_application_id,p.campaign_id,
          p.landing_url,p.tracking_token_hash
        FROM publisher_campaign_placements p
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id AND pa.member_id=$2 AND pa.status='approved'
        JOIN publisher_workspace_access x ON x.application_id=pa.id AND x.member_id=pa.member_id AND x.status='active'
        JOIN advertiser_campaigns c ON c.id=p.campaign_id AND c.status='approved'
          AND c.placement_scope IN ('publishers','both')
          AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE)
          AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
        JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded'
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live'
          AND lc.reserved_budget_kes>=c.budget_kes
        WHERE p.id=$1 AND p.status='approved'
          AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes
            WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0)
            FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes
          AND EXISTS(SELECT 1 FROM publisher_properties pp WHERE pp.application_id=pa.id
            AND pp.member_id=pa.member_id AND pp.verification_status='verified' AND pp.review_status='approved'
            AND (lower(regexp_replace(pp.hostname,'^www\\.','','i'))=lower(regexp_replace(split_part(regexp_replace(p.landing_url,'^https?://','','i'), '/', 1),'^www\\.','','i'))
              OR lower(regexp_replace(split_part(regexp_replace(p.landing_url,'^https?://','','i'), '/', 1),'^www\\.','','i')) LIKE '%.'||lower(regexp_replace(pp.hostname,'^www\\.','','i'))))
        LIMIT 1
      `, [id, req.user.id]);
      if (!eligible.rowCount) return json(res, { error: "This placement is not currently eligible for an embed code. Check its approval, publisher access, verified domain and campaign status." }, 409);
      const placement = eligible.rows[0];
      const token = crypto.randomBytes(32).toString("base64url");
      const hash = crypto.createHash("sha256").update(token).digest("hex");
      const updated = await pool.query(
        "UPDATE publisher_campaign_placements SET tracking_token_hash=$1,updated_at=now() WHERE id=$2 AND tracking_token_hash=$3 AND status='approved' RETURNING id,placement_reference",
        [hash, id, placement.tracking_token_hash]
      );
      if (!updated.rowCount) return json(res, { error: "The placement changed while the code was being generated. Refresh and try again." }, 409);
      await pool.query(
        "INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,'publisher_embed_code_rotated','publisher_campaign_placement',$2,$3::jsonb)",
        [req.user.id, id, JSON.stringify({ placementReference: placement.placement_reference, tokenRotated: true })]
      );
      const rawBase = String(process.env.WORKHUB_PUBLIC_URL || "https://workhub.co.ke");
      const base = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
      const embedCode = '<script async src="' + base + '/placement-widget.js" data-placement-token="' + token + '"></script>';
      return json(res, { embedCode, placementReference: placement.placement_reference, message: "New embed code generated. The previous code has been invalidated. Copy and store this code securely; it will not be shown again." });
    } catch (e) {
      console.error("WORKHUB_PUBLISHER_EMBED_ROTATION_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "A new embed code could not be generated." }, 503);
    }
  });

  app.get("/api/admin/advertiser/placements", auth, admin, async (req, res) => {
    try {
      const r = await pool.query("SELECT p.id,p.placement_reference,p.placement_name,p.landing_url,p.status,p.created_at,p.updated_at,pa.publisher_name,pa.application_reference,c.campaign_reference,c.campaign_name FROM publisher_campaign_placements p JOIN publisher_applications pa ON pa.id=p.publisher_application_id JOIN advertiser_campaigns c ON c.id=p.campaign_id ORDER BY p.created_at DESC LIMIT 200");
      return json(res, { placements: r.rows });
    } catch (e) {
      console.error("WORKHUB_PLACEMENT_QUEUE_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Placement queue is temporarily unavailable." }, 503);
    }
  });

  app.patch("/api/admin/advertiser/placements/:id", auth, admin, async (req, res) => {
    const status = String(req.body?.status || "").trim();
    if (!["approved", "paused", "rejected"].includes(status)) return json(res, { error: "Choose approved, paused or rejected." }, 400);
    try {
      const r = await pool.query(
        "UPDATE publisher_campaign_placements p SET status=$1,approved_by=CASE WHEN $1='approved' THEN $2 ELSE approved_by END,approved_at=CASE WHEN $1='approved' THEN COALESCE(approved_at,now()) ELSE approved_at END,updated_at=now() FROM publisher_applications pa,advertiser_campaigns c WHERE p.id=$3 AND pa.id=p.publisher_application_id AND c.id=p.campaign_id AND pa.status='approved' AND c.status='approved' AND c.placement_scope IN ('publishers','both') RETURNING p.id,p.placement_reference,p.status",
        [status, req.user.id, req.params.id]
      );
      if (!r.rowCount) return json(res, { error: "Placement not found or its publisher/campaign is no longer eligible." }, 409);
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,$2,'publisher_campaign_placement',$3,$4::jsonb)", [req.user.id, "placement_" + status, req.params.id, JSON.stringify({ status })]);
      return json(res, { placement: r.rows[0], message: "Placement status saved. Approval only enables tracking; it does not create a payout." });
    } catch (e) {
      console.error("WORKHUB_PLACEMENT_REVIEW_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Placement review could not be saved." }, 503);
    }
  });

  // Read-only operational reporting. Confirmed conversions are not publisher payables.
  app.get("/api/admin/advertiser/publisher-performance", auth, admin, async (req, res) => {
    const from = String(req.query.from || "").trim();
    const to = String(req.query.to || "").trim();
    const campaignId = String(req.query.campaignId || "").trim();
    const publisherId = String(req.query.publisherId || "").trim();
    const validDate = value => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value);
    if (!validDate(from) || !validDate(to) || (from && to && from > to)) return json(res, { error: "Enter a valid date range." }, 400);
    if ((campaignId && !/^[0-9a-f-]{36}$/i.test(campaignId)) || (publisherId && !/^[0-9a-f-]{36}$/i.test(publisherId))) return json(res, { error: "Campaign or publisher filter is invalid." }, 400);
    try {
      const r = await pool.query(`
        SELECT pa.id AS publisher_application_id, pa.application_reference, pa.publisher_name,
          c.id AS campaign_id, c.campaign_reference, c.campaign_name,
          p.id AS placement_id, p.placement_reference, p.placement_name,
          COUNT(DISTINCT cl.id)::bigint AS clicks,
          COUNT(DISTINCT cv.id)::bigint AS conversions_received,
          COUNT(DISTINCT cv.id) FILTER (WHERE cv.status='pending')::bigint AS conversions_pending,
          COUNT(DISTINCT cv.id) FILTER (WHERE cv.status='confirmed')::bigint AS conversions_confirmed,
          COUNT(DISTINCT cv.id) FILTER (WHERE cv.status='rejected')::bigint AS conversions_rejected,
          COUNT(DISTINCT cv.id) FILTER (WHERE cv.status='reversed')::bigint AS conversions_reversed,
          COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='pending'),0)::bigint AS pending_conversion_value_kes,
          COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='confirmed'),0)::bigint AS confirmed_conversion_value_kes
        FROM publisher_campaign_placements p
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id
        JOIN advertiser_campaigns c ON c.id=p.campaign_id
        LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id
          AND ($1::date IS NULL OR cl.clicked_at >= $1::date)
          AND ($2::date IS NULL OR cl.clicked_at < ($2::date + interval '1 day'))
        LEFT JOIN campaign_conversions cv ON cv.placement_id=p.id AND cv.click_id=cl.id
        WHERE ($3::uuid IS NULL OR c.id=$3::uuid)
          AND ($4::uuid IS NULL OR pa.id=$4::uuid)
        GROUP BY pa.id,pa.application_reference,pa.publisher_name,c.id,c.campaign_reference,c.campaign_name,p.id,p.placement_reference,p.placement_name
        ORDER BY clicks DESC, conversions_received DESC, p.created_at DESC
        LIMIT 500
      `, [from || null, to || null, campaignId || null, publisherId || null]);
      return json(res, {
        rows: r.rows,
        reportingOnly: true,
        financialBalancesChanged: false,
        note: "Confirmed conversion value is a tracking metric only. It is not a publisher payable, settlement instruction or member wallet credit."
      });
    } catch (e) {
      console.error("WORKHUB_PUBLISHER_PERFORMANCE_REPORT_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Publisher performance report is temporarily unavailable." }, 503);
    }
  });

  const memberClickLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  const sameOrigin = req => {
    const origin = String(req.get("origin") || "");
    const host = String(req.get("host") || "");
    try { const parsed = new URL(origin); return parsed.protocol === "https:" && parsed.host === host; }
    catch { return false; }
  };


  // Admin-reviewed evidence is the only authority for incentivized member traffic.
  // Advertiser-supplied campaign text is retained for context but never grants permission.
  app.get("/api/admin/advertiser/traffic-permissions", auth, admin, async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT c.id AS campaign_id,c.campaign_reference,c.campaign_name,c.traffic_policy,
          c.traffic_permission_reference AS advertiser_claim,
          tp.status,tp.evidence_type,tp.evidence_reference,tp.review_note,
          tp.submitted_by,tp.reviewed_by,tp.reviewed_at,tp.updated_at
        FROM advertiser_campaigns c
        LEFT JOIN campaign_traffic_permissions tp ON tp.campaign_id=c.id
        WHERE c.traffic_policy IN ('incentivized','both')
        ORDER BY CASE WHEN tp.status IS NULL OR tp.status='pending' THEN 0 ELSE 1 END,
          tp.updated_at DESC NULLS FIRST,c.created_at DESC
        LIMIT 200
      `);
      return json(res, { permissions: result.rows, approvalRequired: true });
    } catch (e) {
      console.error("WORKHUB_TRAFFIC_PERMISSION_QUEUE_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Traffic permission review is temporarily unavailable." }, 503);
    }
  });

  app.patch("/api/admin/advertiser/traffic-permissions/:campaignId", auth, admin, async (req, res) => {
    const status = String(req.body?.status || "").trim();
    const evidenceType = String(req.body?.evidenceType || "").trim();
    const evidenceReference = String(req.body?.evidenceReference || "").trim();
    const note = String(req.body?.reviewNote || "").trim();
    if (!["approved", "rejected", "revoked"].includes(status)) return json(res, { error: "Choose approved, rejected or revoked." }, 400);
    if (status === "approved" && (!["provider_contract", "provider_policy", "written_approval", "other"].includes(evidenceType) || evidenceReference.length < 6 || evidenceReference.length > 500)) {
      return json(res, { error: "Approval requires an evidence type and a verifiable evidence reference of at least six characters." }, 400);
    }
    if (note.length > 2000 || !/^[0-9a-f-]{36}$/i.test(req.params.campaignId)) return json(res, { error: "Campaign ID or review note is invalid." }, 400);
    try {
      const campaign = (await pool.query("SELECT id,traffic_policy FROM advertiser_campaigns WHERE id=$1", [req.params.campaignId])).rows[0];
      if (!campaign || !["incentivized", "both"].includes(campaign.traffic_policy)) return json(res, { error: "Campaign not found or it does not request incentivized traffic." }, 404);
      if (status === "approved") {
        const saved = await pool.query(`
          INSERT INTO campaign_traffic_permissions(campaign_id,status,evidence_type,evidence_reference,review_note,reviewed_by,reviewed_at,updated_at)
          VALUES($1,'approved',$2,$3,$4,$5,now(),now())
          ON CONFLICT(campaign_id) DO UPDATE SET status='approved',evidence_type=EXCLUDED.evidence_type,
            evidence_reference=EXCLUDED.evidence_reference,review_note=EXCLUDED.review_note,
            reviewed_by=EXCLUDED.reviewed_by,reviewed_at=now(),updated_at=now()
          RETURNING campaign_id,status,evidence_type,evidence_reference,review_note,reviewed_by,reviewed_at
        `, [campaign.id,evidenceType,evidenceReference,note || null,req.user.id]);
        await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,'traffic_permission_approved','advertiser_campaign',$2,$3::jsonb)", [req.user.id,campaign.id,JSON.stringify({evidenceType,evidenceReference,reviewNote:note || null})]);
        return json(res, { permission: saved.rows[0], message: "Incentivized traffic permission approved with recorded evidence. This does not launch the campaign or enable payouts." });
      }
      const saved = await pool.query(`
        INSERT INTO campaign_traffic_permissions(campaign_id,status,evidence_type,evidence_reference,review_note,reviewed_by,reviewed_at,updated_at)
        VALUES($1,$2,'other',$3,$4,$5,now(),now())
        ON CONFLICT(campaign_id) DO UPDATE SET status=EXCLUDED.status,review_note=EXCLUDED.review_note,
          reviewed_by=EXCLUDED.reviewed_by,reviewed_at=now(),updated_at=now()
        RETURNING campaign_id,status,evidence_type,evidence_reference,review_note,reviewed_by,reviewed_at
      `, [campaign.id,status,evidenceReference || "Not approved",note || null,req.user.id]);
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,$2,'advertiser_campaign',$3,$4::jsonb)", [req.user.id,"traffic_permission_"+status,campaign.id,JSON.stringify({evidenceReference:evidenceReference || null,reviewNote:note || null})]);
      return json(res, { permission: saved.rows[0], message: status === "revoked" ? "Incentivized traffic permission revoked. Member campaign access is blocked." : "Incentivized traffic permission rejected. Member campaign access remains blocked." });
    } catch (e) {
      console.error("WORKHUB_TRAFFIC_PERMISSION_REVIEW_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Traffic permission review could not be saved." }, 503);
    }
  });

  // Members see only campaigns expressly approved for incentivized member traffic.
  app.get("/api/my/member-campaigns", auth, async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT c.id AS campaign_id,c.campaign_reference,c.campaign_name,c.campaign_model,
          c.conversion_event,c.campaign_terms,c.reward_per_conversion_kes,
          c.start_date,c.end_date,p.id AS placement_id,p.placement_reference,
          p.placement_name
        FROM members m
        JOIN advertiser_campaigns c ON c.placement_scope IN ('members','both')
        JOIN advertiser_campaign_payments cp ON cp.id=c.payment_id AND cp.status='funded'
          AND c.traffic_policy IN ('incentivized','both')
          AND EXISTS (SELECT 1 FROM campaign_traffic_permissions tp WHERE tp.campaign_id=c.id AND tp.status='approved' AND tp.reviewed_by IS NOT NULL AND tp.reviewed_at IS NOT NULL AND length(trim(tp.evidence_reference))>=6)
          AND c.status='approved'
          AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE)
          AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
          AND (CASE WHEN upper(m.country) IN ('KE','KENYA') THEN 'KE' ELSE upper(m.country) END)=ANY(c.target_countries)
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live'
          AND lc.reserved_budget_kes>=c.budget_kes
        JOIN campaign_finance_journals j ON j.campaign_id=c.id AND j.status='posted'
        JOIN publisher_campaign_placements p ON p.campaign_id=c.id AND p.status='approved'
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id AND pa.status='approved'
        WHERE m.id=$1 AND m.account_status='active'
          AND (SELECT COALESCE(SUM(CASE WHEN j2.journal_type='campaign_reserve' THEN j2.amount_kes WHEN j2.journal_type='campaign_release' THEN -j2.amount_kes ELSE 0 END),0)
               FROM campaign_finance_journals j2 WHERE j2.campaign_id=c.id AND j2.status='posted')>=c.budget_kes
        GROUP BY c.id,p.id
        ORDER BY c.created_at DESC,p.created_at DESC
        LIMIT 100
      `, [req.user.id]);
      return json(res, { campaigns: result.rows, rewardsArePendingValidation: true, note: "Only campaigns explicitly permitted for incentivized member traffic are listed. A click or conversion does not create an available wallet balance." });
    } catch (e) {
      console.error("WORKHUB_MEMBER_CAMPAIGNS_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Member campaigns are temporarily unavailable." }, 503);
    }
  });

  // Issue a short-lived, opaque first-party link. Member identity stays server-side.
  app.post("/api/my/member-campaigns/:campaignId/placements/:placementId/click-token", auth, memberClickLimit, async (req, res) => {
    if (!sameOrigin(req)) return json(res, { error: "Request origin could not be verified." }, 403);
    if (!/^[0-9a-f-]{36}$/i.test(req.params.campaignId) || !/^[0-9a-f-]{36}$/i.test(req.params.placementId)) return json(res, { error: "Campaign or placement is invalid." }, 400);
    const token = crypto.randomBytes(32).toString("base64url");
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    try {
      const eligible = await pool.query(`
        SELECT p.id AS placement_id,p.campaign_id
        FROM members m
        JOIN publisher_campaign_placements p ON p.id=$2 AND p.campaign_id=$3 AND p.status='approved'
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id AND pa.status='approved'
        JOIN advertiser_campaigns c ON c.id=p.campaign_id AND c.status='approved'
        JOIN advertiser_campaign_payments cp ON cp.id=c.payment_id AND cp.status='funded'
          AND c.placement_scope IN ('members','both')
          AND c.traffic_policy IN ('incentivized','both')
          AND EXISTS (SELECT 1 FROM campaign_traffic_permissions tp WHERE tp.campaign_id=c.id AND tp.status='approved' AND tp.reviewed_by IS NOT NULL AND tp.reviewed_at IS NOT NULL AND length(trim(tp.evidence_reference))>=6)
          AND (CASE WHEN upper(m.country) IN ('KE','KENYA') THEN 'KE' ELSE upper(m.country) END)=ANY(c.target_countries)
          AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE)
          AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes
        WHERE m.id=$1 AND m.account_status='active'
          AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0)
               FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes
      `, [req.user.id, req.params.placementId, req.params.campaignId]);
      if (!eligible.rowCount) return json(res, { error: "This campaign placement is not available to your account." }, 409);
      await pool.query("INSERT INTO campaign_member_click_tokens(token_hash,member_id,placement_id,campaign_id,expires_at) VALUES($1,$2,$3,$4,now()+interval '10 minutes')", [hash, req.user.id, eligible.rows[0].placement_id, eligible.rows[0].campaign_id]);
      return json(res, { url: "/m/" + token, expiresInSeconds: 600, message: "This private campaign link expires in 10 minutes and can be used once." }, 201);
    } catch (e) {
      console.error("WORKHUB_MEMBER_CLICK_TOKEN_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "A campaign link could not be created." }, 503);
    }
  });

  app.get("/m/:token", clickLimit, async (req, res) => {
    const token = String(req.params.token || "");
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return res.status(404).send("Campaign link not found.");
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    try {
      const check = await pool.query("SELECT id FROM campaign_member_click_tokens WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now()", [hash]);
      if (!check.rowCount) return res.status(404).send("This campaign link has expired or was already used.");
      res.set("Cache-Control", "no-store").set("Referrer-Policy", "no-referrer").set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
      return res.type("html").send("<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Continue to campaign</title><body style='font:16px system-ui;max-width:520px;margin:12vh auto;padding:24px;color:#1f2937'><h1>Continue to this opportunity</h1><p>This secure link is single-use and expires shortly. Continue only if you intended to open this campaign.</p><form method='post' action='/m/" + token + "/continue'><button style='padding:12px 20px;border:0;border-radius:8px;background:#176b52;color:white;font-weight:600'>Continue</button></form></body></html>");
    } catch (e) {
      console.error("WORKHUB_MEMBER_CLICK_PREVIEW_FAILED", { code: e?.code || "UNKNOWN" });
      return res.status(503).send("Campaign tracking is temporarily unavailable.");
    }
  });

  app.post("/m/:token/continue", clickLimit, async (req, res) => {
    if (!sameOrigin(req)) return res.status(403).send("Request origin could not be verified.");
    const token = String(req.params.token || "");
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return res.status(404).send("Campaign link not found.");
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const row = (await client.query("SELECT t.*,p.landing_url,c.target_countries,c.max_conversions FROM campaign_member_click_tokens t JOIN publisher_campaign_placements p ON p.id=t.placement_id JOIN advertiser_campaigns c ON c.id=t.campaign_id JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded' JOIN publisher_applications pa ON pa.id=p.publisher_application_id JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes WHERE t.token_hash=$1 AND t.consumed_at IS NULL AND t.expires_at>now() AND p.status='approved' AND pa.status='approved' AND c.status='approved' AND c.placement_scope IN ('members','both') AND c.traffic_policy IN ('incentivized','both') AND EXISTS (SELECT 1 FROM campaign_traffic_permissions tp WHERE tp.campaign_id=c.id AND tp.status='approved' AND tp.reviewed_by IS NOT NULL AND tp.reviewed_at IS NOT NULL AND length(trim(tp.evidence_reference))>=6) AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE) AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes FOR UPDATE OF t,p,c", [hash])).rows[0];
      if (!row) { await client.query("ROLLBACK"); return res.status(404).send("This campaign link has expired or was already used."); }
      const member = (await client.query("SELECT country FROM members WHERE id=$1 AND account_status='active' FOR SHARE", [row.member_id])).rows[0];
      if (!member || !row.target_countries.includes(String(member.country || "").toUpperCase() === "KENYA" ? "KE" : String(member.country || "").toUpperCase())) { await client.query("ROLLBACK"); return res.status(404).send("This campaign is not available to this account."); }
      const used = await client.query("SELECT count(*)::int AS total FROM campaign_conversions WHERE campaign_id=$1 AND status IN ('pending','confirmed')", [row.campaign_id]);
      if (Number(used.rows[0].total) >= Number(row.max_conversions)) { await client.query("ROLLBACK"); return res.status(404).send("This campaign is no longer accepting traffic."); }
      const clickReference = "WHCLK-" + crypto.randomBytes(18).toString("hex");
      const ip = String(req.ip || ""), ua = String(req.get("user-agent") || "");
      const ipHash = ip ? crypto.createHash("sha256").update(ip).digest("hex") : null;
      const uaHash = ua ? crypto.createHash("sha256").update(ua).digest("hex") : null;
      await client.query("UPDATE campaign_member_click_tokens SET consumed_at=now() WHERE id=$1", [row.id]);
      await client.query("INSERT INTO campaign_clicks(click_reference,placement_id,campaign_id,member_id,country_code,source_ip_hash,user_agent_hash,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,now()+interval '24 hours')", [clickReference,row.placement_id,row.campaign_id,row.member_id,(String(member.country).toUpperCase() === "KENYA" ? "KE" : String(member.country).toUpperCase()),ipHash,uaHash]);
      await client.query("COMMIT");
      res.set("Referrer-Policy", "no-referrer").set("Cache-Control", "no-store");
      const destination = new URL(row.landing_url);
      destination.searchParams.set("wh_click_ref", clickReference);
      return res.redirect(302, destination.toString());
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("WORKHUB_MEMBER_CLICK_CONSUME_FAILED", { code: e?.code || "UNKNOWN" });
      return res.status(503).send("Campaign tracking is temporarily unavailable.");
    } finally { client.release(); }
  });

  // Public, read-only native placement data. The embed origin must match a verified
  // publisher property; this endpoint never creates clicks or impression records.
  const widgetLimit = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });
  app.get("/api/public/placement-widget/:token", widgetLimit, async (req, res) => {
    const origin = String(req.get("origin") || "");
    let originHost = "";
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "https:" || parsed.origin !== origin || parsed.username || parsed.password) {
        return json(res, { error: "Publisher origin is not eligible." }, 403);
      }
      originHost = parsed.hostname.toLowerCase();
    } catch {
      return json(res, { error: "Publisher origin is required." }, 403);
    }
    const token = String(req.params.token || "");
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return json(res, { error: "Placement is unavailable." }, 404);
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    try {
      const result = await pool.query(`
        SELECT p.id AS placement_id,p.placement_name,p.landing_url,p.publisher_application_id,
          c.id AS campaign_id,c.campaign_name,c.conversion_event,c.target_countries,c.max_conversions,
          pa.status AS publisher_status
        FROM publisher_campaign_placements p
        JOIN publisher_applications pa ON pa.id=p.publisher_application_id AND pa.status='approved'
        JOIN advertiser_campaigns c ON c.id=p.campaign_id AND c.status='approved'
          AND c.placement_scope IN ('publishers','both')
          AND c.traffic_policy IN ('non_incentivized','both')
          AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE)
          AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
        JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded'
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live'
          AND lc.reserved_budget_kes>=c.budget_kes
        WHERE p.tracking_token_hash=$1 AND p.status='approved'
          AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes
            WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0)
            FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes
        LIMIT 1
      `, [hash]);
      if (!result.rowCount) return json(res, { error: "Placement is currently unavailable." }, 404);
      const placement = result.rows[0];
      const country = String(req.get("cf-ipcountry") || "").toUpperCase();
      if (country && country !== "XX" && !placement.target_countries.includes(country)) {
        return json(res, { error: "Placement is not available in this country." }, 404);
      }
      const landingHost = new URL(placement.landing_url).hostname.toLowerCase();
      const properties = await pool.query(
        "SELECT hostname FROM publisher_properties WHERE application_id=$1 AND verification_status='verified' AND review_status='approved'",
        [placement.publisher_application_id]
      );
      const hostMatches = host => properties.rows.some(row => {
        const verifiedRaw = String(row.hostname || "").toLowerCase();
        const candidateRaw = String(host || "").toLowerCase();
        const verified = verifiedRaw.startsWith("www.") ? verifiedRaw.slice(4) : verifiedRaw;
        const candidate = candidateRaw.startsWith("www.") ? candidateRaw.slice(4) : candidateRaw;
        return verified && (candidate === verified || candidate.endsWith("." + verified));
      });
      if (!hostMatches(originHost) || !hostMatches(landingHost)) {
        return json(res, { error: "Publisher domain verification is required." }, 403);
      }
      const cap = await pool.query(
        "SELECT count(*)::int AS total FROM campaign_conversions WHERE campaign_id=$1 AND status IN ('pending','confirmed')",
        [placement.campaign_id]
      );
      if (Number(cap.rows[0]?.total || 0) >= Number(placement.max_conversions)) {
        return json(res, { error: "Campaign is no longer accepting traffic." }, 404);
      }
      const baseRaw = String(process.env.WORKHUB_PUBLIC_URL || "https://workhub.co.ke");
      const base = baseRaw.endsWith("/") ? baseRaw.slice(0, -1) : baseRaw;
      res.set("Access-Control-Allow-Origin", origin).set("Vary", "Origin").set("Cache-Control", "no-store");
      return json(res, {
        placementName: placement.placement_name,
        campaignName: placement.campaign_name,
        actionSummary: placement.conversion_event,
        clickUrl: base + "/r/" + encodeURIComponent(token),
        measurement: { impressions: false, note: "This widget does not record impressions." }
      });
    } catch (e) {
      console.error("WORKHUB_PUBLIC_PLACEMENT_WIDGET_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Placement is temporarily unavailable." }, 503);
    }
  });

  app.get("/r/:token", clickLimit, async (req, res) => {
    try {
      const token = String(req.params.token || "");
      if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return res.status(404).send("Tracking link not found.");
      const hash = crypto.createHash("sha256").update(token).digest("hex");
      const result = await pool.query(
        "SELECT p.id AS placement_id,p.landing_url,c.id AS campaign_id,c.target_countries,c.traffic_policy,c.traffic_permission_reference,c.start_date,c.end_date,c.status,c.conversion_event,c.reward_per_conversion_kes,c.max_conversions FROM publisher_campaign_placements p JOIN advertiser_campaigns c ON c.id=p.campaign_id JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded' JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes JOIN publisher_applications pa ON pa.id=p.publisher_application_id WHERE p.tracking_token_hash=$1 AND p.status='approved' AND pa.status='approved' AND c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)",
        [hash]
      );
      if (!result.rowCount) return res.status(404).send("This campaign link is unavailable.");
      const p = result.rows[0];
      const country = String(req.get("cf-ipcountry") || "").toUpperCase();
      if (country && country !== "XX" && !p.target_countries.includes(country)) return res.status(404).send("This campaign is not available in your country.");
      const clickReference = "WHCLK-" + crypto.randomBytes(18).toString("hex");
      const ip = String(req.ip || "");
      const ua = String(req.get("user-agent") || "");
      const ipHash = ip ? crypto.createHash("sha256").update(ip).digest("hex") : null;
      const uaHash = ua ? crypto.createHash("sha256").update(ua).digest("hex") : null;
      const windowHours = 24;
      const cap = await pool.query("SELECT count(*)::int AS total FROM campaign_conversions WHERE campaign_id=$1 AND status IN ('pending','confirmed')", [p.campaign_id]);
      if (cap.rows[0].total >= Number(p.max_conversions)) return res.status(404).send("This campaign is no longer accepting traffic.");
      await pool.query("INSERT INTO campaign_clicks(click_reference,placement_id,campaign_id,country_code,source_ip_hash,user_agent_hash,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+($7::text||' hours')::interval)", [clickReference, p.placement_id, p.campaign_id, country || null, ipHash, uaHash, windowHours]);
      res.set("Referrer-Policy", "no-referrer").set("Cache-Control", "no-store");
      return res.redirect(302, p.landing_url);
    } catch (e) {
      console.error("WORKHUB_CLICK_TRACKING_FAILED", { code: e?.code || "UNKNOWN" });
      return res.status(503).send("Tracking is temporarily unavailable.");
    }
  });

  const logDelivery=async(requestId,campaignId,eventId,result,errorCode=null,retryable=false)=>{
    if(!requestId||!campaignId)return;
    const ref="evt_"+crypto.createHash("sha256").update(String(eventId||"")).digest("hex").slice(0,16);
    try{await pool.query("INSERT INTO advertiser_webhook_delivery_logs(advertiser_request_id,campaign_id,event_reference,delivery_result,error_code,retryable) VALUES($1,$2,$3,$4,$5,$6)",[requestId,campaignId,ref,result,errorCode,retryable]);}
    catch(e){console.error("WORKHUB_DELIVERY_LOG_WRITE_FAILED",{code:e?.code||"UNKNOWN"});}
  };


  app.get("/api/my/developer/credentials",auth,async(req,res)=>{
    try{
      const request=(await pool.query("SELECT id,request_reference,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id])).rows[0];
      if(!request)return json(res,{error:"Link an advertiser request to this account first."},404);
      if(request.status!=="approved")return json(res,{error:"Production credentials require an approved advertiser application."},403);
      const campaigns=await pool.query(`SELECT c.id,c.campaign_reference,c.campaign_name,c.conversion_event FROM advertiser_campaigns c
        JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded'
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes
        WHERE c.request_id=$1 AND c.status='approved' AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
        AND EXISTS(SELECT 1 FROM publisher_campaign_placements p WHERE p.campaign_id=c.id AND p.status='approved')
        AND (c.traffic_policy='non_incentivized' OR EXISTS(SELECT 1 FROM campaign_traffic_permissions tp WHERE tp.campaign_id=c.id AND tp.status='approved' AND tp.reviewed_by IS NOT NULL AND tp.reviewed_at IS NOT NULL))
        AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes ORDER BY c.created_at DESC`,[request.id]);
      const credentials=await pool.query("SELECT k.credential_id,k.scope,CASE WHEN k.status='active' AND k.expires_at<=now() THEN 'expired' ELSE k.status END AS status,k.created_at,k.expires_at,k.last_used_at,k.revoked_at,c.campaign_reference,c.campaign_name FROM advertiser_api_credentials k JOIN advertiser_campaigns c ON c.id=k.campaign_id WHERE k.advertiser_request_id=$1 ORDER BY k.created_at DESC LIMIT 100",[request.id]);
      return json(res,{applicationReference:request.request_reference,eligibleCampaigns:campaigns.rows,credentials:credentials.rows,secretShownOnce:true});
    }catch(e){console.error("WORKHUB_ADVERTISER_CREDENTIAL_LIST_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Credential information is temporarily unavailable."},503);}
  });
  app.post("/api/my/developer/credentials",auth,credentialLimit,async(req,res)=>{
    if(!sameOriginHttps(req))return json(res,{error:"Request origin could not be verified."},403);
    const key=credentialEncryptionKey();if(!key)return json(res,{error:"Secure credential provisioning is not configured. Contact WORKHUB support."},503);
    const campaignReference=String(req.body?.campaignReference||"").trim();if(!/^WH-CMP-[A-Z0-9-]{4,40}$/i.test(campaignReference))return json(res,{error:"Provide a valid approved campaign reference."},400);
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const request=(await client.query("SELECT id,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE",[req.user.id])).rows[0];
      if(!request||request.status!=="approved"){await client.query("ROLLBACK");return json(res,{error:"Production credentials require an approved advertiser application."},403);}
      const campaign=(await client.query(`SELECT c.id,c.campaign_reference FROM advertiser_campaigns c
        JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded'
        JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes
        WHERE c.request_id=$1 AND c.campaign_reference=$2 AND c.status='approved' AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)
        AND EXISTS(SELECT 1 FROM publisher_campaign_placements p WHERE p.campaign_id=c.id AND p.status='approved')
        AND (c.traffic_policy='non_incentivized' OR EXISTS(SELECT 1 FROM campaign_traffic_permissions tp WHERE tp.campaign_id=c.id AND tp.status='approved' AND tp.reviewed_by IS NOT NULL AND tp.reviewed_at IS NOT NULL))
        AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes FOR UPDATE OF c`,[request.id,campaignReference])).rows[0];
      if(!campaign){await client.query("ROLLBACK");return json(res,{error:"Campaign is not eligible. It must be approved, funded, live, within dates, have an approved placement and have a full posted reserve."},409);}
      await client.query("UPDATE advertiser_api_credentials SET status='revoked',revoked_at=now() WHERE campaign_id=$1 AND status='active'",[campaign.id]);
      const secret=crypto.randomBytes(32).toString("base64url"),credentialId="whk_"+crypto.randomBytes(12).toString("hex"),encrypted=encryptCredentialSecret(secret,key),secretHash=crypto.createHash("sha256").update(secret).digest("hex");
      const created=(await client.query("INSERT INTO advertiser_api_credentials(credential_id,advertiser_request_id,campaign_id,scope,secret_ciphertext,secret_iv,secret_tag,secret_hash,expires_at,created_by) VALUES($1,$2,$3,'conversion:write',$4,$5,$6,$7,now()+interval '365 days',$8) RETURNING credential_id,scope,created_at,expires_at",[credentialId,request.id,campaign.id,encrypted.ciphertext,encrypted.iv,encrypted.tag,secretHash,req.user.id])).rows[0];
      await client.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,'advertiser_credential_issued','advertiser_api_credential',$2,$3::jsonb)",[req.user.id,campaign.id,JSON.stringify({credentialId,campaignReference:campaign.campaign_reference,scope:"conversion:write",secretDisplayedOnce:true})]);
      await client.query("COMMIT");return json(res,{credential:created,secret,warning:"Copy this secret now. It will not be shown again. Rotation immediately invalidates the previous credential."},201);
    }catch(e){await client.query("ROLLBACK").catch(()=>{});console.error("WORKHUB_ADVERTISER_CREDENTIAL_ISSUE_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Credential could not be issued."},503);}finally{client.release();}
  });
  app.post("/api/my/developer/credentials/:credentialId/revoke",auth,credentialLimit,async(req,res)=>{
    if(!sameOriginHttps(req))return json(res,{error:"Request origin could not be verified."},403);
    const id=String(req.params.credentialId||"");if(!/^whk_[a-f0-9]{24}$/.test(id))return json(res,{error:"Credential reference is invalid."},400);
    try{
      const request=(await pool.query("SELECT id,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id])).rows[0];
      if(!request||request.status!=="approved")return json(res,{error:"Approved advertiser access is required."},403);
      const result=await pool.query("UPDATE advertiser_api_credentials SET status='revoked',revoked_at=now() WHERE credential_id=$1 AND advertiser_request_id=$2 AND status='active' RETURNING credential_id,status,revoked_at",[id,request.id]);
      if(!result.rowCount)return json(res,{error:"Active credential not found for this advertiser account."},404);
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) SELECT $1,'advertiser_credential_revoked','advertiser_api_credential',campaign_id,$2::jsonb FROM advertiser_api_credentials WHERE credential_id=$3",[req.user.id,JSON.stringify({credentialId:id}),id]);
      return json(res,{credential:result.rows[0],message:"Credential revoked."});
    }catch(e){console.error("WORKHUB_ADVERTISER_CREDENTIAL_REVOKE_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Credential could not be revoked."},503);}
  });

  app.post("/api/postbacks/advertiser/conversion", postbackLimit, async (req, res) => {
    const keyId=String(req.get("x-workhub-key-id")||"").trim();
    let secret="",credentialCampaignId=null,credentialRow=null;
    try{
      if(keyId){
        if(!/^whk_[a-f0-9]{24}$/.test(keyId))return json(res,{error:"Invalid advertiser credential."},401);
        const found=await pool.query("SELECT credential_id,campaign_id,secret_ciphertext,secret_iv,secret_tag,status,expires_at FROM advertiser_api_credentials WHERE credential_id=$1",[keyId]);
        credentialRow=found.rows[0];
        if(!credentialRow||credentialRow.status!=="active"||new Date(credentialRow.expires_at).getTime()<=Date.now())return json(res,{error:"Invalid or expired advertiser credential."},401);
        const encryptionKey=credentialEncryptionKey();if(!encryptionKey)return json(res,{error:"Advertiser credential verification is temporarily unavailable."},503);
        secret=decryptCredentialSecret(credentialRow,encryptionKey);credentialCampaignId=credentialRow.campaign_id;
      }else{secret=process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET||"";}
    }catch(e){console.error("WORKHUB_ADVERTISER_CREDENTIAL_LOOKUP_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Advertiser credential verification is temporarily unavailable."},503);}
    if(secret.length<32)return json(res,{error:"Advertiser conversion postbacks are not configured."},503);
    const signature = String(req.get("x-workhub-signature") || "").replace(/^sha256=/i, "");
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(res, { error: "Provide a JSON object containing only eventId, clickReference and conversionEvent." }, 400);
    const bodyKeys = Object.keys(body);
    if (bodyKeys.length !== 3 || !["eventId", "clickReference", "conversionEvent"].every(key => Object.prototype.hasOwnProperty.call(body, key))) return json(res, { error: "Only eventId, clickReference and conversionEvent are accepted." }, 400);
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > 4096) return json(res, { error: "Advertiser conversion payload exceeds the 4 KB limit." }, 413);
    const payload = { eventId: body.eventId, clickReference: body.clickReference, conversionEvent: body.conversionEvent };
    const validField = (value, max) => typeof value === "string" && value.length >= 3 && value.length <= max && value.trim() === value && !/[\u0000-\u001f\u007f]/.test(value);
    if (!validField(payload.eventId, 128) || !validField(payload.clickReference, 128) || !validField(payload.conversionEvent, 80)) return json(res, { error: "Provide valid eventId (3–128 characters), clickReference (3–128 characters) and conversionEvent (3–80 characters), without surrounding whitespace or control characters." }, 400);
    if (!/^[a-f0-9]{64}$/i.test(signature)) return json(res, { error: "Invalid postback signature." }, 401);
    const canonical = JSON.stringify(payload);
    const expected = crypto.createHmac("sha256", secret).update(canonical).digest("hex");
    const a = Buffer.from(signature, "hex"), b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return json(res, { error: "Invalid postback signature." }, 401);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      if(credentialRow){
        const used=await client.query("UPDATE advertiser_api_credentials SET last_used_at=now() WHERE credential_id=$1 AND status='active' AND expires_at>now() RETURNING campaign_id",[keyId]);
        if(!used.rowCount||used.rows[0].campaign_id!==credentialCampaignId){await client.query("ROLLBACK");return json(res,{error:"Invalid or expired advertiser credential."},401);}
      }
      // An advertiser may safely retry the exact signed event after a network timeout.
      // Resolve an already-recorded event before checking click status: the first delivery
      // marks its click converted, but an identical retry must remain idempotent.
      const replay = (await client.query(
        `SELECT v.id,v.status,v.campaign_id,c.request_id AS advertiser_request_id
           FROM campaign_conversions v
           JOIN campaign_clicks cl ON cl.id=v.click_id
           JOIN advertiser_campaigns c ON c.id=v.campaign_id
          WHERE v.advertiser_event_id=$1 AND cl.click_reference=$2
            AND v.conversion_event=$3 AND ($4::uuid IS NULL OR v.campaign_id=$4)
          LIMIT 1`,
        [payload.eventId,payload.clickReference,payload.conversionEvent,credentialCampaignId]
      )).rows[0];
      if(replay){
        await client.query("COMMIT");
        await logDelivery(replay.advertiser_request_id,replay.campaign_id,payload.eventId,"duplicate","DUPLICATE_EVENT");
        return json(res,{received:true,duplicate:true,conversion:{id:replay.id,status:replay.status},message:"This exact conversion event was already received. The original result is unchanged."},202);
      }
      const click = (await client.query("SELECT cl.*,c.request_id AS advertiser_request_id,c.status AS campaign_status,c.conversion_event AS required_event,c.reward_per_conversion_kes,c.max_conversions,c.budget_kes,lc.reserved_budget_kes,c.target_countries,c.start_date,c.end_date,p.status AS placement_status,pa.status AS publisher_status FROM campaign_clicks cl JOIN advertiser_campaigns c ON c.id=cl.campaign_id JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id AND pay.status='funded' JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes JOIN publisher_campaign_placements p ON p.id=cl.placement_id JOIN publisher_applications pa ON pa.id=p.publisher_application_id WHERE cl.click_reference=$1 AND ($2::uuid IS NULL OR c.id=$2::uuid) FOR UPDATE OF cl,c", [payload.clickReference,credentialCampaignId])).rows[0];
      if (!click || click.status !== "eligible" || new Date(click.expires_at).getTime() < Date.now()) { await client.query("ROLLBACK"); if(click) await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"rejected","CLICK_UNAVAILABLE"); return json(res, { error: "Unknown, expired or already-used click reference." }, 409); }
      if (click.campaign_status !== "approved" || click.placement_status !== "approved" || click.publisher_status !== "approved") { await client.query("ROLLBACK"); await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"rejected","CAMPAIGN_INELIGIBLE"); return json(res, { error: "Campaign or placement is no longer eligible." }, 409); }
      if (payload.conversionEvent !== click.required_event) { await client.query("ROLLBACK"); await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"rejected","EVENT_MISMATCH"); return json(res, { error: "Conversion event does not match the approved campaign." }, 400); }
      const country = String(click.country_code || "");
      if (country && !click.target_countries.includes(country)) { await client.query("ROLLBACK"); await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"rejected","COUNTRY_NOT_ALLOWED"); return json(res, { error: "Click country is outside the campaign target." }, 400); }
      const totals = await client.query("SELECT count(*)::int AS total,COALESCE(sum(reward_amount_kes),0)::bigint AS reserved FROM campaign_conversions WHERE campaign_id=$1 AND status IN ('pending','confirmed')", [click.campaign_id]);
      if (Number(totals.rows[0].total) >= Number(click.max_conversions) || Number(totals.rows[0].reserved) + Number(click.reward_per_conversion_kes) > Math.min(Number(click.budget_kes),Number(click.reserved_budget_kes))) { await client.query("ROLLBACK"); await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"rejected","CAMPAIGN_CAP_REACHED"); return json(res, { error: "Campaign conversion cap has been reached." }, 409); }
      const inserted = await client.query("INSERT INTO campaign_conversions(campaign_id,placement_id,click_id,member_id,advertiser_event_id,conversion_event,reward_amount_kes) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(campaign_id,advertiser_event_id) DO NOTHING RETURNING id,status", [click.campaign_id, click.placement_id, click.id, click.member_id || null, payload.eventId, payload.conversionEvent, click.reward_per_conversion_kes]);
      if (!inserted.rowCount) { await client.query("ROLLBACK"); await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"duplicate","DUPLICATE_EVENT"); return json(res, { error: "Duplicate advertiser event." }, 409); }
      await client.query("UPDATE campaign_clicks SET status='converted' WHERE id=$1", [click.id]);
      await client.query("INSERT INTO campaign_tracking_audit(action,target_type,target_id,details) VALUES('conversion_pending','campaign_conversion',$1,$2::jsonb)", [inserted.rows[0].id, JSON.stringify({ campaignId: click.campaign_id, placementId: click.placement_id, eventId: payload.eventId })]);
      await client.query("COMMIT");
      await logDelivery(click.advertiser_request_id,click.campaign_id,payload.eventId,"accepted",null,false);
      return json(res, { received: true, conversion: { id: inserted.rows[0].id, status: "pending" }, message: "Conversion received for validation. No member balance, publisher payable or cash ledger was changed." }, 202);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      if (e.code === "23505") return json(res, { error: "Duplicate advertiser event." }, 409);
      console.error("WORKHUB_CONVERSION_POSTBACK_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Conversion could not be recorded." }, 503);
    } finally { client.release(); }
  });

  app.get("/api/my/developer/report",auth,async(req,res)=>{
    try{
      const request=(await pool.query("SELECT id,request_reference,status FROM advertiser_campaign_requests WHERE member_id=$1 AND status='approved' ORDER BY created_at DESC LIMIT 1",[req.user.id])).rows[0];
      if(!request)return json(res,{error:"An approved advertiser application is required to view campaign reporting."},403);
      const from=String(req.query?.from||"");
      const to=String(req.query?.to||"");
      const validDate=value=>{
        if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
        const d=new Date(value+"T00:00:00.000Z");
        return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
      };
      const now=new Date();
      const defaultTo=now.toISOString().slice(0,10);
      const defaultFrom=new Date(now.getTime()-29*86400000).toISOString().slice(0,10);
      const start=from||defaultFrom,end=to||defaultTo;
      if((from&&!to)||(!from&&to)||!validDate(start)||!validDate(end)||start>end)return json(res,{error:"Provide a valid from and to date in YYYY-MM-DD format."},400);
      const span=(Date.parse(end+"T00:00:00Z")-Date.parse(start+"T00:00:00Z"))/86400000;
      if(span>89)return json(res,{error:"Reporting date range cannot exceed 90 days."},400);
      const result=await pool.query(`
        SELECT c.campaign_reference,c.campaign_name,c.status AS campaign_status,
          COALESCE(lc.status,'not_launched') AS launch_status,
          COALESCE(cl.clicks,0)::bigint AS clicks,
          COALESCE(cv.conversions_received,0)::bigint AS conversions_received,
          COALESCE(cv.conversions_pending,0)::bigint AS conversions_pending,
          COALESCE(cv.conversions_confirmed,0)::bigint AS conversions_confirmed,
          COALESCE(cv.conversions_rejected,0)::bigint AS conversions_rejected,
          COALESCE(cv.conversions_reversed,0)::bigint AS conversions_reversed,
          COALESCE(cv.pending_conversion_value_kes,0)::bigint AS pending_conversion_value_kes,
          COALESCE(cv.confirmed_conversion_value_kes,0)::bigint AS confirmed_conversion_value_kes
        FROM advertiser_campaigns c
        LEFT JOIN campaign_launch_controls lc ON lc.campaign_id=c.id
        LEFT JOIN LATERAL (
          SELECT count(*)::bigint AS clicks FROM campaign_clicks
          WHERE campaign_id=c.id AND clicked_at >= $2::date AND clicked_at < ($3::date + interval '1 day')
        ) cl ON true
        LEFT JOIN LATERAL (
          SELECT count(*)::bigint AS conversions_received,
            count(*) FILTER(WHERE status='pending')::bigint AS conversions_pending,
            count(*) FILTER(WHERE status='confirmed')::bigint AS conversions_confirmed,
            count(*) FILTER(WHERE status='rejected')::bigint AS conversions_rejected,
            count(*) FILTER(WHERE status='reversed')::bigint AS conversions_reversed,
            COALESCE(sum(reward_amount_kes) FILTER(WHERE status='pending'),0)::bigint AS pending_conversion_value_kes,
            COALESCE(sum(reward_amount_kes) FILTER(WHERE status='confirmed'),0)::bigint AS confirmed_conversion_value_kes
          FROM campaign_conversions
          WHERE campaign_id=c.id AND received_at >= $2::date AND received_at < ($3::date + interval '1 day')
        ) cv ON true
        WHERE c.request_id=$1
        ORDER BY c.created_at DESC LIMIT 200
      `,[request.id,start,end]);
      const totals=result.rows.reduce((acc,row)=>{
        for(const key of ["clicks","conversions_received","conversions_pending","conversions_confirmed","conversions_rejected","conversions_reversed","pending_conversion_value_kes","confirmed_conversion_value_kes"])acc[key]+=Number(row[key]||0);
        return acc;
      },{clicks:0,conversions_received:0,conversions_pending:0,conversions_confirmed:0,conversions_rejected:0,conversions_reversed:0,pending_conversion_value_kes:0,confirmed_conversion_value_kes:0});
      return json(res,{applicationReference:request.request_reference,period:{from:start,to:end},campaigns:result.rows,totals,reportingOnly:true,financialBalancesChanged:false,note:"Conversion values are tracking metrics only. They are not invoices, publisher payables, settlement instructions or member wallet credits."});
    }catch(e){console.error("WORKHUB_ADVERTISER_REPORT_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Advertiser reporting is temporarily unavailable."},503);}
  });

  app.get("/api/my/developer/delivery-logs",auth,async(req,res)=>{
    try{
      const request=(await pool.query("SELECT id,request_reference,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id])).rows[0];
      if(!request)return json(res,{error:"Link an advertiser request to this account before viewing delivery logs."},404);
      if(request.status!=="approved")return json(res,{error:"Delivery logs are available after advertiser application approval.",applicationStatus:request.status},403);
      const result=await pool.query("SELECT l.event_reference,l.delivery_result,l.error_code,l.retryable,l.created_at,c.campaign_reference FROM advertiser_webhook_delivery_logs l JOIN advertiser_campaigns c ON c.id=l.campaign_id WHERE l.advertiser_request_id=$1 ORDER BY l.created_at DESC LIMIT 100",[request.id]);
      return json(res,{applicationReference:request.request_reference,logs:result.rows,retentionDays:90,note:"Only redacted delivery metadata is stored. Request bodies, signatures, credentials, raw IP addresses and personal data are not stored."});
    }catch(e){console.error("WORKHUB_DELIVERY_LOG_READ_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Delivery logs are temporarily unavailable."},503);}
  });

  // Aggregated operational view of deliveries that reached the signed-event processing path.
  // Invalid credentials/signatures and requests rejected before delivery logging are intentionally not counted.
  app.get("/api/admin/advertiser/webhook-operations", auth, admin, async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::bigint AS logged_24h,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::bigint AS logged_7d,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours' AND delivery_result='accepted')::bigint AS accepted_24h,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours' AND delivery_result='duplicate')::bigint AS duplicates_24h,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours' AND delivery_result='rejected')::bigint AS rejected_24h,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days' AND delivery_result='accepted')::bigint AS accepted_7d,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days' AND delivery_result='duplicate')::bigint AS duplicates_7d,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days' AND delivery_result='rejected')::bigint AS rejected_7d,
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days' AND retryable=true)::bigint AS retryable_7d,
          MAX(created_at) AS latest_logged_at
        FROM advertiser_webhook_delivery_logs
        WHERE created_at >= now() - interval '7 days'
      `);
      const row = result.rows[0] || {};
      return json(res, {
        windowHours: 168,
        logged: {
          last24Hours: Number(row.logged_24h || 0),
          last7Days: Number(row.logged_7d || 0),
          accepted24Hours: Number(row.accepted_24h || 0),
          duplicates24Hours: Number(row.duplicates_24h || 0),
          rejected24Hours: Number(row.rejected_24h || 0),
          accepted7Days: Number(row.accepted_7d || 0),
          duplicates7Days: Number(row.duplicates_7d || 0),
          rejected7Days: Number(row.rejected_7d || 0),
          retryable7Days: Number(row.retryable_7d || 0)
        },
        latestLoggedAt: row.latest_logged_at || null,
        retentionDays: 90,
        readOnly: true,
        coverageNote: "Counts include only delivery attempts written to the delivery log after credential and signature checks. Invalid credentials, invalid signatures, malformed payloads, and failures before logging are not represented. These operational counts are not billing, funding, conversion approval or settlement records."
      });
    } catch (e) {
      console.error("WORKHUB_ADVERTISER_WEBHOOK_OPERATIONS_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Advertiser webhook operations are temporarily unavailable." }, 503);
    }
  });

  app.get("/api/my/campaign-earning-preview", auth, async (req, res) => {
    try {
      const memberId = req.user?.id;
      if (!memberId) return json(res, { error: "Sign in to view your campaign activity preview." }, 401);

      const validDate = value => typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(value + "T00:00:00.000Z")) &&
        new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) === value;
      const today = new Date().toISOString().slice(0, 10);
      const defaultFrom = new Date(Date.parse(today + "T00:00:00.000Z") - 29 * 86400000).toISOString().slice(0, 10);
      const fromDate = req.query?.from || defaultFrom;
      const toDate = req.query?.to || today;
      if (!validDate(fromDate) || !validDate(toDate)) {
        return json(res, { error: "Use valid dates in YYYY-MM-DD format.", previewOnly: true }, 400);
      }
      const dayCount = (Date.parse(toDate + "T00:00:00.000Z") - Date.parse(fromDate + "T00:00:00.000Z")) / 86400000;
      if (dayCount < 0 || dayCount > 89) {
        return json(res, { error: "Choose a date range of up to 90 days, with the start date on or before the end date.", previewOnly: true }, 400);
      }
      const dateParams = [fromDate, toDate];

      const memberSummary = await pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE cv.status='pending')::int AS pending_conversions,
          COUNT(*) FILTER (WHERE cv.status='confirmed')::int AS confirmed_conversions,
          COUNT(*) FILTER (WHERE cv.status='rejected')::int AS rejected_conversions,
          COUNT(*) FILTER (WHERE cv.status='reversed')::int AS reversed_conversions,
          COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='confirmed'),0)::text AS confirmed_conversion_value_kes
        FROM campaign_conversions cv
        LEFT JOIN campaign_clicks cl ON cl.id=cv.click_id
        WHERE COALESCE(cv.member_id,cl.member_id)=$1
          AND cv.received_at >= $2::date AND cv.received_at < ($3::date + INTERVAL '1 day')
      `, [memberId, ...dateParams]);
      const memberCampaigns = await pool.query(`
        SELECT c.campaign_reference,c.campaign_name,
          COUNT(*) FILTER (WHERE cv.status='confirmed')::int AS confirmed_conversions,
          COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='confirmed'),0)::text AS confirmed_conversion_value_kes,
          COUNT(*) FILTER (WHERE cv.status='pending')::int AS pending_conversions
        FROM campaign_conversions cv
        JOIN advertiser_campaigns c ON c.id=cv.campaign_id
        LEFT JOIN campaign_clicks cl ON cl.id=cv.click_id
        WHERE COALESCE(cv.member_id,cl.member_id)=$1
          AND cv.received_at >= $2::date AND cv.received_at < ($3::date + INTERVAL '1 day')
        GROUP BY c.id
        ORDER BY MAX(cv.received_at) DESC
        LIMIT 25
      `, [memberId, ...dateParams]);

      const publisherApplication = await pool.query(`
        SELECT a.id,a.application_reference,a.status,
          x.status AS access_status,
          EXISTS(SELECT 1 FROM publisher_properties p
            WHERE p.application_id=a.id AND p.member_id=a.member_id
              AND p.verification_status='verified' AND p.review_status='approved') AS has_approved_property
        FROM publisher_applications a
        LEFT JOIN publisher_workspace_access x
          ON x.application_id=a.id AND x.member_id=a.member_id
        WHERE a.member_id=$1
        ORDER BY a.created_at DESC
        LIMIT 1
      `, [memberId]);

      let publisher = {
        available: false,
        status: "not_linked",
        applicationReference: null,
        summary: null,
        campaigns: []
      };
      if (publisherApplication.rowCount) {
        const appRow = publisherApplication.rows[0];
        const eligible = appRow.status === "approved" &&
          appRow.access_status === "active" && appRow.has_approved_property === true;
        publisher.status = eligible ? "available" :
          appRow.status !== "approved" ? "application_review" :
          appRow.access_status !== "active" ? "workspace_access_required" : "property_review_required";
        publisher.applicationReference = appRow.application_reference;
        if (eligible) {
          const [summary, campaigns] = await Promise.all([
            pool.query(`
              SELECT
                COUNT(*) FILTER (WHERE cv.status='pending')::int AS pending_conversions,
                COUNT(*) FILTER (WHERE cv.status='confirmed')::int AS confirmed_conversions,
                COUNT(*) FILTER (WHERE cv.status='rejected')::int AS rejected_conversions,
                COUNT(*) FILTER (WHERE cv.status='reversed')::int AS reversed_conversions,
                COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='confirmed'),0)::text AS confirmed_conversion_value_kes
              FROM publisher_campaign_placements p
              JOIN campaign_conversions cv ON cv.placement_id=p.id
              WHERE p.publisher_application_id=$1
                AND cv.received_at >= $2::date AND cv.received_at < ($3::date + INTERVAL '1 day')
            `, [appRow.id, ...dateParams]),
            pool.query(`
              SELECT c.campaign_reference,c.campaign_name,
                COUNT(*) FILTER (WHERE cv.status='confirmed')::int AS confirmed_conversions,
                COALESCE(SUM(cv.reward_amount_kes) FILTER (WHERE cv.status='confirmed'),0)::text AS confirmed_conversion_value_kes,
                COUNT(*) FILTER (WHERE cv.status='pending')::int AS pending_conversions
              FROM publisher_campaign_placements p
              JOIN advertiser_campaigns c ON c.id=p.campaign_id
              JOIN campaign_conversions cv ON cv.placement_id=p.id
              WHERE p.publisher_application_id=$1
                AND cv.received_at >= $2::date AND cv.received_at < ($3::date + INTERVAL '1 day')
              GROUP BY c.id
              ORDER BY MAX(cv.received_at) DESC
              LIMIT 25
            `, [appRow.id, ...dateParams])
          ]);
          publisher = {
            available: true,
            status: "available",
            applicationReference: appRow.application_reference,
            summary: summary.rows[0] || {},
            campaigns: campaigns.rows
          };
        }
      }

      return json(res, {
        previewOnly: true,
        period: { from: fromDate, to: toDate, maxDays: 90 },
        financialBalancesChanged: false,
        memberWalletsChanged: false,
        publisherPayablesCreated: false,
        memberRewardsCreated: false,
        settlementsCreated: false,
        member: {
          summary: memberSummary.rows[0] || {},
          campaigns: memberCampaigns.rows
        },
        publisher,
        definitions: {
          confirmedConversionValue: "Gross reward value attached to confirmed advertiser conversion events received during the selected period. It is not the member's allocated share, a publisher payable, a wallet balance, an invoice or proof of cash settlement.",
          pendingConversions: "Pending events received during the selected period are awaiting review and are excluded from confirmed conversion value.",
          allocation: "No publisher/member split or distributable amount is calculated because the accounting base, fee treatment and publisher-specific member agreements require written approval."
        }
      });
    } catch (e) {
      console.error("WORKHUB_CAMPAIGN_EARNING_PREVIEW_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Campaign activity preview is temporarily unavailable.", previewOnly: true }, 503);
    }
  });

  app.get("/api/admin/advertiser/conversions", auth, admin, async (req, res) => {
    try {
      const r = await pool.query("SELECT v.id,v.advertiser_event_id,v.conversion_event,v.reward_amount_kes,v.status,v.validation_note,v.received_at,c.campaign_reference,c.campaign_name,p.placement_reference,pa.publisher_name FROM campaign_conversions v JOIN advertiser_campaigns c ON c.id=v.campaign_id JOIN publisher_campaign_placements p ON p.id=v.placement_id JOIN publisher_applications pa ON pa.id=p.publisher_application_id ORDER BY v.received_at DESC LIMIT 300");
      return json(res, { conversions: r.rows });
    } catch (e) {
      console.error("WORKHUB_CONVERSION_QUEUE_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Conversion review queue is temporarily unavailable." }, 503);
    }
  });

  app.patch("/api/admin/advertiser/conversions/:id", auth, admin, async (req, res) => {
    const status = String(req.body?.status || "").trim();
    const note = String(req.body?.validationNote || "").trim();
    if (!["confirmed", "rejected", "reversed"].includes(status) || note.length > 2000) return json(res, { error: "Choose a valid validation result and keep the note under 2,000 characters." }, 400);
    try {
      const r = await pool.query("UPDATE campaign_conversions SET status=$1,validation_note=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$4 AND ((status='pending' AND $1 IN ('confirmed','rejected')) OR (status='confirmed' AND $1='reversed')) RETURNING id,status", [status, note || null, req.user.id, req.params.id]);
      if (!r.rowCount) return json(res, { error: "Pending conversion not found or it has already been closed." }, 409);
      await pool.query("INSERT INTO campaign_tracking_audit(actor_member_id,action,target_type,target_id,details) VALUES($1,$2,'campaign_conversion',$3,$4::jsonb)", [req.user.id, "conversion_" + status, req.params.id, JSON.stringify({ note: note || null })]);
      return json(res, { conversion: r.rows[0], message: "Validation status saved. This does not initiate settlement, member rewards or publisher payouts." });
    } catch (e) {
      console.error("WORKHUB_CONVERSION_REVIEW_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Conversion review could not be saved." }, 503);
    }
  });
}

module.exports = { ensureAttributionSchema, registerAttributionRoutes };
