const crypto = require("crypto");

function normaliseWebsite(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 500) throw Error("Enter a valid website URL.");
  let url;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw); }
  catch { throw Error("Enter a valid website URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw Error("Website must use a public HTTP or HTTPS URL.");
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!host.includes(".") || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.endsWith(".local")) throw Error("Use a public website domain, not a local or IP address.");
  return { websiteUrl: url.origin + url.pathname.replace(/\/$/, ""), domain: host };
}

function makeApiKey() {
  return "whp_" + crypto.randomBytes(32).toString("base64url");
}

function hashApiKey(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

async function ensurePartnerSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_sites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      business_name text NOT NULL,
      website_url text NOT NULL,
      domain text NOT NULL,
      contact_email text NOT NULL,
      description text NOT NULL,
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','approved','rejected','suspended')),
      api_key_prefix text,
      api_key_hash text,
      approved_by uuid REFERENCES members(id) ON DELETE SET NULL,
      approved_at timestamptz,
      rejection_reason text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(domain),
      UNIQUE(api_key_hash)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS partner_sites_owner_created_idx ON partner_sites(owner_member_id,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS partner_sites_status_created_idx ON partner_sites(status,created_at DESC)");
}

function registerPartners(app, { pool, auth, admin, json }) {
  // Website owners apply using their existing verified WORKHUB account.
  app.post("/api/partners/apply", auth, async (req, res) => {
    try {
      const businessName = String(req.body.businessName || "").trim();
      const contactEmail = String(req.body.contactEmail || "").trim().toLowerCase();
      const description = String(req.body.description || "").trim();
      const { websiteUrl, domain } = normaliseWebsite(req.body.websiteUrl);
      if (businessName.length < 2 || businessName.length > 120) throw Error("Business name must contain 2–120 characters.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) || contactEmail.length > 254) throw Error("Enter a valid business contact email.");
      if (description.length < 30 || description.length > 2000) throw Error("Describe your website and audience in 30–2,000 characters.");
      const existing = await pool.query("SELECT id,status FROM partner_sites WHERE domain=$1", [domain]);
      if (existing.rowCount) throw Error("An application for this website domain already exists. Contact WORKHUB support if you manage it.");
      const result = await pool.query(
        "INSERT INTO partner_sites(owner_member_id,business_name,website_url,domain,contact_email,description) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,business_name,website_url,domain,status,created_at",
        [req.user.id,businessName,websiteUrl,domain,contactEmail,description]
      );
      return json(res,{message:"Website application received. WORKHUB will review the website before issuing integration credentials.",partner:result.rows[0]},201);
    } catch (error) {
      return json(res,{error:error.code === "23505" ? "This website domain has already been registered." : error.message},400);
    }
  });

  app.get("/api/partners/mine", auth, async (req, res) => {
    const result = await pool.query(
      "SELECT id,business_name,website_url,domain,contact_email,description,status,api_key_prefix,approved_at,rejection_reason,created_at,updated_at FROM partner_sites WHERE owner_member_id=$1 ORDER BY created_at DESC",
      [req.user.id]
    );
    return json(res,{partners:result.rows});
  });

  app.get("/api/admin/partners", auth, admin, async (req, res) => {
    const result = await pool.query(
      "SELECT p.id,p.business_name,p.website_url,p.domain,p.contact_email,p.description,p.status,p.api_key_prefix,p.approved_at,p.rejection_reason,p.created_at,m.full_name AS owner_name,m.email AS owner_email FROM partner_sites p JOIN members m ON m.id=p.owner_member_id ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END,p.created_at DESC LIMIT 200"
    );
    return json(res,{partners:result.rows});
  });

  app.post("/api/admin/partners/:id/decision", auth, admin, async (req, res) => {
    try {
      const decision = String(req.body.decision || "");
      const reason = String(req.body.reason || "").trim();
      if (!["approve","reject","suspend"].includes(decision)) throw Error("Choose approve, reject or suspend.");
      if (decision === "reject" && reason.length < 15) throw Error("Provide a clear rejection reason of at least 15 characters.");
      const result = await pool.query("SELECT * FROM partner_sites WHERE id=$1 FOR UPDATE", [req.params.id]);
      const partner = result.rows[0];
      if (!partner) throw Error("Partner website not found.");
      if (decision === "approve") {
        if (partner.status !== "pending") throw Error("Only pending applications can be approved.");
        const apiKey = makeApiKey();
        const updated = await pool.query(
          "UPDATE partner_sites SET status='approved',api_key_prefix=$1,api_key_hash=$2,approved_by=$3,approved_at=now(),rejection_reason=NULL,updated_at=now() WHERE id=$4 RETURNING id,business_name,domain,status,api_key_prefix,approved_at",
          [apiKey.slice(0,12),hashApiKey(apiKey),req.user.id,partner.id]
        );
        await pool.query(
          "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'partner_website_approved','partner_site',$2,$3::jsonb)",
          [req.user.id,partner.id,JSON.stringify({domain:partner.domain})]
        );
        return json(res,{message:"Website approved. Copy the integration key now; it is shown only once.",partner:updated.rows[0],integrationKey:apiKey});
      }
      if (decision === "reject" && partner.status !== "pending") throw Error("Only pending applications can be rejected.");
      const status = decision === "suspend" ? "suspended" : "rejected";
      await pool.query("UPDATE partner_sites SET status=$1,rejection_reason=$2,api_key_hash=CASE WHEN $1='suspended' THEN NULL ELSE api_key_hash END,updated_at=now() WHERE id=$3",[status,reason || "Suspended by WORKHUB administration.",partner.id]);
      await pool.query(
        "INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'partner_site',$3,$4::jsonb)",
        [req.user.id,"partner_website_"+status,partner.id,JSON.stringify({domain:partner.domain,reason})]
      );
      return json(res,{message:status === "suspended" ? "Partner website suspended." : "Partner application rejected."});
    } catch (error) {
      return json(res,{error:error.message},400);
    }
  });
}

module.exports = { ensurePartnerSchema, registerPartners };
