"use strict";

const {
  OUTREACH_STATUSES,
  validateOutreachDraft,
  outreachDeduplicationKey,
  transitionOutreachStatus
} = require("./partnership-outreach-policy");

function founderOnly(req, res, next) {
  const ownerEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const signedInEmail = String(req.user?.email || "").trim().toLowerCase();
  if (!ownerEmail || !signedInEmail || signedInEmail !== ownerEmail) {
    return res.status(403).set("Cache-Control", "no-store").json({ error: "Founder-only access." });
  }
  return next();
}

async function ensurePartnershipOutreachSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workhub_partnership_outreach (
      id uuid PRIMARY KEY,
      organization_name text NOT NULL,
      organization_website text NOT NULL,
      country text NOT NULL DEFAULT '',
      category text NOT NULL,
      contact_name text NOT NULL DEFAULT '',
      contact_email text NOT NULL,
      source_url text NOT NULL,
      subject text NOT NULL,
      body text NOT NULL,
      status text NOT NULL DEFAULT 'draft_ready'
        CHECK (status IN ('researched','draft_ready','reviewed','sent_by_founder','replied','follow_up_draft_ready','closed','do_not_contact')),
      deduplication_key text NOT NULL UNIQUE,
      founder_member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      last_updated_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS workhub_partnership_outreach_status_idx ON workhub_partnership_outreach(status, updated_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workhub_partnership_outreach_events (
      id uuid PRIMARY KEY,
      outreach_id uuid NOT NULL REFERENCES workhub_partnership_outreach(id) ON DELETE CASCADE,
      actor_member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      event_type text NOT NULL CHECK (event_type IN ('created','status_changed')),
      previous_status text,
      next_status text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS workhub_partnership_outreach_events_idx ON workhub_partnership_outreach_events(outreach_id, created_at DESC)");
}

function registerPartnershipOutreach(app, { pool, auth, admin, json, tx }) {
  const guard = [auth, admin, founderOnly];

  app.get("/api/owner/partnership-outreach", ...guard, async (req, res) => {
    try {
      const result = await pool.query(
        "SELECT id,organization_name,organization_website,country,category,contact_name,contact_email,source_url,subject,body,status,created_at,updated_at FROM workhub_partnership_outreach ORDER BY updated_at DESC LIMIT 100"
      );
      return json(res, { records: result.rows, statuses: OUTREACH_STATUSES });
    } catch (error) {
      console.error("WORKHUB_PARTNERSHIP_OUTREACH_LIST_FAILED", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Partnership records are temporarily unavailable." }, 503);
    }
  });

  app.post("/api/owner/partnership-outreach", ...guard, async (req, res) => {
    try {
      const draft = validateOutreachDraft(req.body || {});
      const deduplicationKey = outreachDeduplicationKey(draft);
      const id = require("crypto").randomUUID();
      await tx(async db => {
        await db.query(
          "INSERT INTO workhub_partnership_outreach(id,organization_name,organization_website,country,category,contact_name,contact_email,source_url,subject,body,status,deduplication_key,founder_member_id,last_updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)",
          [id,draft.organizationName,draft.organizationWebsite,draft.country,draft.category,draft.contactName,draft.contactEmail,draft.sourceUrl,draft.subject,draft.body,draft.status,deduplicationKey,req.user.id]
        );
        await db.query(
          "INSERT INTO workhub_partnership_outreach_events(id,outreach_id,actor_member_id,event_type,next_status) VALUES($1,$2,$3,'created',$4)",
          [require("crypto").randomUUID(),id,req.user.id,draft.status]
        );
      });
      return json(res, { message: "Partnership draft saved. No message was sent.", id, status: draft.status }, 201);
    } catch (error) {
      if (error.code === "23505") return json(res, { error: "A matching partnership draft already exists. Review the existing record instead of creating a duplicate." }, 409);
      return json(res, { error: error.message || "The partnership draft could not be saved." }, 400);
    }
  });

  app.patch("/api/owner/partnership-outreach/:id/status", ...guard, async (req, res) => {
    try {
      const nextStatus = String(req.body?.status || "");
      let previousStatus;
      await tx(async db => {
        const current = await db.query("SELECT id,status FROM workhub_partnership_outreach WHERE id=$1 FOR UPDATE", [req.params.id]);
        if (!current.rowCount) throw new Error("Partnership record not found.");
        previousStatus = current.rows[0].status;
        const status = transitionOutreachStatus(previousStatus, nextStatus, {
          role: "founder",
          confirmedByFounder: req.body?.confirmedByFounder === true
        });
        await db.query(
          "UPDATE workhub_partnership_outreach SET status=$1,last_updated_by=$2,updated_at=now() WHERE id=$3",
          [status,req.user.id,req.params.id]
        );
        await db.query(
          "INSERT INTO workhub_partnership_outreach_events(id,outreach_id,actor_member_id,event_type,previous_status,next_status) VALUES($1,$2,$3,'status_changed',$4,$5)",
          [require("crypto").randomUUID(),req.params.id,req.user.id,previousStatus,status]
        );
      });
      return json(res, { message: "Partnership status updated.", previousStatus, status: nextStatus });
    } catch (error) {
      return json(res, { error: error.message || "The partnership status could not be updated." }, 400);
    }
  });

  app.get("/api/owner/partnership-outreach/:id/events", ...guard, async (req, res) => {
    try {
      const result = await pool.query(
        "SELECT event_type,previous_status,next_status,created_at FROM workhub_partnership_outreach_events WHERE outreach_id=$1 ORDER BY created_at DESC LIMIT 100",
        [req.params.id]
      );
      return json(res, { events: result.rows });
    } catch (error) {
      console.error("WORKHUB_PARTNERSHIP_OUTREACH_EVENTS_FAILED", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Partnership history is temporarily unavailable." }, 503);
    }
  });
}

module.exports = { founderOnly, ensurePartnershipOutreachSchema, registerPartnershipOutreach };
