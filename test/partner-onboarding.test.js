"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {registerPartnerOnboarding,internationalPhone}=require("../partner-onboarding-routes");

function setup({duplicate=false,partnerMatch=false}={}){
 const routes={},calls=[],sent=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.includes("JOIN publisher_applications"))return partnerMatch?{rowCount:1,rows:[{id:"partner-1",email:"alex@example.org"}]}:{rowCount:0,rows:[]};return duplicate?{rowCount:1,rows:[{id:"existing"}]}:{rowCount:0,rows:[]};}};
 const app={post:(path,...handlers)=>routes[path]=handlers};
 const tx=async fn=>fn({query:async(sql,params)=>{calls.push({sql,params});return{rowCount:1,rows:[]};}});
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 registerPartnerOnboarding(app,{pool,tx,sendPartnerVerificationLink:async(id,email,kind)=>sent.push({id,email,kind}),authLimit:(req,res,next)=>next(),json,userById:async id=>({id}),tokenFor:()=> "test-session"});
 return{handler:routes["/api/partner/onboarding/register"].at(-1),calls,sent};
}
function publisherBody(){
 return{applicationType:"publisher",account:{name:"Alex Example",username:"alexexample",country:"United Kingdom",countryCode:"+44",phone:"7700900123",email:"alex@example.org",password:"StrongPassword123",confirmPassword:"StrongPassword123",termsAccepted:true,privacyAccepted:true},application:{publisherName:"Example Apps",contactName:"Alex Example",propertyType:"website",websiteUrl:"https://example.org",platformDetails:"A web application with a dedicated offers page for signed-in adult users.",integrationMethods:"hosted_wall",trafficSources:"Organic search and direct visitors from established channels.",targetCountries:"United Kingdom and Ireland",monthlyVisitsRange:"1k_10k",audienceDescription:"Adults interested in productivity software and online learning.",placementDescription:"A clearly labelled offers section inside the signed-in application.",incentiveTraffic:"yes",privacyPolicyUrl:"https://example.org/privacy",ownershipConfirmed:true,consent:true}};
}
function response(){return{statusCode:200,body:null};}

test("partner verification accepts an active signed-in member with a linked publisher application",async()=>{
 const routes={},calls=[];
 const app={post:(path,...handlers)=>routes[path]=handlers};
 const pool={query:async(sql,params)=>{calls.push({sql,params});return{rowCount:0,rows:[]};}};
 const tx=async fn=>fn({query:async(sql,params)=>{
  calls.push({sql,params});
  if(sql.includes("SELECT member_id FROM partner_email_link_tokens"))return{rowCount:1,rows:[{member_id:"member-1"}]};
  if(sql.includes("FROM members m WHERE m.id=$1"))return{rowCount:1,rows:[{id:"member-1",partner_only:false,account_status:"active",has_partner_access:true}]};
  return{rowCount:1,rows:[]};
 }});
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 registerPartnerOnboarding(app,{pool,tx,sendPartnerVerificationLink:async()=>{},authLimit:(req,res,next)=>next(),json,userById:async id=>({id}),tokenFor:()=>"fresh-session"});
 const handler=routes["/api/partner/onboarding/verify-link"].at(-1),res=response();
 await handler({body:{token:"a".repeat(64)}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.token,"fresh-session");
 assert.ok(calls.some(x=>x.sql.includes("EXISTS(SELECT 1 FROM publisher_applications")));
});
test("international phone validation accepts a non-Kenyan country code",()=>{
 assert.deepEqual(internationalPhone("+44","07700900123"),{phone:"447700900123",countryCode:"+44"});
});
test("publisher onboarding creates a partner-only identity and application together",async()=>{
 const h=setup(),res=response();await h.handler({body:publisherBody()},res);
 assert.equal(res.statusCode,201);assert.equal(res.body.verificationRequired,true);assert.equal(res.body.applicationType,"publisher");
 const member=h.calls.find(x=>x.sql.includes("INSERT INTO members"));
 const application=h.calls.find(x=>x.sql.includes("INSERT INTO publisher_applications"));
 assert.ok(member);assert.ok(application);assert.equal(member.params[0],application.params[0]);
 assert.match(member.sql,/partner_only/);assert.equal(h.calls.some(x=>/INSERT INTO wallets/.test(x.sql)),false);
 assert.equal(h.sent.length,1);assert.equal(h.sent[0].email,"alex@example.org");assert.equal(h.sent[0].kind,"publisher");
});
test("advertiser onboarding creates an international partner account with its campaign request",async()=>{
 const h=setup(),res=response(),body={applicationType:"advertiser",account:{name:"Taylor Example",username:"taylorexample",country:"Canada",countryCode:"+1",phone:"4165550123",email:"taylor@example.ca",password:"StrongPassword123",confirmPassword:"StrongPassword123",termsAccepted:true,privacyAccepted:true},application:{businessName:"Example Research Inc",contactName:"Taylor Example",businessWebsite:"https://example.ca",campaignType:"market_research",objective:"Collect usability feedback on our new service.",audience:"Adults in Canada",brief:"Participants will complete a guided usability test and provide written feedback on the booking journey and accessibility of the service.",budgetKes:5000,startDate:"",consent:true}};
 await h.handler({body},res);
 assert.equal(res.statusCode,201);assert.ok(h.calls.some(x=>x.sql.includes("INSERT INTO advertiser_campaign_requests")));
});
test("duplicate identity is rejected without creating an application",async()=>{
 const h=setup({duplicate:true}),res=response();await h.handler({body:publisherBody()},res);
 assert.equal(res.statusCode,409);assert.equal(h.calls.filter(x=>x.sql.includes("INSERT INTO")).length,0);
});
test("invalid publisher details are rejected before account creation",async()=>{
 const body=publisherBody();body.application.websiteUrl="";body.application.platformDetails="too short";
 const h=setup(),res=response();await h.handler({body},res);
 assert.equal(res.statusCode,400);assert.equal(h.calls.filter(x=>x.sql.includes("INSERT INTO")).length,0);
});

test("partner onboarding silently rejects submissions that fill the hidden honeypot",async()=>{
 const h=setup(),res=response(),body=publisherBody();body.application.faxNumber="bot-filled";
 await h.handler({body},res);
 assert.equal(res.statusCode,202);
 assert.equal(h.calls.filter(x=>x.sql.includes("INSERT INTO")).length,0);
 assert.equal(h.sent.length,0);
});

test("partner dashboard access can be resent without resubmitting the application",async()=>{
 const h=setup({partnerMatch:true}),res=response(),route=h.calls;
 const routes={};const app={post:(path,...handlers)=>routes[path]=handlers};
 const pool={query:async(sql,params)=>{route.push({sql,params});return{rowCount:1,rows:[{id:"partner-1",email:"alex@example.org"}]};}};
 const sent=[];
 registerPartnerOnboarding(app,{pool,tx:async fn=>fn({query:async()=>({rowCount:1,rows:[]})}),sendPartnerVerificationLink:async(...args)=>sent.push(args),authLimit:(req,res,next)=>next(),json:(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;},userById:async id=>({id}),tokenFor:()=>"session"});
 const res2=response();
 await routes["/api/partner/onboarding/resend-link"].at(-1)({body:{email:"alex@example.org",applicationType:"publisher"}},res2);
 assert.equal(res2.statusCode,202);
 assert.equal(sent.length,1);
 assert.deepEqual(sent[0],["partner-1","alex@example.org","publisher"]);
});
