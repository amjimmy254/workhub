require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === "production" ? "" : "local-development-only-change-me");
if (!JWT_SECRET) throw new Error("JWT_SECRET must be configured in production.");
const db = new Database(process.env.DB_PATH || "workhub.sqlite");
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE COLLATE NOCASE,
 phone TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),
 service_balance INTEGER NOT NULL DEFAULT 0 CHECK(service_balance >= 0),
 earnings_balance INTEGER NOT NULL DEFAULT 0 CHECK(earnings_balance >= 0),
 pending_earnings INTEGER NOT NULL DEFAULT 0 CHECK(pending_earnings >= 0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS business_funds (
 id TEXT PRIMARY KEY, source_name TEXT NOT NULL, external_reference TEXT NOT NULL UNIQUE,
 gross_amount INTEGER NOT NULL CHECK(gross_amount > 0),
 available_amount INTEGER NOT NULL CHECK(available_amount >= 0),
 reserved_amount INTEGER NOT NULL DEFAULT 0 CHECK(reserved_amount >= 0),
 evidence_note TEXT NOT NULL, recorded_by TEXT NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS task_templates (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
 department TEXT NOT NULL, difficulty TEXT NOT NULL CHECK(difficulty IN ('Easy','Basic','Intermediate','Advanced','Expert')),
 participation_fee INTEGER NOT NULL CHECK(participation_fee >= 100),
 reward_amount INTEGER NOT NULL CHECK(reward_amount > 0),
 capacity INTEGER NOT NULL DEFAULT 1 CHECK(capacity > 0),
 business_purpose TEXT NOT NULL, deliverable TEXT NOT NULL,
 resource_description TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 0, created_by TEXT NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY, template_id TEXT REFERENCES task_templates(id),
 title TEXT NOT NULL, description TEXT NOT NULL, department TEXT NOT NULL,
 difficulty TEXT NOT NULL, participation_fee INTEGER NOT NULL CHECK(participation_fee >= 100),
 reward_amount INTEGER NOT NULL CHECK(reward_amount > 0), capacity INTEGER NOT NULL,
 claimed_count INTEGER NOT NULL DEFAULT 0, business_purpose TEXT NOT NULL,
 deliverable TEXT NOT NULL, resource_description TEXT NOT NULL,
 funding_id TEXT REFERENCES business_funds(id), reserved_reward_total INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','paused','completed','cancelled')),
 generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, approved_by TEXT REFERENCES users(id),
 published_at TEXT, closes_at TEXT
);
CREATE TABLE IF NOT EXISTS task_participations (
 id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id), user_id TEXT NOT NULL REFERENCES users(id),
 local_day TEXT NOT NULL, fee_paid INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'paid',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(task_id,user_id)
);
CREATE INDEX IF NOT EXISTS participation_daily_idx ON task_participations(user_id,local_day);
CREATE TABLE IF NOT EXISTS submissions (
 id TEXT PRIMARY KEY, participation_id TEXT NOT NULL UNIQUE REFERENCES task_participations(id),
 user_id TEXT NOT NULL REFERENCES users(id), task_id TEXT NOT NULL REFERENCES tasks(id),
 content TEXT NOT NULL, evidence_url TEXT, status TEXT NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','approved','rejected','needs_revision')),
 reviewed_by TEXT REFERENCES users(id), review_note TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS payment_intents (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('deposit','withdrawal')),
 reference TEXT NOT NULL UNIQUE, request_key TEXT UNIQUE,
 phone TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount > 0),
 provider_transaction_id TEXT UNIQUE, status TEXT NOT NULL
 CHECK(status IN ('initiating','pending','confirmed','paid','failed','review')),
 mpesa_receipt TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS wallet_ledger (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 bucket TEXT NOT NULL CHECK(bucket IN ('service','earnings')),
 entry_type TEXT NOT NULL, amount INTEGER NOT NULL,
 balance_after INTEGER NOT NULL, reference TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('pending','confirmed','reversed')),
 description TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS generation_runs (
 id TEXT PRIMARY KEY, started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 created_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, note TEXT
);
CREATE INDEX IF NOT EXISTS tasks_status_idx ON tasks(status,generated_at);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON submissions(status,created_at);
CREATE INDEX IF NOT EXISTS payment_user_idx ON payment_intents(user_id,created_at DESC);
`);

const FEE_BY_DIFFICULTY = { Easy:100, Basic:200, Intermediate:350, Advanced:500, Expert:1000 };
const DEPARTMENTS = ["Data Operations","Research","Content","Digital Testing","Creative","Quality Assurance"];
app.use(helmet({ contentSecurityPolicy: false }));
app.use("/api/", rateLimit({ windowMs:60000, limit:60, standardHeaders:true, legacyHeaders:false }));
app.use(express.static(path.join(__dirname,"public")));

function id(){ return crypto.randomUUID(); }
function normalizePhone(value){
 const raw=String(value||"").trim().replace(/[\s()+-]/g,"");
 const phone=raw.startsWith("0")?"254"+raw.slice(1):(raw.startsWith("7")||raw.startsWith("1"))?"254"+raw:raw;
 if(!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan M-Pesa number.");
 return phone;
}
function tokenFor(user){ return jwt.sign({sub:user.id,role:user.role},JWT_SECRET,{expiresIn:"7d"}); }
function auth(req,res,next){
 const raw=String(req.headers.authorization||"");
 const token=raw.startsWith("Bearer ")?raw.slice(7):"";
 try {
  const claims=jwt.verify(token,JWT_SECRET);
  const user=db.prepare("SELECT id,name,email,phone,role,service_balance,earnings_balance,pending_earnings FROM users WHERE id=?").get(claims.sub);
  if(!user) return res.status(401).json({error:"Please sign in again."});
  req.user=user; next();
 } catch { return res.status(401).json({error:"Authentication required."}); }
}
function admin(req,res,next){ if(req.user?.role!=="admin") return res.status(403).json({error:"Admin access required."}); next(); }
function sameOrigin(req){
 const origin=req.get("origin");
 if(!origin) return true;
 try { return new URL(origin).host===req.get("host"); } catch { return false; }
}
function json(res,data,status=200){ return res.status(status).set("Cache-Control","no-store").json(data); }
function localDay(){
 return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}
function providerHeaders(){
 const key=process.env.PALPLUSS_API_KEY;
 if(!key) throw new Error("PalPluss is not configured.");
 return {Authorization:"Basic "+Buffer.from(key+":").toString("base64"),"Content-Type":"application/json",Accept:"application/json"};
}
function callbackUrl(){ if(!process.env.WORKHUB_PUBLIC_URL) throw new Error("WORKHUB_PUBLIC_URL must be configured."); return new URL("/api/palpluss/webhook",process.env.WORKHUB_PUBLIC_URL).toString(); }
function verifySignature(raw,req){
 const secret=process.env.PALPLUSS_WEBHOOK_SECRET||"";
 const messageId=req.get("webhook-id")||"", timestamp=req.get("webhook-timestamp")||"", signatures=req.get("webhook-signature")||"";
 if(!secret.startsWith("whsec_")||!messageId||messageId.includes(".")||!/^\d+$/.test(timestamp)||!signatures) return false;
 const ts=Number(timestamp), now=Math.floor(Date.now()/1000);
 if(!Number.isSafeInteger(ts)||Math.abs(now-ts)>300) return false;
 const key=Buffer.from(secret.slice(6),"base64");
 if(key.length<24||key.length>64) return false;
 const expected=crypto.createHmac("sha256",key).update(messageId+"."+timestamp+"."+raw).digest();
 return signatures.split(" ").some(part=>{
  const [version,encoded,...extra]=part.split(",");
  if(version!=="v1"||!encoded||extra.length) return false;
  const supplied=Buffer.from(encoded,"base64");
  return supplied.length===expected.length&&crypto.timingSafeEqual(expected,supplied);
 });
}
async function verifiedProviderTransaction(transactionId){
 const base=(process.env.PALPLUSS_API_BASE_URL||"https://api.palpluss.com/v1").replace(/\/$/,"");
 const response=await fetch(base+"/transactions/"+encodeURIComponent(transactionId),{
  headers:providerHeaders(),cache:"no-store",signal:AbortSignal.timeout(15000)
 });
 if(!response.ok) throw new Error("Could not verify the transaction with PalPluss.");
 const payload=await response.json(); return payload?.data??payload;
}
function addLedger(userId,bucket,type,amount,balance,reference,description,status="confirmed"){
 db.prepare("INSERT INTO wallet_ledger(id,user_id,bucket,entry_type,amount,balance_after,reference,status,description) VALUES(?,?,?,?,?,?,?,?,?)")
  .run(id(),userId,bucket,type,amount,balance,reference,status,description);
}
function recordAdminSeed(){
 const email=String(process.env.ADMIN_EMAIL||"").trim().toLowerCase();
 const password=String(process.env.ADMIN_PASSWORD||"");
 if(!email||password.length<12) return;
 const exists=db.prepare("SELECT id FROM users WHERE email=?").get(email);
 if(!exists){
  const userId=id(), hash=bcrypt.hashSync(password,12);
  db.prepare("INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,'admin')")
   .run(userId,"WORKHUB Administrator",email,normalizePhone(process.env.ADMIN_PHONE||"0712345678"),hash);
 }
}
try { recordAdminSeed(); } catch(error) { console.error("ADMIN_SEED_NOT_CREATED",error.message); }

// Webhook is deliberately parsed as raw text before the normal JSON middleware.
app.post("/api/palpluss/webhook",express.text({type:"application/json",limit:"100kb"}),async(req,res)=>{
 try {
  const raw=typeof req.body==="string"?req.body:"";
  if(!verifySignature(raw,req)) return json(res,{error:"Invalid webhook signature."},401);
  const incoming=JSON.parse(raw);
  const hint=incoming?.transaction??incoming?.data?.transaction??incoming?.data??{};
  const transactionId=String(hint?.id??hint?.transaction_id??"");
  if(!/^[0-9a-f-]{36}$/i.test(transactionId)) return json(res,{received:true,ignored:true});
  const tx=await verifiedProviderTransaction(transactionId);
  if(String(tx?.id??tx?.transaction_id??"")!==transactionId) return json(res,{error:"Provider transaction identity mismatch."},409);
  const type=String(tx.type||"").toUpperCase(), status=String(tx.status||"").toUpperCase();
  const reference=String(tx.external_reference||"");
  const intent=db.prepare("SELECT * FROM payment_intents WHERE reference=?").get(reference);
  if(!intent) return json(res,{received:true,matched:false});
  if(Number(tx.amount)!==Number(intent.amount)||(tx.phone_number&&String(tx.phone_number)!==intent.phone))
   return json(res,{error:"Provider amount or phone does not match the payment intent."},409);
  if(intent.provider_transaction_id&&intent.provider_transaction_id!==transactionId)
   return json(res,{error:"Payment intent is linked to another provider transaction."},409);
  if(intent.kind==="deposit"&&type==="STK"&&status==="SUCCESS"){
   const run=db.transaction(()=>{
    const current=db.prepare("SELECT * FROM payment_intents WHERE id=?").get(intent.id);
    if(current.status==="confirmed") return false;
    if(!["initiating","pending"].includes(current.status)) return false;
    const user=db.prepare("SELECT service_balance FROM users WHERE id=?").get(intent.user_id);
    const next=user.service_balance+intent.amount;
    db.prepare("UPDATE users SET service_balance=? WHERE id=?").run(next,intent.user_id);
    db.prepare("UPDATE payment_intents SET provider_transaction_id=?,status='confirmed',mpesa_receipt=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
     .run(transactionId,tx.mpesa_receipt||null,intent.id);
    addLedger(intent.user_id,"service","deposit",intent.amount,next,"palpluss:deposit:"+transactionId,"Confirmed WORKHUB service-credit deposit");
    return true;
   }); run();
  } else if(intent.kind==="withdrawal"&&type==="B2C"&&["SUCCESS","FAILED","CANCELLED","EXPIRED"].includes(status)){
   const run=db.transaction(()=>{
    const current=db.prepare("SELECT * FROM payment_intents WHERE id=?").get(intent.id);
    if(["paid","failed"].includes(current.status)) return false;
    if(status==="SUCCESS"){
     db.prepare("UPDATE payment_intents SET provider_transaction_id=?,status='paid',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(transactionId,intent.id);
     db.prepare("UPDATE wallet_ledger SET status='confirmed' WHERE reference=? AND status='pending'").run("palpluss:withdrawal:"+intent.id);
    } else {
     const user=db.prepare("SELECT earnings_balance FROM users WHERE id=?").get(intent.user_id);
     const next=user.earnings_balance+intent.amount;
     db.prepare("UPDATE users SET earnings_balance=? WHERE id=?").run(next,intent.user_id);
     db.prepare("UPDATE payment_intents SET provider_transaction_id=?,status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(transactionId,intent.id);
     db.prepare("UPDATE wallet_ledger SET status='reversed' WHERE reference=? AND status='pending'").run("palpluss:withdrawal:"+intent.id);
     addLedger(intent.user_id,"earnings","withdrawal_refund",intent.amount,next,"palpluss:withdrawal-refund:"+intent.id,"Refund for failed M-Pesa withdrawal");
    }
    return true;
   }); run();
  } else if(["FAILED","CANCELLED","EXPIRED","REVERSED"].includes(status)){
   db.prepare("UPDATE payment_intents SET status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('initiating','pending')").run(intent.id);
  }
  return json(res,{received:true,verifiedStatus:status});
 } catch(error){ console.error("WORKHUB_WEBHOOK_ERROR",error); return json(res,{error:"Webhook processing failed; provider may retry."},500); }
});

app.use(express.json({limit:"150kb"}));

app.post("/api/auth/register",(req,res)=>{
 try {
  if(!sameOrigin(req)) return json(res,{error:"Request origin could not be verified."},403);
  const name=String(req.body.name||"").trim(), email=String(req.body.email||"").trim().toLowerCase();
  const phone=normalizePhone(req.body.phone), password=String(req.body.password||"");
  if(name.length<2||name.length>80||!/^\S+@\S+\.\S+$/.test(email)||password.length<10||password.length>100)
   return json(res,{error:"Enter your name, valid email, Kenyan phone and a password of at least 10 characters."},400);
  const userId=id();
  db.prepare("INSERT INTO users(id,name,email,phone,password_hash) VALUES(?,?,?,?,?)")
   .run(userId,name,email,phone,bcrypt.hashSync(password,12));
  const user=db.prepare("SELECT id,name,email,phone,role,service_balance,earnings_balance,pending_earnings FROM users WHERE id=?").get(userId);
  return json(res,{token:tokenFor(user),user},201);
 } catch(error){ return json(res,{error:error.code==="SQLITE_CONSTRAINT_UNIQUE"?"An account with that email or phone already exists.":error.message},400); }
});
app.post("/api/auth/login",(req,res)=>{
 const login=String(req.body.login||"").trim();
 const user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE OR phone=?").get(login,login);
 if(!user||!bcrypt.compareSync(String(req.body.password||""),user.password_hash)) return json(res,{error:"Invalid login details."},401);
 const safe={id:user.id,name:user.name,email:user.email,phone:user.phone,role:user.role,service_balance:user.service_balance,earnings_balance:user.earnings_balance,pending_earnings:user.pending_earnings};
 return json(res,{token:tokenFor(safe),user:safe});
});
app.get("/api/me",auth,(req,res)=>json(res,{user:req.user,limits:{tasksPerDay:10,completedOrJoinedToday:db.prepare("SELECT COUNT(*) AS n FROM task_participations WHERE user_id=? AND local_day=?").get(req.user.id,localDay()).n}}));
app.get("/api/tasks",auth,(req,res)=>{
 const tasks=db.prepare("SELECT id,title,description,department,difficulty,participation_fee,reward_amount,capacity,claimed_count,deliverable,resource_description,closes_at FROM tasks WHERE status='published' AND claimed_count<capacity ORDER BY generated_at DESC").all();
 json(res,{tasks,taskFees:FEE_BY_DIFFICULTY});
});
app.post("/api/tasks/:id/join",auth,(req,res)=>{
 try {
  const task=db.prepare("SELECT * FROM tasks WHERE id=? AND status='published'").get(req.params.id);
  if(!task) return json(res,{error:"Task is unavailable."},404);
  const day=localDay();
  const run=db.transaction(()=>{
   const already=db.prepare("SELECT id FROM task_participations WHERE task_id=? AND user_id=?").get(task.id,req.user.id);
   if(already) throw new Error("You have already joined this task.");
   const count=db.prepare("SELECT COUNT(*) AS n FROM task_participations WHERE user_id=? AND local_day=?").get(req.user.id,day).n;
   if(count>=10) throw new Error("Daily limit reached: maximum 10 task participations per day.");
   const user=db.prepare("SELECT service_balance FROM users WHERE id=?").get(req.user.id);
   if(user.service_balance<task.participation_fee) throw new Error("Insufficient service credits. Deposit through M-Pesa first.");
   if(task.claimed_count>=task.capacity) throw new Error("All places on this task have been taken.");
   const next=user.service_balance-task.participation_fee;
   db.prepare("UPDATE users SET service_balance=? WHERE id=?").run(next,req.user.id);
   const participationId=id();
   db.prepare("INSERT INTO task_participations(id,task_id,user_id,local_day,fee_paid,status) VALUES(?,?,?,?,?,'paid')")
    .run(participationId,task.id,req.user.id,day,task.participation_fee);
   db.prepare("UPDATE tasks SET claimed_count=claimed_count+1 WHERE id=?").run(task.id);
   addLedger(req.user.id,"service","task_service_fee",-task.participation_fee,next,"task-fee:"+participationId,"Fee for task resources: "+task.resource_description);
   return participationId;
  });
  const participationId=run();
  json(res,{message:"Task resources unlocked. Complete the assignment and submit your work for review.",participationId});
 } catch(error){ json(res,{error:error.message},400); }
});
app.post("/api/tasks/:id/submit",auth,(req,res)=>{
 try {
  const participation=db.prepare("SELECT * FROM task_participations WHERE task_id=? AND user_id=? AND status='paid'").get(req.params.id,req.user.id);
  if(!participation) return json(res,{error:"Pay for and join this task before submitting."},403);
  const content=String(req.body.content||"").trim(), evidence=String(req.body.evidenceUrl||"").trim();
  if(content.length<20||content.length>20000) return json(res,{error:"Submission must contain between 20 and 20,000 characters."},400);
  if(evidence&&!/^https:\/\//i.test(evidence)) return json(res,{error:"Evidence links must use HTTPS."},400);
  db.prepare("INSERT INTO submissions(id,participation_id,user_id,task_id,content,evidence_url) VALUES(?,?,?,?,?,?)")
   .run(id(),participation.id,req.user.id,req.params.id,content,evidence||null);
  json(res,{message:"Submission received for verification."},201);
 } catch(error){ json(res,{error:error.code==="SQLITE_CONSTRAINT_UNIQUE"?"A submission already exists for this task.":error.message},400); }
});
app.get("/api/wallet",auth,(req,res)=>{
 const recent=db.prepare("SELECT bucket,entry_type,amount,balance_after,reference,status,description,created_at FROM wallet_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT 30").all(req.user.id);
 const payments=db.prepare("SELECT kind,reference,phone,amount,status,mpesa_receipt,created_at FROM payment_intents WHERE user_id=? ORDER BY created_at DESC LIMIT 20").all(req.user.id);
 json(res,{serviceBalance:req.user.service_balance,earningsBalance:req.user.earnings_balance,pendingEarnings:req.user.pending_earnings,ledger:recent,payments});
});
app.post("/api/wallet/deposit",auth,async(req,res)=>{
 try {
  if(!sameOrigin(req)) return json(res,{error:"Request origin could not be verified."},403);
  if(process.env.WORKHUB_DEPOSITS_ENABLED!=="true") return json(res,{error:"M-Pesa deposits are not enabled yet."},503);
  const amount=Number(req.body.amount), phone=normalizePhone(req.body.phone);
  if(!Number.isSafeInteger(amount)||amount<100||amount>100000) return json(res,{error:"Deposit must be between KSh 100 and KSh 100,000."},400);
  const paymentId=id(), reference="WHDEP-"+paymentId;
  db.prepare("INSERT INTO payment_intents(id,user_id,kind,reference,phone,amount,status) VALUES(?,?,'deposit',?,?,?,'initiating')")
   .run(paymentId,req.user.id,reference,phone,amount);
  let response;
  try {
   response=await fetch((process.env.PALPLUSS_API_BASE_URL||"https://api.palpluss.com/v1").replace(/\/$/,"")+"/payments/stk",{
    method:"POST",headers:providerHeaders(),
    body:JSON.stringify({amount,phone,accountReference:reference,transactionDesc:"WORKHUB service-credit deposit",callbackUrl:callbackUrl()}),
    cache:"no-store",signal:AbortSignal.timeout(20000)
   });
  } catch {
   return json(res,{error:"STK result could not be confirmed. Check payment status before retrying.",reference},502);
  }
  const payload=await response.json().catch(()=>null);
  if(!response.ok){
   db.prepare("UPDATE payment_intents SET status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='initiating'").run(paymentId);
   return json(res,{error:payload?.message||payload?.error||"PalPluss could not start the M-Pesa prompt."},502);
  }
  const data=payload?.data??payload, txId=String(data?.transactionId??data?.transaction_id??"");
  if(!/^[0-9a-f-]{36}$/i.test(txId)) return json(res,{error:"Provider response lacks a valid transaction ID; payment requires reconciliation.",reference},502);
  db.prepare("UPDATE payment_intents SET provider_transaction_id=?,status='pending',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(txId,paymentId);
  json(res,{message:"M-Pesa prompt sent. Service credits are added only after provider confirmation.",reference,amount,currency:"KES"},202);
 } catch(error){ json(res,{error:error.message},400); }
});
app.post("/api/wallet/withdraw",auth,async(req,res)=>{
 try {
  if(!sameOrigin(req)) return json(res,{error:"Request origin could not be verified."},403);
  if(process.env.WORKHUB_WITHDRAWALS_ENABLED!=="true"||process.env.PALPLUSS_B2C_FEES_CONFIRMED!=="true"||process.env.WORKHUB_PALPLUSS_PAYOUTS_AUTHORIZED!=="true")
   return json(res,{error:"M-Pesa withdrawals require provider authorization, confirmed B2C fees and an explicit enable flag."},503);
  const key=String(req.get("Idempotency-Key")||"").trim();
  if(key.length<8||key.length>120) return json(res,{error:"A valid Idempotency-Key is required."},400);
  const amount=Number(req.body.amount), phone=normalizePhone(req.body.phone);
  if(!Number.isSafeInteger(amount)||amount<100||amount>100000) return json(res,{error:"Withdrawal must be between KSh 100 and KSh 100,000."},400);
  const existing=db.prepare("SELECT * FROM payment_intents WHERE user_id=? AND request_key=?").get(req.user.id,key);
  if(existing) return json(res,{message:"This withdrawal request was already received.",reference:existing.reference,status:existing.status},202);
  const paymentId=id(), reference="WHWD-"+paymentId;
  const reserve=db.transaction(()=>{
   const user=db.prepare("SELECT earnings_balance FROM users WHERE id=?").get(req.user.id);
   if(user.earnings_balance<amount) throw new Error("Insufficient approved earnings balance.");
   const next=user.earnings_balance-amount;
   db.prepare("UPDATE users SET earnings_balance=? WHERE id=?").run(next,req.user.id);
   db.prepare("INSERT INTO payment_intents(id,user_id,kind,reference,request_key,phone,amount,status) VALUES(?,?,'withdrawal',?,?,?,?,'initiating')")
    .run(paymentId,req.user.id,reference,key,phone,amount);
   addLedger(req.user.id,"earnings","withdrawal",-amount,next,"palpluss:withdrawal:"+paymentId,"Reserved M-Pesa withdrawal", "pending");
  });
  reserve();
  let response;
  try {
   response=await fetch((process.env.PALPLUSS_API_BASE_URL||"https://api.palpluss.com/v1").replace(/\/$/,"")+"/b2c/payouts",{
    method:"POST",headers:{...providerHeaders(),"Idempotency-Key":paymentId},
    body:JSON.stringify({amount,phone,currency:"KES",reference,description:"WORKHUB approved task earnings",callback_url:callbackUrl()}),
    cache:"no-store",signal:AbortSignal.timeout(20000)
   });
  } catch {
   return json(res,{error:"Payout response timed out. Funds remain reserved pending reconciliation.",reference,status:"initiating"},202);
  }
  const payload=await response.json().catch(()=>null);
  if(!response.ok){
   if(response.status>=400&&response.status<500){
    const refund=db.transaction(()=>{
     const user=db.prepare("SELECT earnings_balance FROM users WHERE id=?").get(req.user.id);
     const next=user.earnings_balance+amount;
     db.prepare("UPDATE users SET earnings_balance=? WHERE id=?").run(next,req.user.id);
     db.prepare("UPDATE payment_intents SET status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(paymentId);
     db.prepare("UPDATE wallet_ledger SET status='reversed' WHERE reference=? AND status='pending'").run("palpluss:withdrawal:"+paymentId);
     addLedger(req.user.id,"earnings","withdrawal_refund",amount,next,"palpluss:withdrawal-refund:"+paymentId,"Refund for rejected M-Pesa payout");
    }); refund();
    return json(res,{error:payload?.message||payload?.error||"PalPluss rejected the payout; reserved earnings were refunded."},502);
   }
   return json(res,{error:"Provider error; earnings remain reserved pending reconciliation.",reference,status:"initiating"},202);
  }
  const data=payload?.data??payload, txId=String(data?.transactionId??data?.transaction_id??"");
  if(!/^[0-9a-f-]{36}$/i.test(txId)) return json(res,{error:"Provider accepted the payout but returned no transaction ID. Funds remain reserved.",reference},202);
  db.prepare("UPDATE payment_intents SET provider_transaction_id=?,status='pending',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(txId,paymentId);
  json(res,{message:"Withdrawal submitted. Earnings remain reserved until PalPluss confirms the result.",reference,status:"pending"},202);
 } catch(error){ json(res,{error:error.message},400); }
});

app.get("/api/admin/overview",auth,admin,(req,res)=>{
 const counts={
  members:db.prepare("SELECT COUNT(*) n FROM users WHERE role='member'").get().n,
  draftTasks:db.prepare("SELECT COUNT(*) n FROM tasks WHERE status='draft'").get().n,
  publishedTasks:db.prepare("SELECT COUNT(*) n FROM tasks WHERE status='published'").get().n,
  pendingSubmissions:db.prepare("SELECT COUNT(*) n FROM submissions WHERE status='pending'").get().n,
  pendingWithdrawals:db.prepare("SELECT COUNT(*) n FROM payment_intents WHERE kind='withdrawal' AND status IN ('initiating','pending')").get().n
 };
 json(res,{counts,departments:DEPARTMENTS,feeTiers:FEE_BY_DIFFICULTY});
});
app.post("/api/admin/funds",auth,admin,(req,res)=>{
 try {
  const source=String(req.body.sourceName||"").trim(), reference=String(req.body.externalReference||"").trim();
  const amount=Number(req.body.amount), note=String(req.body.evidenceNote||"").trim();
  if(source.length<3||reference.length<6||!Number.isSafeInteger(amount)||amount<1||note.length<10)
   return json(res,{error:"Provide the revenue source, unique external reference, amount and evidence note."},400);
  const fundId=id();
  db.prepare("INSERT INTO business_funds(id,source_name,external_reference,gross_amount,available_amount,evidence_note,recorded_by) VALUES(?,?,?,?,?,?,?)")
   .run(fundId,source,reference,amount,amount,note,req.user.id);
  json(res,{message:"External business revenue recorded. It is available to fund worker rewards.",fundId},201);
 } catch(error){ json(res,{error:error.code==="SQLITE_CONSTRAINT_UNIQUE"?"That revenue reference already exists.":error.message},400); }
});
app.post("/api/admin/templates",auth,admin,(req,res)=>{
 try {
  const body=req.body, difficulty=String(body.difficulty||"");
  const fee=Number(body.participationFee), reward=Number(body.rewardAmount), capacity=Number(body.capacity||1);
  const fields=["title","description","department","businessPurpose","deliverable","resourceDescription"];
  for(const field of fields) if(String(body[field]||"").trim().length<5) throw new Error("Complete all task-template fields, including commercial purpose and resources.");
  if(!DEPARTMENTS.includes(body.department)||!FEE_BY_DIFFICULTY[difficulty]||!Number.isSafeInteger(fee)||fee<FEE_BY_DIFFICULTY[difficulty]||!Number.isSafeInteger(reward)||reward<1||!Number.isSafeInteger(capacity)||capacity<1||capacity>500)
   throw new Error("Invalid task difficulty, fee, reward or capacity.");
  const templateId=id();
  db.prepare("INSERT INTO task_templates(id,title,description,department,difficulty,participation_fee,reward_amount,capacity,business_purpose,deliverable,resource_description,active,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,1,?)")
   .run(templateId,body.title,body.description,body.department,difficulty,fee,reward,capacity,body.businessPurpose,body.deliverable,body.resourceDescription,req.user.id);
  json(res,{message:"Task template saved. The hourly generator can now create draft assignments.",templateId},201);
 } catch(error){ json(res,{error:error.message},400); }
});
app.post("/api/admin/tasks/:id/approve",auth,admin,(req,res)=>{
 try {
  const run=db.transaction(()=>{
   const task=db.prepare("SELECT * FROM tasks WHERE id=? AND status='draft'").get(req.params.id);
   if(!task) throw new Error("Draft task not found.");
   const fund=db.prepare("SELECT * FROM business_funds WHERE id=?").get(req.body.fundingId);
   if(!fund) throw new Error("Select a verified external business-revenue fund.");
   const total=task.reward_amount*task.capacity;
   if(fund.available_amount<total) throw new Error("The selected business-revenue fund does not have enough unallocated money to cover all task rewards.");
   db.prepare("UPDATE business_funds SET available_amount=available_amount-?,reserved_amount=reserved_amount+? WHERE id=?").run(total,total,fund.id);
   db.prepare("UPDATE tasks SET funding_id=?,reserved_reward_total=?,status='published',approved_by=?,published_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(fund.id,total,req.user.id,task.id);
  }); run();
  json(res,{message:"Task published with its full worker-reward budget reserved."});
 } catch(error){ json(res,{error:error.message},400); }
});
app.post("/api/admin/submissions/:id/review",auth,admin,(req,res)=>{
 try {
  const decision=String(req.body.decision||""), note=String(req.body.note||"").trim();
  if(!["approved","rejected","needs_revision"].includes(decision)) return json(res,{error:"Invalid review decision."},400);
  const run=db.transaction(()=>{
   const sub=db.prepare("SELECT s.*,t.reward_amount,t.funding_id,t.reserved_reward_total FROM submissions s JOIN tasks t ON t.id=s.task_id WHERE s.id=?").get(req.params.id);
   if(!sub||sub.status!=="pending") throw new Error("Pending submission not found.");
   if(decision==="approved"){
    const fund=db.prepare("SELECT * FROM business_funds WHERE id=?").get(sub.funding_id);
    if(!fund||fund.reserved_amount<sub.reward_amount) throw new Error("Reserved reward funding is missing.");
    const user=db.prepare("SELECT earnings_balance FROM users WHERE id=?").get(sub.user_id);
    const next=user.earnings_balance+sub.reward_amount;
    db.prepare("UPDATE users SET earnings_balance=? WHERE id=?").run(next,sub.user_id);
    db.prepare("UPDATE business_funds SET reserved_amount=reserved_amount-? WHERE id=?").run(sub.reward_amount,fund.id);
    addLedger(sub.user_id,"earnings","task_reward",sub.reward_amount,next,"task-reward:"+sub.id,"Approved reward for task "+sub.task_id);
    db.prepare("UPDATE tasks SET reserved_reward_total=MAX(0,reserved_reward_total-?) WHERE id=?").run(sub.reward_amount,sub.task_id);
   }
   db.prepare("UPDATE submissions SET status=?,reviewed_by=?,review_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(decision,req.user.id,note,sub.id);
  }); run();
  json(res,{message:"Submission review saved. Approved rewards are credited from reserved business revenue."});
 } catch(error){ json(res,{error:error.message},400); }
});
app.post("/api/internal/tasks/generate",(req,res)=>{
 const secret=String(req.get("x-workhub-cron-secret")||"");
 if(!process.env.WORKHUB_CRON_SECRET||!crypto.timingSafeEqual(Buffer.from(secret.padEnd(128," ").slice(0,128)),Buffer.from(String(process.env.WORKHUB_CRON_SECRET).padEnd(128," ").slice(0,128))))
  return json(res,{error:"Unauthorized scheduler request."},401);
 try {
  const runId=id();
  const run=db.transaction(()=>{
   let created=0;
   const templates=db.prepare("SELECT * FROM task_templates WHERE active=1 ORDER BY created_at ASC").all();
   for(const template of templates){
    const open=db.prepare("SELECT id FROM tasks WHERE template_id=? AND status IN ('draft','published') LIMIT 1").get(template.id);
    if(open) continue;
    const taskId=id();
    db.prepare("INSERT INTO tasks(id,template_id,title,description,department,difficulty,participation_fee,reward_amount,capacity,business_purpose,deliverable,resource_description,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?, 'draft')")
     .run(taskId,template.id,template.title,template.description,template.department,template.difficulty,template.participation_fee,template.reward_amount,template.capacity,template.business_purpose,template.deliverable,template.resource_description);
    created++;
   }
   db.prepare("INSERT INTO generation_runs(id,created_count,status,note) VALUES(?,?,?,?)").run(runId,created,"success","Drafts require admin approval and independent reward funding before publication.");
   return created;
  });
  json(res,{runId,createdDrafts:run(),message:"Hourly task generation completed. No task was published automatically."});
 } catch(error){ json(res,{error:error.message},500); }
});
app.get("/api/admin/queue",auth,admin,(req,res)=>{
 json(res,{
  drafts:db.prepare("SELECT * FROM tasks WHERE status='draft' ORDER BY generated_at DESC LIMIT 100").all(),
  submissions:db.prepare("SELECT s.*,u.name AS worker_name,t.title AS task_title,t.reward_amount FROM submissions s JOIN users u ON u.id=s.user_id JOIN tasks t ON t.id=s.task_id WHERE s.status='pending' ORDER BY s.created_at ASC LIMIT 100").all(),
  funds:db.prepare("SELECT id,source_name,external_reference,gross_amount,available_amount,reserved_amount,created_at FROM business_funds ORDER BY created_at DESC LIMIT 100").all()
 });
});
app.get("/api/health",(req,res)=>json(res,{ok:true,service:"WORKHUB Kenya",time:new Date().toISOString()}));

const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log("WORKHUB listening on port "+port));
