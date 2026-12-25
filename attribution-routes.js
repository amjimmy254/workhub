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
  await pool.query("CREATE INDEX IF NOT EXISTS campaign_conversions_campaign_status_idx ON campaign_conversions(campaign_id,status,received_at DESC)");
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

function registerAttributionRoutes(app, { pool, auth, admin, json }) {
  const clickLimit = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
  const postbackLimit = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });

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
      return json(res, { placement: created.rows[0], trackingToken: token, message: "Placement created in pending review. The token is shown once; approve the placement before it can record clicks." }, 201);
    } catch (e) {
      if (e.code === "23505") return json(res, { error: "A placement with this name already exists for this publisher and campaign." }, 409);
      console.error("WORKHUB_PLACEMENT_CREATE_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Placement could not be created." }, 503);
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

  app.get("/r/:token", clickLimit, async (req, res) => {
    try {
      const token = String(req.params.token || "");
      if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return res.status(404).send("Tracking link not found.");
      const hash = crypto.createHash("sha256").update(token).digest("hex");
      const result = await pool.query(
        "SELECT p.id AS placement_id,p.landing_url,c.id AS campaign_id,c.target_countries,c.traffic_policy,c.traffic_permission_reference,c.start_date,c.end_date,c.status,c.conversion_event,c.reward_per_conversion_kes,c.max_conversions FROM publisher_campaign_placements p JOIN advertiser_campaigns c ON c.id=p.campaign_id JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes JOIN publisher_applications pa ON pa.id=p.publisher_application_id WHERE p.tracking_token_hash=$1 AND p.status='approved' AND pa.status='approved' AND c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)",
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

  app.post("/api/postbacks/advertiser/conversion", postbackLimit, async (req, res) => {
    const secret = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET || "";
    if (secret.length < 32) return json(res, { error: "Advertiser conversion postbacks are not configured." }, 503);
    const signature = String(req.get("x-workhub-signature") || "").replace(/^sha256=/i, "");
    const payload = { eventId: req.body?.eventId, clickReference: req.body?.clickReference, conversionEvent: req.body?.conversionEvent };
    if (![payload.eventId, payload.clickReference, payload.conversionEvent].every(x => typeof x === "string" && x.trim().length >= 3 && x.length <= 200)) return json(res, { error: "Provide eventId, clickReference and conversionEvent." }, 400);
    const canonical = JSON.stringify(payload);
    const expected = crypto.createHmac("sha256", secret).update(canonical).digest("hex");
    const a = Buffer.from(signature, "hex"), b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return json(res, { error: "Invalid postback signature." }, 401);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const click = (await client.query("SELECT cl.*,c.status AS campaign_status,c.conversion_event AS required_event,c.reward_per_conversion_kes,c.max_conversions,c.budget_kes,lc.reserved_budget_kes,c.target_countries,c.start_date,c.end_date,p.status AS placement_status,pa.status AS publisher_status FROM campaign_clicks cl JOIN advertiser_campaigns c ON c.id=cl.campaign_id JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes JOIN publisher_campaign_placements p ON p.id=cl.placement_id JOIN publisher_applications pa ON pa.id=p.publisher_application_id WHERE cl.click_reference=$1 FOR UPDATE OF cl,c", [payload.clickReference])).rows[0];
      if (!click || click.status !== "eligible" || new Date(click.expires_at).getTime() < Date.now()) { await client.query("ROLLBACK"); return json(res, { error: "Unknown, expired or already-used click reference." }, 409); }
      if (click.campaign_status !== "approved" || click.placement_status !== "approved" || click.publisher_status !== "approved") { await client.query("ROLLBACK"); return json(res, { error: "Campaign or placement is no longer eligible." }, 409); }
      if (payload.conversionEvent !== click.required_event) { await client.query("ROLLBACK"); return json(res, { error: "Conversion event does not match the approved campaign." }, 400); }
      const country = String(click.country_code || "");
      if (country && !click.target_countries.includes(country)) { await client.query("ROLLBACK"); return json(res, { error: "Click country is outside the campaign target." }, 400); }
      const totals = await client.query("SELECT count(*)::int AS total,COALESCE(sum(reward_amount_kes),0)::bigint AS reserved FROM campaign_conversions WHERE campaign_id=$1 AND status IN ('pending','confirmed')", [click.campaign_id]);
      if (Number(totals.rows[0].total) >= Number(click.max_conversions) || Number(totals.rows[0].reserved) + Number(click.reward_per_conversion_kes) > Math.min(Number(click.budget_kes),Number(click.reserved_budget_kes))) { await client.query("ROLLBACK"); return json(res, { error: "Campaign conversion cap has been reached." }, 409); }
      const inserted = await client.query("INSERT INTO campaign_conversions(campaign_id,placement_id,click_id,advertiser_event_id,conversion_event,reward_amount_kes) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(campaign_id,advertiser_event_id) DO NOTHING RETURNING id,status", [click.campaign_id, click.placement_id, click.id, payload.eventId, payload.conversionEvent, click.reward_per_conversion_kes]);
      if (!inserted.rowCount) { await client.query("ROLLBACK"); return json(res, { error: "Duplicate advertiser event." }, 409); }
      await client.query("UPDATE campaign_clicks SET status='converted' WHERE id=$1", [click.id]);
      await client.query("INSERT INTO campaign_tracking_audit(action,target_type,target_id,details) VALUES('conversion_pending','campaign_conversion',$1,$2::jsonb)", [inserted.rows[0].id, JSON.stringify({ campaignId: click.campaign_id, placementId: click.placement_id, eventId: payload.eventId })]);
      await client.query("COMMIT");
      return json(res, { received: true, conversion: { id: inserted.rows[0].id, status: "pending" }, message: "Conversion received for validation. No member balance, publisher payable or cash ledger was changed." }, 202);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      if (e.code === "23505") return json(res, { error: "Duplicate advertiser event." }, 409);
      console.error("WORKHUB_CONVERSION_POSTBACK_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Conversion could not be recorded." }, 503);
    } finally { client.release(); }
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
