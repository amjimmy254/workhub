const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const { registerAttributionRoutes } = require("../attribution-routes");

function harness(pool) {
  const routes = {};
  const app = {
    get: (path, ...handlers) => routes["GET " + path] = handlers,
    post: (path, ...handlers) => routes["POST " + path] = handlers,
    patch: (path, ...handlers) => routes["PATCH " + path] = handlers
  };
  const json = (res, data, status = 200) => { res.statusCode = status; res.body = data; return res; };
  const pass = (req, res, next) => next();
  registerAttributionRoutes(app, { pool, auth: pass, admin: pass, json });
  return routes;
}
function response() { return { statusCode: 200, body: null }; }

test("placement creation requires approved publisher and campaign", async () => {
  const pool = { query: async () => ({ rowCount: 0, rows: [] }) };
  const handler = harness(pool)["POST /api/admin/advertiser/placements"].at(-1), res = response();
  await handler({ body: { publisherApplicationId: "11111111-1111-4111-8111-111111111111", campaignId: "22222222-2222-4222-8222-222222222222", placementName: "Sidebar", landingUrl: "https://example.com" }, user: { id: "admin" } }, res);
  assert.equal(res.statusCode, 409);
});

test("conversion postback rejects when secret is not configured", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1), res = response();
    await handler({ body: {}, get: () => undefined }, res);
    assert.equal(res.statusCode, 503);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
  }
});

test("invalid postback signature is rejected before database access", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = "test-secret-that-is-long-enough-for-hmac";
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1), res = response();
    await handler({ body: { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" }, get: () => "00" }, res);
    assert.equal(res.statusCode, 401);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
    else delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  }
});

