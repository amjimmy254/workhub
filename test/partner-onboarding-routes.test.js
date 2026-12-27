"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {registerPartnerOnboarding,ensurePartnerEmailLinkSchema}=require("../partner-onboarding-routes");

function harness({partner=true,active=true,found=true,publisherApplication=false}={}){
 const routes={};let used=false,verified=false;
 const memberId="123e4567-e89b-42d3-a456-426614174000";
 const app={post(path,...handlers){routes[path]=handlers.at(-1);}};
 const pool={async query(sql){assert.match(sql,/CREATE TABLE|CREATE INDEX/);return {rowCount:0,rows:[]};}};
 const db={async query(sql,args){
  if(sql.includes("SELECT member_id FROM partner_email_link_tokens"))return found&&!used?{rowCount:1,rows:[{member_id:memberId}]}:{rowCount:0,rows:[]};
  if(sql.includes("FROM members m WHERE m.id=$1"))return {rowCount:1,rows:[{id:memberId,partner_only:partner,account_status:active?"active":"inactive",has_partner_access:partner||publisherApplication}]};
  if(sql.includes("UPDATE members SET email_verified_at")){verified=true;return {rowCount:1,rows:[]};}
  if(sql.includes("UPDATE partner_email_link_tokens SET used_at")){used=true;return {rowCount:1,rows:[]};}
  throw Error("Unexpected SQL: "+sql);
 }};
 const json=(res,data,status=200)=>{res.data=data;res.statusCode=status;return res;};
 registerPartnerOnboarding(app,{pool,tx:fn=>fn(db),sendPartnerVerificationLink:async()=>{},authLimit:(req,res,next)=>next(),json,userById:async()=>({id:memberId}),tokenFor:()=> "signed-partner-session"});
 return {routes,json,state:()=>({used,verified})};
}
test("partner verification schema is created safely",async()=>{const calls=[];await ensurePartnerEmailLinkSchema({query:async sql=>calls.push(sql)});assert.equal(calls.length,2);assert.match(calls[0],/CREATE TABLE IF NOT EXISTS partner_email_link_tokens/);});
test("valid partner email link verifies once and returns a session",async()=>{
 const h=harness(),raw=crypto.randomBytes(32).toString("hex"),req={body:{token:raw}},res={};
 await h.routes["/api/partner/onboarding/verify-link"](req,res);
 assert.equal(res.statusCode,200);assert.equal(res.data.token,"signed-partner-session");assert.equal(h.state().verified,true);assert.equal(h.state().used,true);
});
test("active signed-in publisher with a linked application can use a partner access link",async()=>{
 const h=harness({partner:false,publisherApplication:true}),raw=crypto.randomBytes(32).toString("hex"),res={};
 await h.routes["/api/partner/onboarding/verify-link"]({body:{token:raw}},res);
 assert.equal(res.statusCode,200);assert.equal(res.data.token,"signed-partner-session");
});
test("malformed partner verification link is rejected",async()=>{
 const h=harness(),res={};await h.routes["/api/partner/onboarding/verify-link"]({body:{token:"not-a-token"}},res);
 assert.equal(res.statusCode,400);assert.match(res.data.error,/invalid|expired/i);
});
test("non-partner or inactive accounts cannot use a partner link",async()=>{
 for(const options of [{partner:false},{active:false}]){
  const h=harness(options),raw=crypto.randomBytes(32).toString("hex"),res={};
  await h.routes["/api/partner/onboarding/verify-link"]({body:{token:raw}},res);
  assert.equal(res.statusCode,400);assert.equal(h.state().verified,false);
 }
});
