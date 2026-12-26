"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { chromium, request } = require("playwright");
const axe = require("axe-core");
const baseUrl = (process.env.WORKHUB_BROWSER_BASE_URL || "https://workhub.co.ke").replace(/\/$/, "");
const evidenceDir = path.join(process.cwd(), "workhub-browser-evidence");

async function discoverPaths(apiRequest, page) {
  const response = await apiRequest.get(baseUrl + "/sitemap.xml");
  if (!response.ok()) throw new Error("Sitemap request failed: HTTP " + response.status());
  const xml = await response.text();
  const paths = new Set([...xml.matchAll(/<loc>\s*(https:\/\/[^<]+)\s*<\/loc>/gi)].map(m => new URL(m[1].trim()).pathname));
  paths.add("/");
  const queue = [...paths];
  while (queue.length && paths.size < 250) {
    const current = queue.shift();
    try {
      await page.goto(baseUrl + current, { waitUntil: "domcontentloaded", timeout: 15000 });
      const links = await page.locator("a[href]").evaluateAll(nodes => nodes.map(node => node.href));
      for (const href of links) {
        try {
          const url = new URL(href);
          if (url.origin !== new URL(baseUrl).origin || url.search || url.hash) continue;
          if (/\.(pdf|png|jpe?g|gif|svg|webp|zip|docx?|xlsx?|pptx?)$/i.test(url.pathname)) continue;
          if (/^\/(api|logout|signout|delete)(\/|$)/i.test(url.pathname)) continue;
          if (!paths.has(url.pathname)) { paths.add(url.pathname); queue.push(url.pathname); }
        } catch {}
      }
    } catch {}
  }
  return [...paths].sort();
}

async function axeScan(page) {
  await page.addScriptTag({ content: axe.source });
  return page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }
    });
    return result.violations.map(v => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      helpUrl: v.helpUrl,
      nodes: v.nodes.slice(0, 8).map(n => ({
        target: n.target,
        summary: n.failureSummary ? n.failureSummary.slice(0, 700) : ""
      }))
    }));
  });
}

