"use strict";

const fs = require("node:fs");
const pathModule = require("node:path");
const { chromium, request } = require("playwright");
const baseUrl = (process.env.WORKHUB_BROWSER_BASE_URL || "https://workhub.co.ke").replace(/\/$/, "");

async function discoverPublicPaths(apiRequest) {
  const response = await apiRequest.get(baseUrl + "/sitemap.xml");
  if (!response.ok()) throw new Error("Could not load sitemap.xml: HTTP " + response.status());
  const xml = await response.text();
  const paths = [...xml.matchAll(/<loc>\s*(https:\/\/[^<]+)\s*<\/loc>/gi)]
    .map(match => new URL(match[1].trim()).pathname)
    .filter((path, index, all) => all.indexOf(path) === index);
  if (!paths.includes("/")) paths.unshift("/");
  return paths;
}

async function discoverLinkedPaths(page, initialPaths, limit = 250) {
  const seen = new Set(initialPaths);
  const queue = [...initialPaths];
  while (queue.length && seen.size < limit) {
    const current = queue.shift();
    try {
      await page.goto(baseUrl + current, { waitUntil: "domcontentloaded", timeout: 15000 });
      const links = await page.locator("a[href]").evaluateAll(anchors => anchors.map(a => a.href));
      for (const href of links) {
        try {
          const url = new URL(href);
          if (url.origin !== new URL(baseUrl).origin || url.search || url.hash) continue;
          if (/\.(pdf|png|jpe?g|gif|svg|webp|zip|docx?|xlsx?|pptx?)$/i.test(url.pathname)) continue;
          if (/^\/(api|logout|signout|delete)(\/|$)/i.test(url.pathname)) continue;
          if (!seen.has(url.pathname)) { seen.add(url.pathname); queue.push(url.pathname); }
          if (seen.size >= limit) break;
        } catch {}
      }
    } catch {}
  }
  return [...seen].sort();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const apiRequest = await request.newContext();
  const failures = [];
  try {
    const sitemapPaths = await discoverPublicPaths(apiRequest);
    const discoveryPage = await browser.newPage();
    const paths = await discoverLinkedPaths(discoveryPage, sitemapPaths);
    await discoveryPage.close();
    const screenshotRoot = pathModule.resolve(process.env.WORKHUB_SCREENSHOT_DIR || "workhub-browser-evidence");
    fs.mkdirSync(screenshotRoot, { recursive: true });
    console.log("Testing " + paths.length + " public routes (" + sitemapPaths.length + " sitemap entries plus linked routes) at mobile and desktop viewports.");
    for (const viewport of [
      { name: "mobile", width: 390, height: 844 },
      { name: "desktop", width: 1365, height: 900 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      page.setDefaultTimeout(10000);
      for (const path of paths) {
        try {
          const response = await page.goto(baseUrl + path, { waitUntil: "domcontentloaded", timeout: 20000 });
          if (!response || !response.ok()) {
            failures.push(viewport.name + " " + path + ": HTTP " + (response ? response.status() : "no response"));
            continue;
          }
          const details = await page.evaluate(() => ({
            title: document.title.trim(),
            h1: Boolean(document.querySelector("h1")),
            viewport: Boolean(document.querySelector('meta[name="viewport"]')),
            imagesMissingAlt: [...document.images].filter(img => !img.hasAttribute("alt")).length,
            duplicateIds: [...document.querySelectorAll("[id]")].map(el => el.id).filter((id, index, all) => all.indexOf(id) !== index).filter((id, index, all) => all.indexOf(id) === index),
            brokenFragments: [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute("href")).filter(href => href.length > 1 && !document.getElementById(decodeURIComponent(href.slice(1)))),
            documentWidth: document.documentElement.scrollWidth,
            windowWidth: window.innerWidth,
            widest: [...document.querySelectorAll("body *")]
              .map(el => ({ tag: el.tagName, id: el.id, cls: typeof el.className === "string" ? el.className : "", right: Math.round(el.getBoundingClientRect().right), width: Math.round(el.getBoundingClientRect().width) }))
              .filter(el => el.right > window.innerWidth + 2)
              .sort((a, b) => b.right - a.right)
              .slice(0, 5)
          }));
          if (!details.title) failures.push(viewport.name + " " + path + ": missing document title");
          if (!details.h1) failures.push(viewport.name + " " + path + ": missing H1");
          if (!details.viewport) failures.push(viewport.name + " " + path + ": missing viewport meta");
          if (details.imagesMissingAlt) failures.push(viewport.name + " " + path + ": " + details.imagesMissingAlt + " images missing alt attributes");
          if (details.duplicateIds.length) failures.push(viewport.name + " " + path + ": duplicate IDs " + details.duplicateIds.join(", "));
          if (details.brokenFragments.length) failures.push(viewport.name + " " + path + ": broken in-page links " + details.brokenFragments.join(", "));
          if (details.documentWidth > details.windowWidth + 2) {
            failures.push(viewport.name + " " + path + ": horizontal overflow (" + details.documentWidth + "px content in " + details.windowWidth + "px viewport); widest elements: " + JSON.stringify(details.widest));
          }
          const safePath = path.replace(/^\//, "").replace(/[^a-zA-Z0-9_-]+/g, "_") || "homepage";
          await page.screenshot({ path: pathModule.join(screenshotRoot, viewport.name + "__" + safePath + ".png"), fullPage: true, animations: "disabled" });
          console.log("PASS " + viewport.name + " " + path + " " + JSON.stringify(details));
        } catch (error) {
          failures.push(viewport.name + " " + path + ": " + (error.message || "browser check failed"));
        }
      }
      await page.close();
    }
  } finally {
    await apiRequest.dispose();
    await browser.close();
  }
  if (failures.length) {
    console.error("\nWORKHUB browser smoke failures:\n- " + failures.join("\n- "));
    process.exitCode = 1;
  } else {
    console.log("\nWORKHUB browser checks passed. Full-page mobile and desktop screenshots saved in workhub-browser-evidence/.");
  }
})();
