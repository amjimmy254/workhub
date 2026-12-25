const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("public role entry page separates member, publisher and advertiser journeys",()=>{
 const page=fs.readFileSync("public/join.html","utf8");
 assert.match(page,/<h2>Member<\/h2>/);
 assert.match(page,/<h2>Publisher<\/h2>/);
 assert.match(page,/<h2>Advertiser<\/h2>/);
 assert.match(page,/href="\/">Create a member account/);
 assert.match(page,/href="\/publishers\.html">Apply as a publisher/);
 assert.match(page,/href="\/advertise\.html">Start an advertiser brief/);
 assert.match(page,/does not automatically create an approved account/);
 assert.match(page,/campaign access, activate traffic or authorize payment/);
});

test("public site navigation and role application pages link back to role selector",()=>{
 const home=fs.readFileSync("public/index.html","utf8");
 const publisher=fs.readFileSync("public/publishers.html","utf8");
 const advertiser=fs.readFileSync("public/advertise.html","utf8");
 const sitemap=fs.readFileSync("public/sitemap.xml","utf8");
 assert.match(home,/href="\/join\.html">Choose your role/);
 assert.match(publisher,/href="\/join\.html">Explore other WORKHUB roles/);
 assert.match(advertiser,/href="\/join\.html">Explore other WORKHUB roles/);
 assert.match(sitemap,/https:\/\/workhub\.co\.ke\/join\.html/);
});