(async () => {
  fs.mkdirSync(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const apiRequest = await request.newContext();
  const report = {
    baseUrl,
    generatedAt: new Date().toISOString(),
    routeCount: 0,
    routes: [],
    authFlow: {},
    designConsistency: {},
    accessibility: { critical: 0, serious: 0, moderate: 0, minor: 0, violations: [] }
  };
  const failures = [];
  try {
    const discovery = await browser.newPage();
    const routes = await discoverPaths(apiRequest, discovery);
    await discovery.close();
    report.routeCount = routes.length;
    console.log("Experience audit: " + routes.length + " routes.");

    const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
    for (const route of routes) {
      try {
        const response = await page.goto(baseUrl + route, { waitUntil: "domcontentloaded", timeout: 20000 });
        if (!response || !response.ok()) {
          failures.push(route + ": HTTP " + (response ? response.status() : "no response"));
          continue;
        }
        const profile = await page.evaluate(() => {
          const first = selector => document.querySelector(selector);
          const style = element => element ? getComputedStyle(element) : null;
          const body = style(document.body);
          const header = style(first("header"));
          const heading = style(first("h1"));
          const button = style(first("button,.btn,[role=button]"));
          const panel = style(first(".panel,.role,.hero-card,.card,main section"));
          const root = getComputedStyle(document.documentElement);
          const controls = [...document.querySelectorAll("input:not([type=hidden]),select,textarea")];
          const unlabeled = controls.filter(el => {
            if (el.labels && el.labels.length) return false;
            if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return false;
            return true;
          }).map(el => ({ tag: el.tagName, type: el.type || "", name: el.name || "", id: el.id || "" }));
          return {
            title: document.title,
            bodyBackground: body?.backgroundColor || "",
            bodyColor: body?.color || "",
            fontFamily: body?.fontFamily || "",
            headerBackground: header?.backgroundColor || "",
            headingColor: heading?.color || "",
            buttonBackground: button?.backgroundColor || "",
            buttonColor: button?.color || "",
            panelBackground: panel?.backgroundColor || "",
            radiusToken: root.getPropertyValue("--wh-radius").trim(),
            accentToken: root.getPropertyValue("--wh-blue").trim() || root.getPropertyValue("--wh-accent").trim(),
            tealToken: root.getPropertyValue("--wh-teal").trim(),
            formCount: document.forms.length,
            controlCount: controls.length,
            unlabeledControls: unlabeled
          };
        });
        const violations = await axeScan(page);
        for (const violation of violations) {
          report.accessibility[violation.impact] = (report.accessibility[violation.impact] || 0) + 1;
          report.accessibility.violations.push({ route, ...violation });
        }
        report.routes.push({ route, profile, axeViolationCount: violations.length });
        console.log("AUDITED " + route + " | axe violations: " + violations.length + " | " + JSON.stringify({
          background: profile.bodyBackground, font: profile.fontFamily, accent: profile.accentToken,
          forms: profile.formCount, unlabeled: profile.unlabeledControls.length
        }));
      } catch (error) {
        failures.push(route + ": " + (error.message || "audit failed"));
      }
    }
    await page.close();

    const auth = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await auth.goto(baseUrl + "/?page=register", { waitUntil: "domcontentloaded" });
    await auth.waitForSelector("#authPanel:not(.hidden)", { timeout: 10000 });
    const registration = await auth.evaluate(() => ({
      title: document.querySelector("#authTitle")?.textContent,
      formVisible: !document.querySelector("#authForm")?.classList.contains("hidden"),
      requiredFields: [...document.querySelectorAll("#authForm [required]")].map(el => el.id || el.name),
      unlabeledFields: [...document.querySelectorAll("#authForm input:not([type=hidden])")].filter(el => !(el.labels?.length) && !el.getAttribute("aria-label")).map(el => el.id || el.name)
    }));
    report.authFlow.registration = registration;
    await auth.screenshot({ path: path.join(evidenceDir, "auth__member-registration__mobile.png"), fullPage: true, animations: "disabled" });
    if (registration.unlabeledFields.length) failures.push("Registration form has unlabeled fields: " + registration.unlabeledFields.join(", "));

    await auth.locator("#switchAuth").click();
    const login = await auth.evaluate(() => ({
      title: document.querySelector("#authTitle")?.textContent,
      nameHidden: document.querySelector("#nameField")?.classList.contains("hidden"),
      usernameHidden: document.querySelector("#usernameField")?.classList.contains("hidden"),
      passwordAutocomplete: document.querySelector("#authPassword")?.autocomplete,
      emailAutocomplete: document.querySelector("#authForm input[name=email]")?.autocomplete,
      forgotLinkVisible: Boolean(document.querySelector("#forgotPasswordLink"))
    }));
    report.authFlow.login = login;
    await auth.screenshot({ path: path.join(evidenceDir, "auth__member-login__mobile.png"), fullPage: true, animations: "disabled" });
    if (!login.nameHidden || !login.usernameHidden || login.passwordAutocomplete !== "current-password" || !login.forgotLinkVisible) {
      failures.push("Member login flow did not present expected login-only fields or password recovery.");
    }

    await auth.locator("#togglePassword").click();
    const passwordToggle = await auth.locator("#authPassword").getAttribute("type");
    report.authFlow.passwordVisibilityToggle = passwordToggle;
    if (passwordToggle !== "text") failures.push("Password visibility toggle did not reveal the password field.");
    await auth.locator("#togglePassword").click();

    await auth.locator("#forgotPasswordLink").click();
    await auth.waitForSelector("#forgotPasswordPanel:not(.hidden)", { timeout: 5000 });
    const forgot = await auth.evaluate(() => ({
      visible: !document.querySelector("#forgotPasswordPanel")?.classList.contains("hidden"),
      emailHasLabel: Boolean(document.querySelector("#forgotPasswordPanel input[type=email]")?.labels?.length)
    }));
    report.authFlow.forgotPassword = forgot;
    await auth.screenshot({ path: path.join(evidenceDir, "auth__forgot-password__mobile.png"), fullPage: true, animations: "disabled" });
    if (!forgot.visible || !forgot.emailHasLabel) failures.push("Forgot-password form did not render with a properly labeled email field.");
    await auth.close();

    const reset = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await reset.goto(baseUrl + "/?resetPassword=" + "a".repeat(64), { waitUntil: "domcontentloaded" });
    await reset.waitForSelector("#passwordResetPanel:not(.hidden)", { timeout: 10000 });
    report.authFlow.resetPassword = await reset.evaluate(() => ({
      visible: !document.querySelector("#passwordResetPanel")?.classList.contains("hidden"),
      passwordFields: [...document.querySelectorAll("#passwordResetPanel input[type=password]")].length,
      labelsAssociated: [...document.querySelectorAll("#passwordResetPanel input[type=password]")].every(el => el.labels?.length)
    }));
    await reset.screenshot({ path: path.join(evidenceDir, "auth__password-reset__mobile.png"), fullPage: true, animations: "disabled" });
    if (!report.authFlow.resetPassword.labelsAssociated) failures.push("Password reset fields are missing accessible labels.");
    await reset.close();

    const join = await browser.newPage({ viewport: { width: 1365, height: 900 } });
    await join.goto(baseUrl + "/join.html", { waitUntil: "domcontentloaded" });
    report.authFlow.roleEntry = await join.locator(".roles .role").evaluateAll(cards => cards.map(card => ({
      role: card.querySelector("h2")?.textContent.trim(),
      href: card.querySelector("a.action")?.getAttribute("href"),
      label: card.querySelector("a.action")?.textContent.trim()
    })));
    await join.screenshot({ path: path.join(evidenceDir, "auth__role-selection__desktop.png"), fullPage: true, animations: "disabled" });
    const roles = report.authFlow.roleEntry.map(x => x.role);
    for (const expected of ["Member", "Publisher", "Advertiser"]) if (!roles.includes(expected)) failures.push("Missing role entry point: " + expected);
    await join.close();

    const profiles = report.routes.map(x => x.profile);
    const tally = key => Object.fromEntries([...new Set(profiles.map(p => p[key]).filter(Boolean))].map(value => [value, profiles.filter(p => p[key] === value).length]));
    report.designConsistency = {
      bodyBackgrounds: tally("bodyBackground"),
      fontFamilies: tally("fontFamily"),
      headingColors: tally("headingColor"),
      buttonBackgrounds: tally("buttonBackground"),
      accentTokens: tally("accentToken"),
      note: "Distinct page types may intentionally use different surface treatments; use this inventory to identify unplanned visual drift."
    };
    fs.writeFileSync(path.join(evidenceDir, "workhub-experience-audit.json"), JSON.stringify(report, null, 2));
    console.log("ACCESSIBILITY SUMMARY " + JSON.stringify(report.accessibility));
    console.log("AUTHENTICATION FLOWS " + JSON.stringify(report.authFlow));
    console.log("DESIGN CONSISTENCY " + JSON.stringify(report.designConsistency));
  } finally {
    await apiRequest.dispose();
    await browser.close();
  }
  if (failures.length) {
    console.error("WORKHUB experience audit failures:\n- " + failures.join("\n- "));
    process.exitCode = 1;
  } else {
    console.log("WORKHUB experience audit passed. Detailed design/accessibility report and authentication screenshots saved.");
  }
})();
