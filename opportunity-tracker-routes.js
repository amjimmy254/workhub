const ALLOWED_STATUSES = new Set(["saved","preparing","applied","interview","offer","rejected","withdrawn","closed"]);
const MAX_NOTES = 4000;
function safeHttpUrl(value) {
  try { const u = new URL(String(value || "")); return ["https:","http:"].includes(u.protocol) && !u.username && !u.password ? u.toString() : null; }
  catch { return null; }
}
function isValidDateOnly(value) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === value;
}
function validateTrackerInput(input = {}) {
  const title = String(input.title || "").trim().slice(0,180);
  const organisation = String(input.organisation || "").trim().slice(0,180);
  const status = String(input.status || "saved").trim();
  const sourceUrl = safeHttpUrl(input.sourceUrl);
  const applicationUrl = input.applicationUrl ? safeHttpUrl(input.applicationUrl) : null;
  const notes = String(input.notes || "").trim().slice(0,MAX_NOTES);
  const deadline = input.deadline ? String(input.deadline).trim() : null;
  if (title.length < 3 || organisation.length < 2) throw new Error("Enter the opportunity title and organisation.");
  if (!ALLOWED_STATUSES.has(status)) throw new Error("Choose a valid application status.");
  if (!sourceUrl || (input.applicationUrl && !applicationUrl)) throw new Error("Use valid HTTP or HTTPS source and application links.");
  if (deadline && !isValidDateOnly(deadline)) throw new Error("Enter a valid deadline date.");
  return { title, organisation, status, sourceUrl, applicationUrl, notes, deadline };
}
async function ensureOpportunityTrackerSchema(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS member_opportunity_tracker (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    title text NOT NULL,
    organisation text NOT NULL,
    status text NOT NULL DEFAULT 'saved' CHECK(status IN ('saved','preparing','applied','interview','offer','rejected','withdrawn','closed')),
    source_url text NOT NULL,
    application_url text,
    deadline date,
    applied_at timestamptz,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query("CREATE INDEX IF NOT EXISTS member_opportunity_tracker_member_idx ON member_opportunity_tracker(member_id,updated_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS member_opportunity_tracker_deadline_idx ON member_opportunity_tracker(member_id,deadline) WHERE deadline IS NOT NULL AND status NOT IN ('rejected','withdrawn','closed')");
}
function registerOpportunityTracker(app, { pool, auth, admin, json }) {
  app.get("/api/opportunity-tracker", auth, async (req,res) => {
    try {
      const r = await pool.query("SELECT id,title,organisation,status,source_url,application_url,deadline,applied_at,notes,created_at,updated_at FROM member_opportunity_tracker WHERE member_id=$1 ORDER BY CASE WHEN deadline IS NULL THEN 1 ELSE 0 END,deadline ASC,updated_at DESC LIMIT 250",[req.user.id]);
      return json(res,{opportunities:r.rows});
    } catch (e) { return json(res,{error:"Your opportunity tracker is temporarily unavailable."},503); }
  });
  app.post("/api/opportunity-tracker", auth, async (req,res) => {
    try {
      const v=validateTrackerInput(req.body);
      const r=await pool.query("INSERT INTO member_opportunity_tracker(member_id,title,organisation,status,source_url,application_url,deadline,applied_at,notes) VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $4 IN ('applied','interview','offer') THEN now() ELSE NULL END,$8) RETURNING id,title,organisation,status,source_url,application_url,deadline,applied_at,notes,created_at,updated_at",[req.user.id,v.title,v.organisation,v.status,v.sourceUrl,v.applicationUrl,v.deadline,v.notes]);
      return json(res,{opportunity:r.rows[0]},201);
    } catch(e) { return json(res,{error:e.message||"Could not save opportunity."},400); }
  });
  app.patch("/api/opportunity-tracker/:id", auth, async (req,res) => {
    try {
      const v=validateTrackerInput(req.body);
      const r=await pool.query("UPDATE member_opportunity_tracker SET title=$1,organisation=$2,status=$3,source_url=$4,application_url=$5,deadline=$6,applied_at=CASE WHEN $3 IN ('applied','interview','offer') THEN COALESCE(applied_at,now()) ELSE applied_at END,notes=$7,updated_at=now() WHERE id=$8 AND member_id=$9 RETURNING id,title,organisation,status,source_url,application_url,deadline,applied_at,notes,created_at,updated_at",[v.title,v.organisation,v.status,v.sourceUrl,v.applicationUrl,v.deadline,v.notes,req.params.id,req.user.id]);
      if(!r.rowCount)return json(res,{error:"Opportunity not found in your tracker."},404);
      return json(res,{opportunity:r.rows[0]});
    } catch(e) { return json(res,{error:e.message||"Could not update opportunity."},400); }
  });
  app.delete("/api/opportunity-tracker/:id", auth, async (req,res) => {
    const r=await pool.query("DELETE FROM member_opportunity_tracker WHERE id=$1 AND member_id=$2",[req.params.id,req.user.id]);
    if(!r.rowCount)return json(res,{error:"Opportunity not found in your tracker."},404);
    return json(res,{message:"Opportunity removed from your tracker."});
  });
  app.get("/api/admin/opportunity-tracker/summary", auth, admin, async (req,res) => {
    const r=await pool.query("SELECT status,count(*)::int AS total FROM member_opportunity_tracker GROUP BY status ORDER BY status");
    return json(res,{statuses:r.rows,privacy:"Aggregate counts only; member notes and personal application records are not exposed."});
  });
}
module.exports={ALLOWED_STATUSES,validateTrackerInput,ensureOpportunityTrackerSchema,registerOpportunityTracker};
