const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("partner centre exposes daily weekly monthly analytics for both partner types",()=>{
 const html=fs.readFileSync("public/partner-dashboard.html","utf8");
 assert.match(html,/id="partnerAnalytics"/);
 assert.match(html,/data-analytics-kind="publisher" data-period="daily"/);
 assert.match(html,/data-analytics-kind="publisher" data-period="weekly"/);
 assert.match(html,/data-analytics-kind="publisher" data-period="monthly"/);
 assert.match(html,/data-analytics-kind="advertiser" data-period="daily"/);
 assert.match(html,/data-analytics-kind="advertiser" data-period="weekly"/);
 assert.match(html,/data-analytics-kind="advertiser" data-period="monthly"/);
 assert.match(html,/\/api\/my\/publisher-analytics/);
 assert.match(html,/\/api\/my\/advertiser-analytics/);
 assert.match(html,/not a payable balance/);
 assert.match(html,/not a payment collected from or paid to you/);
});
test("partner analytics tables render API data with text nodes rather than dynamic HTML",()=>{
 const html=fs.readFileSync("public/partner-dashboard.html","utf8");
 assert.match(html,/function analyticsTable\(rootId,columns,rows\)/);
 assert.match(html,/el\.textContent=value/);
 assert.match(html,/root\.append\(table\)/);
});