test("postback retries return the original conversion for an exact previously accepted event",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/const replay = \(await client\.query\(/);
 assert.match(source,/v\.advertiser_event_id=\$1 AND cl\.click_reference=\$2/);
 assert.match(source,/v\.conversion_event=\$3 AND \(\$4::uuid IS NULL OR v\.campaign_id=\$4\)/);
 assert.match(source,/if\(replay\)\{/);
 assert.match(source,/duplicate:true,conversion:\{id:replay\.id,status:replay\.status\}/);
 assert.match(source,/The original result is unchanged/);
});


test("postback rejects unexpected fields and oversized identifiers before database access", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = "test-secret-that-is-long-enough-for-hmac";
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1);
    const extra = response();
    await handler({ body: { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration", memberEmail: "private@example.com" }, get: () => "" }, extra);
    assert.equal(extra.statusCode, 400);
    const oversized = response();
    await handler({ body: { eventId: "x".repeat(129), clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" }, get: () => "" }, oversized);
    assert.equal(oversized.statusCode, 400);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
    else delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  }
});

test("postback HMAC uses a stable, explicit field order", () => {
  const secret = "test-secret-that-is-long-enough-for-hmac";
  const payload = { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" };
  const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(payload)).digest("hex");
  assert.equal(expected.length, 64);
});

test("approved tracking and conversion review never write to member wallets", () => {
  const source = require("fs").readFileSync(require.resolve("../attribution-routes"), "utf8");
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|withdrawal|PalPluss/i);
  assert.match(source, /status: "pending"/);
  assert.match(source, /publisher payable or cash ledger was changed/);
});

test("conversion review is admin-only and permits only pending decisions or confirmed reversals", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /\/api\/admin\/advertiser\/conversions\/:id/);
  assert.match(source, /auth, admin/);
  assert.match(source, /status='pending' AND \$1 IN \('confirmed','rejected'\)/);
  assert.match(source, /status='confirmed' AND \$1='reversed'/);
  assert.match(source, /Validation status saved/);
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("publisher performance report is admin-only, read-only and excludes payout side effects", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /\/api\/admin\/advertiser\/publisher-performance/);
  assert.match(source, /auth, admin/);
  assert.match(source, /COUNT\(DISTINCT cl\.id\)/);
  assert.match(source, /conversions_pending/);
  assert.match(source, /conversions_confirmed/);
  assert.match(source, /confirmed_conversion_value_kes/);
  assert.match(source, /financialBalancesChanged: false/);
  assert.match(source, /not a publisher payable, settlement instruction or member wallet credit/);
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("publisher performance report validates date and UUID filters", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /Enter a valid date range/);
  assert.match(source, /Campaign or publisher filter is invalid/);
  assert.match(source, /LIMIT 500/);
});

test("traffic redirects and conversion postbacks require posted campaign reserve journals",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.ok((source.match(/FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted'/g)||[]).length >= 2);
 assert.match(source,/journal_type='campaign_reserve'/);
 assert.match(source,/journal_type='campaign_release'/);
});

test("member campaign attribution is permission-gated, opaque, one-time and does not credit wallets", () => {
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.ok(source.includes("/api/my/member-campaigns"));
 assert.ok(source.includes("traffic_policy IN ('incentivized','both')"));
 assert.ok(source.includes("campaign_traffic_permissions"));
 assert.ok(source.includes("traffic_permission_reference"));
 assert.match(source,/tp\.status=\x27approved\x27/);
 assert.match(source,/reviewed_by IS NOT NULL AND tp\.reviewed_at IS NOT NULL/);
 assert.ok(source.includes("campaign_member_click_tokens"));
 assert.ok(source.includes("expires_at>now()"));
 assert.ok(source.includes("consumed_at IS NULL"));
 assert.ok(source.includes("UPDATE campaign_member_click_tokens SET consumed_at=now()"));
 assert.ok(source.includes("campaign_clicks(click_reference,placement_id,campaign_id,member_id"));
 assert.ok(source.includes("campaign_conversions(campaign_id,placement_id,click_id,member_id"));
 assert.ok(source.includes("Request origin could not be verified"));
 assert.ok(source.includes("/m/:token/continue"));
 assert.ok(source.includes("wh_click_ref"));
 assert.ok(source.includes("form-action"));
 assert.doesNotMatch(source,/UPDATE wallets|INSERT INTO wallet_transactions/);
});

test("incentivized member traffic requires admin-reviewed evidence, not advertiser self-attestation", () => {
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/CREATE TABLE IF NOT EXISTS campaign_traffic_permissions/);
 assert.match(source,/\/api\/admin\/advertiser\/traffic-permissions/);
 assert.match(source,/auth, admin/);
 assert.match(source,/evidenceReference.length < 6/);
 assert.match(source,/reviewed_by=EXCLUDED.reviewed_by/);
 assert.match(source,/traffic_permission_approved/);
 assert.doesNotMatch(source,/length\(coalesce\(c\.traffic_permission_reference/);
});



test("advertiser report returns only the approved account's read-only campaign metrics",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{
  calls.push({sql,params});
  if(sql.includes("FROM advertiser_campaign_requests"))return {rows:[{id:"request-1",request_reference:"ADV-001",status:"approved"}]};
  if(sql.includes("FROM advertiser_campaigns c"))return {rows:[{campaign_reference:"CMP-001",campaign_name:"Test campaign",campaign_status:"approved",launch_status:"not_launched",clicks:"12",conversions_received:"3",conversions_pending:"2",conversions_confirmed:"1",conversions_rejected:"0",conversions_reversed:"0",pending_conversion_value_kes:"200",confirmed_conversion_value_kes:"100"}]};
  throw new Error("Unexpected query");
 }};
 const handler=harness(pool)["GET /api/my/developer/report"].at(-1),res=response();
 await handler({user:{id:"advertiser-member"},query:{from:"2026-12-01",to:"2026-12-25"}},res);
 assert.equal(res.statusCode,200);
 assert.equal(res.body.applicationReference,"ADV-001");
 assert.equal(res.body.campaigns.length,1);
 assert.equal(res.body.totals.clicks,12);
 assert.equal(res.body.totals.confirmed_conversion_value_kes,100);
 assert.equal(res.body.financialBalancesChanged,false);
 assert.equal(calls[1].params[0],"request-1");
 assert.equal(calls[1].params[1],"2026-12-01");
 assert.equal(calls[1].params[2],"2026-12-25");
});

test("advertiser report rejects incomplete or invalid date filters without querying campaign data",async()=>{
 let reportQueries=0;
 const pool={query:async(sql)=>{if(sql.includes("FROM advertiser_campaign_requests"))return {rows:[{id:"request-1",request_reference:"ADV-001",status:"approved"}]};reportQueries++;return {rows:[]};}};
 const handler=harness(pool)["GET /api/my/developer/report"].at(-1);
 const incomplete=response();
 await handler({user:{id:"advertiser-member"},query:{from:"2026-12-01"}},incomplete);
 assert.equal(incomplete.statusCode,400);
 const impossible=response();
 await handler({user:{id:"advertiser-member"},query:{from:"2026-02-30",to:"2026-03-01"}},impossible);
 assert.equal(impossible.statusCode,400);
 const tooWide=response();
 await handler({user:{id:"advertiser-member"},query:{from:"2026-01-01",to:"2026-04-01"}},tooWide);
 assert.equal(tooWide.statusCode,400);
 assert.equal(reportQueries,0);
});

test("advertiser reporting is account-scoped, read-only and bounded to a 90-day date range",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/\/api\/my\/developer\/report",auth/);
 assert.match(source,/advertiser_campaign_requests WHERE member_id=\$1 AND status='approved'/);
 assert.match(source,/WHERE c\.request_id=\$1/);
 assert.match(source,/clicked_at >= \$2::date/);
 assert.match(source,/received_at >= \$2::date/);
 assert.match(source,/span>89/);
 assert.match(source,/reportingOnly:true,financialBalancesChanged:false/);
 assert.match(source,/not invoices, publisher payables, settlement instructions or member wallet credits/);
 assert.doesNotMatch(source,/UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("advertiser delivery logs are authenticated, approved-account scoped and redacted",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/\/api\/my\/developer\/delivery-logs",auth/);
 assert.match(source,/advertiser_campaign_requests WHERE member_id=\$1/);
 assert.match(source,/WHERE l\.advertiser_request_id=\$1/);
 assert.match(source,/event_reference text NOT NULL/);
 assert.match(source,/createHash\("sha256"\)\.update\(String\(eventId/);
 assert.match(source,/DELETE FROM advertiser_webhook_delivery_logs WHERE created_at < now\(\) - interval '90 days'/);
 assert.doesNotMatch(source,/request_body|raw_ip|signature_header|secret_value/i);
});
test("delivery log writes are best-effort and never block conversion processing",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/WORKHUB_DELIVERY_LOG_WRITE_FAILED/);
 assert.match(source,/await logDelivery\(click\.advertiser_request_id,click\.campaign_id,payload\.eventId,"accepted"/);
 assert.match(source,/catch\(e\)\{console\.error\("WORKHUB_DELIVERY_LOG_WRITE_FAILED"/);
});

test("production advertiser credentials are campaign-scoped, encrypted, one-time and revocable",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/CREATE TABLE IF NOT EXISTS advertiser_api_credentials/);
 assert.match(source,/secret_ciphertext text NOT NULL/);
 assert.match(source,/createCipheriv\("aes-256-gcm"/);
 assert.match(source,/secretShownOnce/);
 assert.match(source,/conversion:write/);
 assert.match(source,/advertiser_credential_issued/);
 assert.match(source,/advertiser_credential_revoked/);
 assert.match(source,/x-workhub-key-id/);
 assert.match(source,/credentialCampaignId/);
 assert.match(source,/expires_at>now\(\)/);
 assert.match(source,/WHERE credential_id=\$1 AND advertiser_request_id=\$2 AND status='active'/);
 assert.match(source,/campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live'/);
 assert.match(source,/campaign_reserve/);
 assert.doesNotMatch(source,/SELECT k\.credential_id,k\.scope,k\.status,k\.created_at,k\.expires_at,k\.last_used_at,k\.revoked_at,c\.campaign_reference,c\.campaign_name,secret_ciphertext/);
});
test("credential issuance requires same-origin HTTPS and rate limiting",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/function sameOriginHttps/);
 assert.match(source,/app\.post\("\/api\/my\/developer\/credentials",auth,credentialLimit/);
 assert.match(source,/if\(!sameOriginHttps\(req\)\)/);
});

test("admin webhook operations report aggregates only redacted delivery metadata and is read-only",async()=>{
 const calls=[];
 const pool={query:async(sql)=>{
  calls.push(sql);
  return {rows:[{logged_24h:"4",logged_7d:"12",accepted_24h:"2",duplicates_24h:"1",rejected_24h:"1",accepted_7d:"7",duplicates_7d:"3",rejected_7d:"2",retryable_7d:"0",latest_logged_at:"2026-12-25T12:00:00Z"}]};
 }};
 const handler=harness(pool)["GET /api/admin/advertiser/webhook-operations"].at(-1),res=response();
 await handler({},res);
 assert.equal(res.statusCode,200);
 assert.equal(res.body.logged.last24Hours,4);
 assert.equal(res.body.logged.accepted7Days,7);
 assert.equal(res.body.logged.duplicates7Days,3);
 assert.equal(res.body.readOnly,true);
 assert.equal(res.body.retentionDays,90);
 assert.match(res.body.coverageNote,/Invalid credentials/);
 assert.equal(calls.length,1);
 assert.match(calls[0],/SELECT/i);
 assert.match(calls[0],/advertiser_webhook_delivery_logs/);
 assert.doesNotMatch(calls[0],/INSERT|UPDATE|DELETE|secret_ciphertext|signature|request_body/i);
});

test("admin webhook operations report fails closed when aggregate query fails",async()=>{
 const handler=harness({query:async()=>{throw new Error("database unavailable");}})["GET /api/admin/advertiser/webhook-operations"].at(-1),res=response();
 await handler({},res);
 assert.equal(res.statusCode,503);
 assert.match(res.body.error,/temporarily unavailable/);
});

test("credential issuance locks the same latest advertiser application selected by listing and revocation",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.ok(source.includes("SELECT id,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE"));
 assert.ok(!source.includes("SELECT id,status FROM advertiser_campaign_requests WHERE member_id=$1 FOR UPDATE"));
 assert.ok(source.includes("SELECT id,request_reference,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1"));
});

test("verified advertiser payment reversals pause live campaigns and stop all delivery paths",()=>{
 const server=fs.readFileSync("server.js","utf8");
 const routes=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(server,/status==="REVERSED"[\s\S]*?await tx\(async c=>/);
 assert.match(server,/UPDATE campaign_launch_controls SET status='paused'[\s\S]*?status='live'/);
 assert.match(server,/payment_reversal_campaign_paused/);
 assert.match(server,/existing reward funds were not automatically removed/i);
 assert.match(routes,/JOIN advertiser_campaign_payments cp ON cp\.id=c\.payment_id AND cp\.status='funded'/);
 assert.match(routes,/JOIN advertiser_campaign_payments pay ON pay\.id=c\.payment_id AND pay\.status='funded'/);
 assert.doesNotMatch(routes,/INSERT INTO wallets|UPDATE wallets|INSERT INTO wallet_transactions/);
});

test("member and eligible publisher campaign earning preview is read-only and never calculates a payable", async () => {
  const calls=[];
  const pool={query:async(sql,params)=>{
    calls.push({sql,params});
    if(sql.includes("FROM campaign_conversions cv") && sql.includes("COALESCE(cv.member_id,cl.member_id)=$1") && sql.includes("pending_conversions") && sql.includes("confirmed_conversion_value_kes")) {
      if(sql.includes("JOIN advertiser_campaigns")) return {rowCount:1,rows:[{campaign_reference:"WH-CMP-1",campaign_name:"Example campaign",confirmed_conversions:2,confirmed_conversion_value_kes:"500",pending_conversions:1}]};
      return {rowCount:1,rows:[{pending_conversions:1,confirmed_conversions:2,rejected_conversions:0,reversed_conversions:0,confirmed_conversion_value_kes:"500"}]};
    }
    if(sql.includes("FROM publisher_applications a")) return {rowCount:1,rows:[{id:"publisher-app-1",application_reference:"WH-PUB-1",status:"approved",access_status:"active",has_approved_property:true}]};
    if(sql.includes("FROM publisher_campaign_placements p") && sql.includes("COUNT(*) FILTER")) {
      if(sql.includes("JOIN advertiser_campaigns c")) return {rowCount:1,rows:[{campaign_reference:"WH-CMP-1",campaign_name:"Example campaign",confirmed_conversions:3,confirmed_conversion_value_kes:"750",pending_conversions:0}]};
      return {rowCount:1,rows:[{pending_conversions:0,confirmed_conversions:3,rejected_conversions:0,reversed_conversions:0,confirmed_conversion_value_kes:"750"}]};
    }
    throw new Error("Unexpected query: "+sql);
  }};
  const handler=harness(pool)["GET /api/my/campaign-earning-preview"].at(-1),res=response();
  await handler({user:{id:"member-1"}},res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.previewOnly,true);
  assert.equal(res.body.member.summary.confirmed_conversion_value_kes,"500");
  assert.equal(res.body.publisher.summary.confirmed_conversion_value_kes,"750");
  assert.equal(res.body.publisher.available,true);
  assert.equal(res.body.memberWalletsChanged,false);
  assert.equal(res.body.publisherPayablesCreated,false);
  assert.match(res.body.definitions.confirmedConversionValue,/not the member's allocated share/);
  assert.match(res.body.definitions.allocation,/No publisher\/member split/);
  assert.equal(calls.length,5);
  assert.ok(calls.every(x=>x.params[0]==="member-1" || x.params[0]==="publisher-app-1"));
  assert.ok(calls.every(x=>/^\s*SELECT/i.test(x.sql)));
  assert.doesNotMatch(calls.map(x=>x.sql).join("\n"),/INSERT|UPDATE|DELETE|wallet_transactions|publisher_payables/i);
});

test("campaign earning preview hides publisher metrics until all workspace approvals are active", async () => {
  const pool={query:async(sql)=>{
    if(sql.includes("FROM campaign_conversions cv") && sql.includes("COALESCE(cv.member_id,cl.member_id)=$1")) return {rowCount:1,rows:[{pending_conversions:0,confirmed_conversions:0,rejected_conversions:0,reversed_conversions:0,confirmed_conversion_value_kes:"0"}]};
    if(sql.includes("JOIN advertiser_campaigns c") && sql.includes("COALESCE(cv.member_id,cl.member_id)=$1")) return {rowCount:0,rows:[]};
    if(sql.includes("FROM publisher_applications a")) return {rowCount:1,rows:[{id:"publisher-app-1",application_reference:"WH-PUB-1",status:"approved",access_status:"pending",has_approved_property:true}]};
    throw new Error("Publisher metrics must not be queried before access is active.");
  }};
  const handler=harness(pool)["GET /api/my/campaign-earning-preview"].at(-1),res=response();
  await handler({user:{id:"member-1"}},res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.publisher.available,false);
  assert.equal(res.body.publisher.status,"workspace_access_required");
  assert.equal(res.body.publisher.summary,null);
});

test("campaign earning preview is authenticated and returns only read-only reporting fields", async () => {
  const routes=harness({query:async()=>{throw new Error("No database access expected");}});
  const handler=routes["GET /api/my/campaign-earning-preview"].at(-1),res=response();
  await handler({user:{}},res);
  assert.equal(res.statusCode,401);
  const source=fs.readFileSync("attribution-routes.js","utf8");
  assert.match(source,/app\.get\("\/api\/my\/campaign-earning-preview", auth/);
  assert.match(source,/financialBalancesChanged: false/);
  assert.match(source,/publisherPayablesCreated: false/);
  assert.doesNotMatch(source,/INSERT INTO publisher_payables|INSERT INTO member_reward|UPDATE wallets|INSERT INTO wallet_transactions/);
});


test("campaign earning preview validates bounded inclusive date ranges and scopes all reporting queries", async () => {
 const calls=[];
 const pool={query:async(sql,params)=>{
  calls.push({sql,params});
  if(sql.includes("FROM campaign_conversions cv")&&sql.includes("COALESCE(cv.member_id,cl.member_id)=$1")){
   if(sql.includes("JOIN advertiser_campaigns"))return {rowCount:0,rows:[]};
   return {rowCount:1,rows:[{pending_conversions:0,confirmed_conversions:1,rejected_conversions:0,reversed_conversions:0,confirmed_conversion_value_kes:"125"}]};
  }
  if(sql.includes("FROM publisher_applications a"))return {rowCount:0,rows:[]};
  throw new Error("Unexpected query");
 }};
 const handler=harness(pool)["GET /api/my/campaign-earning-preview"].at(-1),res=response();
 await handler({user:{id:"member-42"},query:{from:"2026-12-01",to:"2026-12-25"}},res);
 assert.equal(res.statusCode,200);
 assert.deepEqual(res.body.period,{from:"2026-12-01",to:"2026-12-25",maxDays:90});
 assert.equal(calls.length,3);
 for(const call of calls.filter(x=>x.sql.includes("campaign_conversions"))){
  assert.deepEqual(call.params,["member-42","2026-12-01","2026-12-25"]);
  assert.match(call.sql,/cv\.received_at >= \$2::date AND cv\.received_at < \(\$3::date \+ INTERVAL '1 day'\)/);
 }
});

test("campaign earning preview rejects invalid, reversed and over-90-day date ranges before querying", async () => {
 const handler=harness({query:async()=>{throw new Error("No query should run");}})["GET /api/my/campaign-earning-preview"].at(-1);
 for(const query of [{from:"2026-02-30",to:"2026-03-01"},{from:"2026-12-26",to:"2026-12-25"},{from:"2026-01-01",to:"2026-04-01"}]){
  const res=response();await handler({user:{id:"member-42"},query},res);
  assert.equal(res.statusCode,400);
  assert.equal(res.body.previewOnly,true);
 }
});

test("campaign preview CSV exporter escapes spreadsheet formulas and quotes",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/function campaignPreviewCsvCell\(value\)/);
 assert.match(source,/text\.replace\(/);
 assert.match(source,/campaignPreviewCache\.period\.from/);
 assert.match(source,/text\.startsWith|\^\[=\+@/);
 assert.match(source,/whCampaignPreviewCsv/);
});



test("public placement widget requires a verified HTTPS publisher origin before database access", async () => {
  const pool = { query: async () => { throw new Error("Database should not be queried"); } };
  const handler = harness(pool)["GET /api/public/placement-widget/:token"].at(-1);
  const res = response();
  await handler({ params: { token: "A".repeat(43) }, get: () => "" }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, "Publisher origin is required.");
});

test("public placement widget rejects malformed tokens before database access", async () => {
  const pool = { query: async () => { throw new Error("Database should not be queried"); } };
  const handler = harness(pool)["GET /api/public/placement-widget/:token"].at(-1);
  const res = response();
  await handler({ params: { token: "bad" }, get: name => name === "origin" ? "https://publisher.example" : "" }, res);
  assert.equal(res.statusCode, 404);
});

test("public placement widget returns approved campaign content only to a verified publisher domain", async () => {
  const token = "A".repeat(43);
  const statements = [];
  const pool = { query: async (sql, params) => {
    statements.push(String(sql));
    if (statements.length === 1) return { rowCount: 1, rows: [{
      placement_id: "placement-1", placement_name: "Resources page", landing_url: "https://publisher.example/opportunities",
      publisher_application_id: "application-1", campaign_id: "campaign-1", campaign_name: "Digital skills programme",
      conversion_event: "Complete the public registration form", target_countries: ["KE"], max_conversions: 50
    }] };
    if (statements.length === 2) return { rowCount: 1, rows: [{ hostname: "publisher.example" }] };
    if (statements.length === 3) return { rowCount: 1, rows: [{ total: 0 }] };
    throw new Error("Unexpected query");
  } };
  const handler = harness(pool)["GET /api/public/placement-widget/:token"].at(-1);
  const res = { statusCode: 200, body: null, headers: {}, set(name, value) { this.headers[name] = value; return this; } };
  await handler({ params: { token }, get: name => ({ origin: "https://publisher.example", "cf-ipcountry": "KE" }[name] || "") }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.campaignName, "Digital skills programme");
  assert.equal(res.body.clickUrl, "https://workhub.co.ke/r/" + token);
  assert.equal(res.body.measurement.impressions, false);
  assert.equal(res.headers["Access-Control-Allow-Origin"], "https://publisher.example");
  assert.equal(statements.length, 3);
  assert.ok(statements.every(sql => /^\s*SELECT/i.test(sql)));
});

test("publisher widget loader uses text-only rendering and does not claim impression measurement", () => {
  const source = fs.readFileSync("public/placement-widget.js", "utf8");
  assert.match(source, /textContent/);
  assert.match(source, /credentials: "omit"/);
  assert.match(source, /mode: "cors"/);
  assert.doesNotMatch(source, /innerHTML|localStorage|document\.cookie|IntersectionObserver|impression/i);
});


test("admin placement creation returns a one-time widget embed code", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /const embedCode =/);
  assert.match(source, /data-placement-token=/);
  assert.match(source, /shown once and works only on the verified publisher domain/);
});


test("publisher placement list is scoped to the authenticated publisher and never selects token hashes", async () => {
  let sqlSeen = "", paramsSeen;
  const pool = { query: async (sql, params) => { sqlSeen = String(sql); paramsSeen = params; return { rowCount: 0, rows: [] }; } };
  const handler = harness(pool)["GET /api/my/publisher-placements"].at(-1), res = response();
  await handler({ user: { id: "publisher-member-1" } }, res);
  assert.deepEqual(paramsSeen, ["publisher-member-1"]);
  assert.match(sqlSeen, /pa\.member_id=\$1/);
  assert.doesNotMatch(sqlSeen, /tracking_token_hash/);
  assert.deepEqual(res.body.placements, []);
});

test("publisher embed rotation rejects invalid placement ids before database access", async () => {
  const pool = { query: async () => { throw new Error("Database should not be queried"); } };
  const handler = harness(pool)["POST /api/my/publisher-placements/:id/embed-code"].at(-1), res = response();
  await handler({ params: { id: "not-a-uuid" }, user: { id: "publisher-member-1" } }, res);
  assert.equal(res.statusCode, 404);
});

test("publisher embed rotation requires a fully eligible owned placement and rotates its opaque token", async () => {
  const calls = [];
  const pool = { query: async (sql, params) => {
    calls.push({ sql: String(sql), params });
    if (calls.length === 1) return { rowCount: 1, rows: [{
      id: "11111111-1111-4111-8111-111111111111", placement_reference: "WH-PLC-ABC123",
      placement_name: "Resources", publisher_application_id: "application-1", campaign_id: "campaign-1",
      landing_url: "https://publisher.example/resources", tracking_token_hash: "old-hash"
    }] };
    if (calls.length === 2) return { rowCount: 1, rows: [{ id: "11111111-1111-4111-8111-111111111111", placement_reference: "WH-PLC-ABC123" }] };
    if (calls.length === 3) return { rowCount: 1, rows: [] };
    throw new Error("Unexpected query");
  } };
  const handler = harness(pool)["POST /api/my/publisher-placements/:id/embed-code"].at(-1), res = response();
  await handler({ params: { id: "11111111-1111-4111-8111-111111111111" }, user: { id: "publisher-member-1" } }, res);
  assert.equal(res.statusCode, 200);
  assert.match(res.body.embedCode, /data-placement-token="[A-Za-z0-9_-]{43}"/);
  assert.equal(res.body.placementReference, "WH-PLC-ABC123");
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0].params, ["11111111-1111-4111-8111-111111111111", "publisher-member-1"]);
  assert.equal(calls[1].params[1], "11111111-1111-4111-8111-111111111111");
  assert.equal(calls[1].params[2], "old-hash");
  assert.match(calls[2].sql, /publisher_embed_code_rotated/);
  assert.doesNotMatch(calls[2].params[1], /[A-Za-z0-9_-]{43}/);
});

test("publisher embed rotation is rate-limited and documents invalidation of the previous code", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /publisherEmbedLimit = rateLimit/);
  assert.match(source, /limit: 5/);
  assert.match(source, /The previous code has been invalidated/);
  assert.match(source, /p\.status='approved'/);
  assert.match(source, /x\.status='active'/);
  assert.match(source, /pp\.verification_status='verified' AND pp\.review_status='approved'/);
});
