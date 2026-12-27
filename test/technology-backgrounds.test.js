"use strict";
const fs=require("node:fs");
const test=require("node:test");
const assert=require("node:assert/strict");
const css=fs.readFileSync("public/technology-backgrounds.css","utf8");
const pages=["index.html","academy.html","learning-paths.html","opportunities.html","resources.html","publishers.html","advertise.html","portfolio-builder.html"];
test("technology backgrounds use lightweight local CSS and preserve brand contrast",()=>{
 assert.match(css,/--wh-tech-navy:#102B50/);
 assert.match(css,/--wh-tech-orange:#F47735/);
 assert.match(css,/linear-gradient/);
 assert.match(css,/radial-gradient/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/https?:\/\//);
});
test("selected public learning, opportunity, partner and portfolio pages load the background stylesheet",()=>{
 for(const page of pages){
  const html=fs.readFileSync("public/"+page,"utf8");
  assert.match(html,/technology-backgrounds\.css/,page+" should load the shared background styles");
 }
});
test("hero text keeps high-contrast foreground and solid content panels",()=>{
 assert.match(css,/color:#fff!important/);
 assert.match(css,/background:rgba\(255,255,255,.96\)!important/);
 assert.match(css,/body:not\(\.wh-authenticated\) \.wh-home-hero/);
 assert.match(css,/partner-public-shell>\.hero/);
 assert.match(css,/\.builder-intro/);
});
