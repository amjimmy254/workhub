"use strict";

const { chromium, request } = require("playwright");

const baseUrl = (process.env.WORKHUB_BROWSER_BASE_URL || "https://workhub.co.ke").replace(/\/$/, "");
const paths = [
  "/",
  "/resources.html",
  "/digital-skills-for-beginners-kenya.html",
  "/spot-fake-online-jobs-kenya.html",
  "/join.html",
  "/contact.html"
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const viewport of [
      { name: "mobile", width: 390, height: 844 },
      { name: "desktop", width: 1365, height: 900 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      page.setDefaultTimeout(10000);
      for (const path of paths) {
        const url = baseUrl + path;
        try {
          const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
          if (!response || !response.ok()) {
            failures.push(viewport.name + " " + path + ": HTTP " + (response ? response.status() : "no response"));
            continue;
          }
          const details = await page.evaluate(() => ({
            title: document.title.trim(),
            h1: Boolean(document.querySelector("h1")),
            viewport: Boolean(document.querySelector('meta[name="viewport"]')),
            documentWidth: document.documentElement.scrollWidth,
            windowWidth: window.innerWidth,
            widest: [...document.querySelectorAll("body *")].map(el => ({tag:el.tagName,id:el.id,cls:typeof el.className==="string"?el.className:"",right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)})).filter(el=>el.right>window.innerWidth+2).sort((a,b)=>b.right-a.right).slice(0,5)
          }));
          if (!details.title) failures.push(viewport.name + " " + path + ": missing document title");
          if (!details.h1) failures.push(viewport.name + " " + path + ": missing H1");
          if (!details.viewport) failures.push(viewport.name + " " + path + ": missing viewport meta");
          if (details.documentWidth > details.windowWidth + 2) {
            failures.push(viewport.name + " " + path + ": horizontal overflow (" + details.documentWidth + "px content in " + details.windowWidth + "px viewport)");
          }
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
    console.log("\nWORKHUB public browser smoke checks passed.");
  }
})();async function discoverPublicPaths(apiRequest) {
  const response = await apiRequest.get(baseUrl + "/sitemap.xml");
  if (!response.ok()) throw new Error("Could not load sitemap.xml: HTTP " + response.status());
  const xml = await response.text();
  const paths = [...xml.matchAll(/<loc>\s*(https:\/\/[^<]+)\s*<\/loc>/gi)]
    .map(match => new URL(match[1].trim()).pathname)
    .filter((path, index, all) => all.indexOf(path) === index);
  if (!paths.includes("/")) paths.unshift("/");
  return paths;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const viewport of [
      { name: "mobile", width: 390, height: 844 },
      { name: "desktop", width: 1365, height: 900 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      page.setDefaultTimeout(10000);
      for (const path of paths) {
        const url = baseUrl + path;
        try {
          const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
          if (!response || !response.ok()) {
            failures.push(viewport.name + " " + path + ": HTTP " + (response ? response.status() : "no response"));
            continue;
          }
          const details = await page.evaluate(() => ({
            title: document.title.trim(),
            h1: Boolean(document.querySelector("h1")),
            viewport: Boolean(document.querySelector('meta[name="viewport"]')),
            documentWidth: document.documentElement.scrollWidth,
            windowWidth: window.innerWidth,
            widest: [...document.querySelectorAll("body *")].map(el => ({tag:el.tagName,id:el.id,cls:typeof el.className==="string"?el.className:"",right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)})).filter(el=>el.right>window.innerWidth+2).sort((a,b)=>b.right-a.right).slice(0,5)
          }));
          if (!details.title) failures.push(viewport.name + " " + path + ": missing document title");
          if (!details.h1) failures.push(viewport.name + " " + path + ": missing H1");
          if (!details.viewport) failures.push(viewport.name + " " + path + ": missing viewport meta");
          if (details.documentWidth > details.windowWidth + 2) {
            failures.push(viewport.name + " " + path + ": horizontal overflow (" + details.documentWidth + "px content in " + details.windowWidth + "px viewport)");
          }
          console.log("PASS " + viewport.name + " " + path + " " + JSON.stringify(details));
        } catch (error) {
          failures.push(viewport.name + " " + path + ": " + (error.message || "browser check failed"));
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error("\nWORKHUB browser smoke failures:\n- " + failures.join("\n- "));
    process.exitCode = 1;
  } else {
    console.log("\nWORKHUB public browser smoke checks passed.");
  }
})();
