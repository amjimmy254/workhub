const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const pages = [
  "developer.html",
  "join.html",
  "digital-skills-self-check-kenya.html",
  "weekly-learning-planner-kenya.html",
];

test("indexable public entry and learning pages expose consistent Open Graph metadata", () => {
  for (const filename of pages) {
    const html = fs.readFileSync(`public/${filename}`, "utf8");
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/i)?.[1];
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
    const openGraph = Object.fromEntries(
      [...html.matchAll(/<meta property="(og:[^"]+)" content="([^"]*)"/gi)]
        .map(([, property, content]) => [property, content]),
    );

    assert.ok(title, `${filename} should have a title`);
    assert.ok(description, `${filename} should have a description`);
    assert.ok(canonical, `${filename} should have a canonical URL`);
    assert.ok(openGraph["og:type"], `${filename} should have an Open Graph type`);
    assert.equal(openGraph["og:title"], title, `${filename} Open Graph title should match`);
    assert.equal(openGraph["og:description"], description, `${filename} Open Graph description should match`);
    assert.equal(openGraph["og:url"], canonical, `${filename} Open Graph URL should match`);
  }
});

test("indexable developer guide is present in the sitemap", () => {
  const sitemap = fs.readFileSync("public/sitemap.xml", "utf8");
  assert.match(sitemap, /<loc>https:\/\/workhub\.co\.ke\/developer\.html<\/loc>/);
});
