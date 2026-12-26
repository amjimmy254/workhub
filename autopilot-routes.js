const crypto = require("crypto");
const { inspectPageHtml } = require("./autopilot-observer");

async function readTextLimited(response, maxBytes) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let output = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("Page response exceeded the observation size limit.");
      }
      output += decoder.decode(value, { stream: true });
    }
    return output + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function founderOnly(req, res, next) {
  const ownerEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const signedInEmail = String(req.user?.email || "").trim().toLowerCase();
  if (!ownerEmail || !signedInEmail || signedInEmail !== ownerEmail) {
    return res.status(403).set("Cache-Control", "no-store").json({ error: "Founder-only access." });
  }
  return next();
}

async function ensureAutopilotSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workhub_autopilot_scans (
      id uuid PRIMARY KEY,
      founder_member_id uuid NOT NULL,
      scan_type text NOT NULL DEFAULT 'public_sitemap',
      status text NOT NULL,
      summary jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS workhub_autopilot_scans_created_idx ON workhub_autopilot_scans(created_at DESC)");
}

function registerAutopilot(app, { pool, auth, admin, json }) {
  const owner = [auth, admin, founderOnly];

  app.get("/api/owner/autopilot/overview", ...owner, async (req, res) => {
    try {
      const [last, count] = await Promise.all([
        pool.query("SELECT id,status,summary,created_at FROM workhub_autopilot_scans ORDER BY created_at DESC LIMIT 1"),
        pool.query("SELECT count(*)::int AS total FROM workhub_autopilot_scans")
      ]);
      return json(res, {
        ok: true,
        product: "WORKHUB AI AUTOPILOT",
        access: "founder_only",
        capabilities: ["public_sitemap_scan", "http_status_checks", "page_content_observation", "human_experience_signals", "prioritized_recommendations", "scan_history"],
        limitations: ["These are evidence-based heuristic signals, not a substitute for human review or real browser-based usability testing.", "Authenticated member, publisher and advertiser journeys are not yet tested.", "AI code proposals and GitHub patch generation are not yet enabled."],
        totalScans: count.rows[0].total,
        latestScan: last.rows[0] || null
      });
    } catch (error) {
      console.error("WORKHUB_AUTOPILOT_OVERVIEW_FAILED", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Autopilot overview is temporarily unavailable." }, 503);
    }
  });

  app.get("/api/owner/autopilot/scans", ...owner, async (req, res) => {
    try {
      const result = await pool.query("SELECT id,status,summary,created_at FROM workhub_autopilot_scans ORDER BY created_at DESC LIMIT 20");
      return json(res, { scans: result.rows });
    } catch (error) {
      console.error("WORKHUB_AUTOPILOT_HISTORY_FAILED", { code: error?.code || "UNKNOWN" });
      return json(res, { error: "Scan history is temporarily unavailable." }, 503);
    }
  });

  app.post("/api/owner/autopilot/scan", ...owner, async (req, res) => {
    const base = String(process.env.WORKHUB_PUBLIC_URL || "https://workhub.co.ke").replace(/\/+$/, "");
    let origin;
    try { origin = new URL(base); } catch { return json(res, { error: "WORKHUB_PUBLIC_URL is invalid." }, 500); }
    if (origin.protocol !== "https:") return json(res, { error: "The public WORKHUB URL must use HTTPS." }, 500);

    try {
      const recent = await pool.query("SELECT created_at FROM workhub_autopilot_scans WHERE created_at > now()-interval '4 minutes' ORDER BY created_at DESC LIMIT 1");
      if (recent.rowCount) return json(res, { error: "A scan was run recently. Please wait four minutes before starting another." }, 429);

      const started = Date.now();
      const sitemapResponse = await fetch(new URL("/sitemap.xml", origin), { headers: { Accept: "application/xml,text/xml;q=0.9,*/*;q=0.1" }, signal: AbortSignal.timeout(12000), redirect: "error" });
      if (!sitemapResponse.ok) throw new Error("Sitemap returned HTTP " + sitemapResponse.status);
      const xml = await sitemapResponse.text();
      if (xml.length > 2_000_000) throw new Error("Sitemap is unexpectedly large.");
      const discovered = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(match => {
        const raw = match[1].replace(/&amp;/g, "&").trim();
        try {
          const url = new URL(raw);
          if (url.origin !== origin.origin || url.protocol !== "https:" || url.username || url.password) return null;
          return url;
        } catch { return null; }
      }).filter(Boolean);
      const unique = [...new Map(discovered.map(url => [url.href, url])).values()].slice(0, 100);
      const results = await Promise.all(unique.map(async url => {
        const began = Date.now();
        try {
          const response = await fetch(url, { method: "GET", headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.5", "User-Agent": "WORKHUB-Autopilot-Observer/1.0" }, signal: AbortSignal.timeout(10000), redirect: "manual" });
          const contentType = response.headers.get("content-type") || "";
          let observation = null;
          if (response.ok && /text\/html|application\/xhtml\+xml/i.test(contentType)) {
            const html = await readTextLimited(response, 500000);
            observation = inspectPageHtml(html, url.pathname);
          }
          return { path: url.pathname, status: response.status, ok: response.status >= 200 && response.status < 400, durationMs: Date.now() - began, ...(observation ? { observation } : {}) };
        } catch (error) {
          return { path: url.pathname, status: null, ok: false, durationMs: Date.now() - began, error: error?.name === "TimeoutError" ? "timeout" : "request_failed" };
        }
      }));
      const failures = results.filter(item => !item.ok);
      const observations = results.flatMap(item => item.observation?.findings || []);
      const observedPaths = new Set(results.filter(item => item.observation).map(item => item.path));
      const incomingPaths = new Set();
      const failedPaths = new Set(results.filter(item => !item.ok).map(item => item.path));
      const journeyFindings = [];
      for (const page of results) {
        for (const href of page.observation?.linkHrefs || []) {
          try {
            if (/^(mailto:|tel:|javascript:|data:)/i.test(href) || href.startsWith("#")) continue;
            const target = new URL(href, origin.origin);
            if (target.origin !== origin.origin) continue;
            const targetPath = target.pathname;
            if (observedPaths.has(targetPath)) incomingPaths.add(targetPath);
            if (failedPaths.has(targetPath)) journeyFindings.push({
              code: "internal_link_to_unavailable_page", priority: "high",
              observation: "A page links to another WORKHUB page that did not load successfully.",
              humanImpact: "Visitors may follow the link and reach an error or unavailable page.",
              recommendation: "Check the destination route and update or remove the link until the destination is working.",
              evidence: page.path + " links to " + targetPath + ", which returned an unsuccessful response.",
              path: page.path
            });
          } catch { /* Ignore malformed links; they are not reliable evidence. */ }
        }
      }
      for (const page of results) {
        if (page.path !== "/" && observedPaths.has(page.path) && !incomingPaths.has(page.path)) {
          journeyFindings.push({
            code: "possible_orphan_page", priority: "medium",
            observation: "This page appears in the sitemap but no other observed page links to it.",
            humanImpact: "Visitors may have difficulty discovering this page through normal navigation.",
            recommendation: "If this page is important, add a relevant contextual link from a page visitors are likely to reach first.",
            evidence: "No incoming same-origin links to " + page.path + " were found among the successfully observed pages.",
            path: page.path
          });
        }
      }
      observations.push(...journeyFindings);
      const priorityRank = { high: 0, medium: 1, low: 2 };
      observations.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
      const uniqueRecommendations = [...new Map(observations.map(item => [item.code + ":" + item.path, item])).values()];
      const summary = {
        checkedAt: new Date().toISOString(),
        origin: origin.origin,
        sitemapStatus: sitemapResponse.status,
        discoveredPages: discovered.length,
        checkedPages: results.length,
        healthyPages: results.length - failures.length,
        failedPages: failures.length,
        pagesObserved: results.filter(item => item.observation).length,
        totalFindings: uniqueRecommendations.length,
        recommendations: uniqueRecommendations.slice(0, 150),
        durationMs: Date.now() - started,
        results
      };
      const status = failures.length ? "issues_found" : "completed";
      await pool.query("INSERT INTO workhub_autopilot_scans(id,founder_member_id,scan_type,status,summary) VALUES($1,$2,'public_sitemap',$3,$4::jsonb)", [crypto.randomUUID(), req.user.id, status, JSON.stringify(summary)]);
      return json(res, { ok: true, status, summary });
    } catch (error) {
      console.error("WORKHUB_AUTOPILOT_SCAN_FAILED", { name: error?.name || "Error" });
      return json(res, { error: "The public website scan could not be completed. Check the sitemap and try again." }, 502);
    }
  });
}

module.exports = { ensureAutopilotSchema, registerAutopilot };
