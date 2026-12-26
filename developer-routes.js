const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

async function ensureDeveloperSandboxSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS advertiser_sandbox_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      advertiser_request_id uuid NOT NULL REFERENCES advertiser_campaign_requests(id) ON DELETE RESTRICT,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      event_id text NOT NULL,
      click_reference_hash text NOT NULL,
      conversion_event text NOT NULL,
      result text NOT NULL DEFAULT 'accepted' CHECK (result IN ('accepted')),
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(advertiser_request_id, event_id)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_sandbox_events_member_created_idx ON advertiser_sandbox_events(member_id,created_at DESC)");
}

function registerDeveloperSandbox(app, { pool, auth, partnerAuth=auth, json }) {
  const testLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  const sameOrigin = req => {
    const origin = String(req.get("origin") || "");
    const host = String(req.get("host") || "");
    try { const parsed = new URL(origin); return parsed.protocol === "https:" && parsed.host === host; }
    catch { return false; }
  };
  const advertiserRequest = async memberId => {
    const result = await pool.query(
      "SELECT id,request_reference,business_name,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",
      [memberId]
    );
    return result.rows[0] || null;
  };

  app.get("/api/my/developer/sandbox", partnerAuth, async (req, res) => {
    try {
      const request = await advertiserRequest(req.user.id);
      if (!request) return json(res, { error: "Link an advertiser request to this account before using the sandbox." }, 404);
      if (request.status !== "approved") return json(res, { error: "The developer sandbox is available after advertiser application approval.", applicationStatus: request.status }, 403);
      const events = await pool.query(
        "SELECT event_id,conversion_event,result,created_at FROM advertiser_sandbox_events WHERE advertiser_request_id=$1 AND member_id=$2 ORDER BY created_at DESC LIMIT 20",
        [request.id, req.user.id]
      );
      return json(res, {
        sandbox: { enabled: true, isolated: true, applicationReference: request.request_reference, businessName: request.business_name },
        events: events.rows,
        notice: "Sandbox events are synthetic test records. They do not enter production attribution, campaign reporting, funding, member balances or settlements."
      });
    } catch (e) {
      console.error("WORKHUB_DEVELOPER_SANDBOX_READ_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Developer sandbox is temporarily unavailable." }, 503);
    }
  });

  app.post("/api/my/developer/sandbox/callback-test", partnerAuth, testLimit, async (req, res) => {
    if (!sameOrigin(req)) return json(res, { error: "Request origin could not be verified." }, 403);
    const body = req.body || {};
    const payload = {
      eventId: body.eventId,
      clickReference: body.clickReference,
      conversionEvent: body.conversionEvent
    };
    const secret = typeof body.testSecret === "string" ? body.testSecret : "";
    const signature = String(body.signature || "").replace(/^sha256=/i, "");
    if (![payload.eventId, payload.clickReference, payload.conversionEvent].every(x => typeof x === "string" && x.trim().length >= 3 && x.length <= 200)) {
      return json(res, { error: "Provide eventId, clickReference and conversionEvent as strings between 3 and 200 characters." }, 400);
    }
    if (!/^sbx_[A-Za-z0-9_-]{12,80}$/.test(payload.eventId) || !/^WH-SBX-[A-Za-z0-9_-]{12,100}$/.test(payload.clickReference)) {
      return json(res, { error: "Use a synthetic sandbox event ID beginning sbx_ and click reference beginning WH-SBX-. Production click references are not accepted." }, 400);
    }
    if (!/^[A-Za-z0-9._~+_\/-]{32,256}$/.test(secret)) return json(res, { error: "The temporary sandbox signing secret must be 32–256 permitted characters." }, 400);
    if (!/^[a-f0-9]{64}$/i.test(signature)) return json(res, { error: "Provide a 64-character hexadecimal HMAC-SHA256 signature." }, 400);
    const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(payload)).digest();
    const received = Buffer.from(signature, "hex");
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return json(res, { error: "Signature validation failed. Check the secret, payload values and exact field order." }, 401);

    try {
      const request = await advertiserRequest(req.user.id);
      if (!request) return json(res, { error: "Link an advertiser request to this account before using the sandbox." }, 404);
      if (request.status !== "approved") return json(res, { error: "The developer sandbox is available after advertiser application approval.", applicationStatus: request.status }, 403);
      const clickHash = crypto.createHash("sha256").update(payload.clickReference).digest("hex");
      const inserted = await pool.query(
        "INSERT INTO advertiser_sandbox_events(advertiser_request_id,member_id,event_id,click_reference_hash,conversion_event) VALUES($1,$2,$3,$4,$5) ON CONFLICT(advertiser_request_id,event_id) DO NOTHING RETURNING event_id,conversion_event,result,created_at",
        [request.id, req.user.id, payload.eventId, clickHash, payload.conversionEvent]
      );
      if (!inserted.rowCount) return json(res, { error: "Duplicate sandbox event ID. Use a new event ID for each test." }, 409);
      return json(res, {
        received: true,
        environment: "sandbox",
        event: inserted.rows[0],
        signatureValid: true,
        productionDataChanged: false,
        message: "Sandbox callback accepted. No production click, conversion, campaign, funding, member balance, publisher payable or settlement record was changed."
      }, 202);
    } catch (e) {
      console.error("WORKHUB_DEVELOPER_SANDBOX_TEST_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "Sandbox callback test could not be recorded." }, 503);
    }
  });
}

module.exports = { ensureDeveloperSandboxSchema, registerDeveloperSandbox };
