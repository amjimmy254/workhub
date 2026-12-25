const test=require("node:test");
const assert=require("node:assert/strict");
const {registerPublisherPlacementRequestRoutes,ensurePublisherPlacementRequestSchema}=require("../publisher-placement-requests");

function harness(pool){
 const routes={};
 const app={get:(p,...h)=>routes["GET "+p]=h,post:(p,...h)=>routes["POST "+p]=h,patch:(p,...h)=>routes["PATCH "+p]=h};
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 const pass=(req,res,next)=>next();
 registerPublisherPlacementRequestRoutes(app,{pool,auth:pass,admin:pass,json});
 return routes;
}
const response=()=>({statusCode:200,body:null});
const valid={campaignId:"22222222-2222-4222-8222-222222222222",propertyId:"11111111-1111-4111-8111-111111111111",placementName:"Member resources page",placementDescription:"A clearly labelled placement inside the verified publisher property for relevant visitors.",landingUrl:"https://publisher.example/offers"};

test("publisher placement request requires active approved workspace and verified property",async()=>{
 let calls=0;
 const pool={query:async(sql)=>{calls++;if(sql.includes("FROM publisher_applications a"))return{rowCount:0,rows:[]};throw Error("Should stop at workspace gate");}};
 const h=harness(pool)["POST /api/my/publisher-placement-requests"].at(-1),res=response();
 await h({body:valid,user:{id:"member-1"}},res);
 assert.equal(res.statusCode,403);
 assert.equal(calls,1);
});

test("publisher placement request rejects unsafe destination URLs",async()=>{
 const pool={query:async()=>{throw Error("Database should not be queried");}};
 const h=harness(pool)["POST /api/my/publisher-placement-requests"].at(-1),res=response();
 await h({body:{...valid,landingUrl:"http://publisher.example/offers"},user:{id:"member-1"}},res);
 assert.equal(res.statusCode,400);
});

test("publisher placement request checks campaign launch reserve before inserting",async()=>{
 const calls=[];
 const pool={query:async(sql)=>{calls.push(sql);if(sql.includes("FROM publisher_applications a"))return{rowCount:1,rows:[{id:"app-1",status:"approved",access_status:"active"}]};if(sql.includes("FROM publisher_properties"))return{rowCount:1,rows:[{id:valid.propertyId,hostname:"publisher.example"}]};if(sql.includes("FROM advertiser_campaigns c JOIN campaign_launch_controls"))return{rowCount:0,rows:[]};throw Error("No insert should occur");}};
 const h=harness(pool)["POST /api/my/publisher-placement-requests"].at(-1),res=response();
 await h({body:valid,user:{id:"member-1"}},res);
 assert.equal(res.statusCode,409);
 assert.ok(calls.some(x=>x.includes("campaign_finance_journals")));
});

test("publisher placement request is member-scoped and reports review queue separately",async()=>{
 let params;
 const pool={query:async(sql,p)=>{params=p;return{rowCount:0,rows:[]};}};
 const h=harness(pool)["GET /api/my/publisher-placement-requests"].at(-1),res=response();
 await h({user:{id:"member-2"}},res);
 assert.deepEqual(params,["member-2"]);
 assert.deepEqual(res.body.requests,[]);
});

test("admin review endpoint is registered and requires an explicit review status",async()=>{
 const pool={query:async()=>{throw Error("Invalid status must not query DB");}};
 const h=harness(pool)["PATCH /api/admin/publisher/placement-requests/:id"].at(-1),res=response();
 await h({params:{id:"request-1"},body:{status:"live"},user:{id:"admin-1"}},res);
 assert.equal(res.statusCode,400);
});

test("placement request schema enforces member/property/campaign relationships and unique open requests",async()=>{
 const statements=[];
 await ensurePublisherPlacementRequestSchema({query:async(sql)=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements[0].includes("REFERENCES publisher_applications"));
 assert.ok(statements[0].includes("REFERENCES publisher_properties"));
 assert.ok(statements[0].includes("REFERENCES advertiser_campaigns"));
 assert.ok(statements.some(x=>x.includes("CREATE UNIQUE INDEX")&&x.includes("status IN ('requested','reviewing','approved')")));
});
