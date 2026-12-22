"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Client}=require("pg");
const crypto=require("node:crypto");
const {refundPreMaturityHubstarContribution,reverseHubstarContribution,releaseMatureHubstarContributions}=require("../hubstar-reconciliation");

const url=process.env.TEST_DATABASE_URL;
if(!url)throw new Error("TEST_DATABASE_URL is required; refusing to run HUBSTAR database tests without an isolated test database.");
if(process.env.DATABASE_URL && new URL(url).host===new URL(process.env.DATABASE_URL).host && new URL(url).pathname===new URL(process.env.DATABASE_URL).pathname)
  throw new Error("Refusing to run HUBSTAR tests against DATABASE_URL.");

test("HUBSTAR reversal, idempotency, concurrency, rollback and 30-day release",async()=>{
 const schema="hubstar_test_"+crypto.randomBytes(6).toString("hex");
 const a=new Client({connectionString:url}),b=new Client({connectionString:url});
 await a.connect();await b.connect();
 const setup=async c=>c.query("SET search_path TO "+schema);
 try{
  await a.query("CREATE SCHEMA "+schema);await setup(a);await setup(b);
  await a.query(`
   CREATE TABLE business_funds(id uuid PRIMARY KEY,available_amount bigint NOT NULL);
   CREATE TABLE provider_leads(id uuid PRIMARY KEY,status text NOT NULL,paid_at timestamptz);
   CREATE TABLE hubstar_pool(singleton boolean PRIMARY KEY,balance_kes bigint NOT NULL,updated_at timestamptz DEFAULT now());
   CREATE TABLE hubstar_pool_ledger(
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),entry_type text NOT NULL,amount_kes bigint NOT NULL,
    provider_lead_id uuid,business_fund_id uuid,reversal_of_id uuid UNIQUE,reference text UNIQUE NOT NULL,
    details jsonb NOT NULL DEFAULT '{}',created_at timestamptz DEFAULT now(),released_at timestamptz,reversed_at timestamptz
   );
  `);
  const fund="10000000-0000-0000-0000-000000000001",lead="20000000-0000-0000-0000-000000000001",contrib="30000000-0000-0000-0000-000000000001";
  await a.query("INSERT INTO business_funds VALUES($1,500)",[fund]);
  await a.query("INSERT INTO provider_leads VALUES($1,'provider_confirmed',NULL)",[lead]);
  await a.query("INSERT INTO hubstar_pool VALUES(true,0)",[]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',75,$2,$3,'test-contribution')",[contrib,lead,fund]);
  await a.query("BEGIN");
  const first=await refundPreMaturityHubstarContribution(a,{id:lead,funding_id:fund},{provider:"test"});
  await a.query("COMMIT");
  assert.equal(first.refunded,true);assert.equal(first.amountKes,75);
  assert.equal(Number((await a.query("SELECT available_amount FROM business_funds WHERE id=$1",[fund])).rows[0].available_amount),575);
  assert.equal(Number((await a.query("SELECT count(*)::int n FROM hubstar_pool_ledger WHERE entry_type='commission_contribution_reversal'")).rows[0].n),1);
  await b.query("BEGIN");
  const duplicate=await refundPreMaturityHubstarContribution(b,{id:lead,funding_id:fund},{provider:"test-duplicate"});
  await b.query("COMMIT");
  assert.equal(duplicate.refunded,false);assert.equal(duplicate.reason,"already_reversed");
  assert.equal(Number((await a.query("SELECT available_amount FROM business_funds WHERE id=$1",[fund])).rows[0].available_amount),575);

  const lead2="20000000-0000-0000-0000-000000000002",contrib2="30000000-0000-0000-0000-000000000002";
  await a.query("INSERT INTO provider_leads VALUES($1,'provider_confirmed',NULL)",[lead2]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',40,$2,$3,'test-contribution-2')",[contrib2,lead2,fund]);
  await a.query("BEGIN");
  const firstConcurrent=await refundPreMaturityHubstarContribution(a,{id:lead2,funding_id:fund},{provider:"parallel-a"});
  await b.query("BEGIN");
  const secondConcurrent=refundPreMaturityHubstarContribution(b,{id:lead2,funding_id:fund},{provider:"parallel-b"});
  await a.query("COMMIT");
  const secondResult=await secondConcurrent;
  await b.query("COMMIT");
  assert.equal([firstConcurrent,secondResult].filter(x=>x.refunded).length,1);
  assert.equal(Number((await a.query("SELECT available_amount FROM business_funds WHERE id=$1",[fund])).rows[0].available_amount),615);

  const lead3="20000000-0000-0000-0000-000000000003",contrib3="30000000-0000-0000-0000-000000000003";
  await a.query("INSERT INTO provider_leads VALUES($1,'paid',now()-interval '31 days')",[lead3]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',25,$2,$3,'test-contribution-3')",[contrib3,lead3,fund]);
  await a.query("INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reference,reversed_at) VALUES('commission_contribution',90,$1,$2,'test-reversed-mature',now())",[lead3,fund]);
  const released=await releaseMatureHubstarContributions(a);
  assert.equal(released.released,1);assert.equal(released.amountKes,25);assert.equal(released.balanceKes,25);
  assert.ok((await a.query("SELECT released_at FROM hubstar_pool_ledger WHERE id=$1",[contrib3])).rows[0].released_at);

  await a.query("BEGIN");
  const maturedRecovery=await reverseHubstarContribution(a,{id:lead3,funding_id:fund},{provider:"matured-reversal"});
  await a.query("COMMIT");
  assert.equal(maturedRecovery.refunded,true);
  assert.equal(maturedRecovery.recoveredFrom,"hubstar_pool");
  assert.equal(Number((await a.query("SELECT balance_kes FROM hubstar_pool WHERE singleton=true")).rows[0].balance_kes),0);
  assert.equal(Number((await a.query("SELECT available_amount FROM business_funds WHERE id=$1",[fund])).rows[0].available_amount),640);

  const lead6="20000000-0000-0000-0000-000000000006",contrib6="30000000-0000-0000-0000-000000000006";
  await a.query("INSERT INTO provider_leads VALUES($1,'paid',now()-interval '31 days')",[lead6]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',15,$2,$3,'test-contribution-6')",[contrib6,lead6,fund]);
  await releaseMatureHubstarContributions(a);
  await a.query("UPDATE hubstar_pool SET balance_kes=0 WHERE singleton=true");
  const spentRecovery=await reverseHubstarContribution(a,{id:lead6,funding_id:fund},{provider:"matured-reversal-spent"});
  assert.equal(spentRecovery.refunded,false);
  assert.equal(spentRecovery.reason,"pool_spent");


  const lead4="20000000-0000-0000-0000-000000000004",contrib4="30000000-0000-0000-0000-000000000004";
  await a.query("INSERT INTO provider_leads VALUES($1,'paid',now()-interval '29 days 23 hours')",[lead4]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',35,$2,$3,'test-not-yet-mature')",[contrib4,lead4,fund]);
  const early=await releaseMatureHubstarContributions(a);
  assert.equal(early.released,0);

  const lead5="20000000-0000-0000-0000-000000000005",contrib5="30000000-0000-0000-0000-000000000005";
  await a.query("INSERT INTO provider_leads VALUES($1,'provider_confirmed',NULL)",[lead5]);
  await a.query("INSERT INTO hubstar_pool_ledger(id,entry_type,amount_kes,provider_lead_id,business_fund_id,reference) VALUES($1,'commission_contribution',10,$2,$3,'test-rollback')",[contrib5,lead5,fund]);
  await a.query("BEGIN");
  await refundPreMaturityHubstarContribution(a,{id:lead5,funding_id:fund},{provider:"rollback"});
  await a.query("ROLLBACK");
  assert.equal(Number((await a.query("SELECT available_amount FROM business_funds WHERE id=$1",[fund])).rows[0].available_amount),615);
  assert.equal(Number((await a.query("SELECT count(*)::int n FROM hubstar_pool_ledger WHERE entry_type='commission_contribution_reversal' AND provider_lead_id=$1",[lead5])).rows[0].n),0);
 } finally {
  await a.query("SET search_path TO public").catch(()=>{});
  await b.query("SET search_path TO public").catch(()=>{});
  await a.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE").catch(()=>{});
  await a.end();await b.end();
 }
});
