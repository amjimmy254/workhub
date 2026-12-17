const crypto = require("crypto");
const multer = require("multer");
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");

const profileUpload = multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1},fileFilter:(_req,file,cb)=>cb(null,["image/jpeg","image/png","image/webp"].includes(file.mimetype))});
function profileImageType(buffer){
  if(buffer.length>=3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff)return "image/jpeg";
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return "image/png";
  if(buffer.length>=12&&buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WEBP")return "image/webp";
  return null;
}
function profileStorage(){
  const {R2_ACCOUNT_ID,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY,R2_BUCKET_NAME}=process.env;
  if(!R2_ACCOUNT_ID||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY||!R2_BUCKET_NAME)throw Error("Profile photo storage is not configured yet.");
  return {client:new S3Client({region:"auto",endpoint:"https://"+R2_ACCOUNT_ID+".r2.cloudflarestorage.com",credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY}}),bucket:R2_BUCKET_NAME};
}
const parseProfileUpload=(req,res,next)=>profileUpload.single("photo")(req,res,err=>{
  if(err)return res.status(err.code==="LIMIT_FILE_SIZE"?413:400).json({error:err.code==="LIMIT_FILE_SIZE"?"Profile photos must be 5 MB or smaller.":"Choose one JPG, PNG or WEBP image."});
  next();
});

async function ensureWorkspaceSchema(pool) {
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS referral_code text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS date_of_birth date");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS phone_country_code text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS username text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS country text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS gender text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS city text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS skills text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS about text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_url text");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS members_username_lower_key ON members(lower(username)) WHERE username IS NOT NULL");
  await pool.query("CREATE TABLE IF NOT EXISTS member_memberships(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,plan_code text NOT NULL CHECK(plan_code IN ('basic','standard','premium')),amount numeric(12,2) NOT NULL CHECK(amount>0),starts_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,status text NOT NULL DEFAULT 'active' CHECK(status IN ('pending','active','expired','failed','cancelled')),payment_reference text UNIQUE,payment_transaction_id uuid,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_member_memberships_member_expiry ON member_memberships(member_id,expires_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS academy_lesson_progress(member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,lesson_id text NOT NULL,completed_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(member_id,lesson_id))");
  await pool.query("CREATE TABLE IF NOT EXISTS academy_certificates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL UNIQUE REFERENCES members(id) ON DELETE RESTRICT,certificate_number text NOT NULL UNIQUE,course_title text NOT NULL,score integer NOT NULL,issued_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("UPDATE members SET referral_code='WH'||upper(substr(replace(id::text,'-',''),1,8)) WHERE referral_code IS NULL");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS members_referral_code_key ON members(referral_code)");
  await pool.query("CREATE TABLE IF NOT EXISTS user_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),recipient_member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,title text NOT NULL,body text NOT NULL,category text NOT NULL DEFAULT 'general',read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_user_notifications_member_created ON user_notifications(recipient_member_id,created_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS support_tickets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,subject text NOT NULL,category text NOT NULL DEFAULT 'general',priority text NOT NULL DEFAULT 'normal',status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_support_tickets_status_updated ON support_tickets(status,updated_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS support_ticket_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,sender_member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,message text NOT NULL,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_created ON support_ticket_messages(ticket_id,created_at)");
  await pool.query("CREATE TABLE IF NOT EXISTS announcements(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text NOT NULL,body text NOT NULL,audience text NOT NULL DEFAULT 'all' CHECK(audience IN ('all','members','admins')),published boolean NOT NULL DEFAULT true,created_by uuid REFERENCES members(id) ON DELETE SET NULL,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_announcements_published ON announcements(published,created_at DESC)");
  // Task participation is free. Preserve historical participation and wallet ledger entries.
  await pool.query("ALTER TABLE task_templates ADD COLUMN IF NOT EXISTS auto_publish boolean NOT NULL DEFAULT false");
  await pool.query("ALTER TABLE task_templates DROP CONSTRAINT IF EXISTS task_templates_check");
  await pool.query("ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_participation_fee_check");
  await pool.query("ALTER TABLE task_participations DROP CONSTRAINT IF EXISTS task_participations_participation_fee_check");
  await pool.query("UPDATE task_templates SET participation_fee=0 WHERE participation_fee<>0");
  await pool.query("UPDATE tasks SET participation_fee=0 WHERE participation_fee<>0");
  await pool.query("ALTER TABLE task_templates DROP CONSTRAINT IF EXISTS task_templates_free_access_check");
  await pool.query("ALTER TABLE task_templates ADD CONSTRAINT task_templates_free_access_check CHECK (participation_fee=0)");
  await pool.query("ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_free_access_check");
  await pool.query("ALTER TABLE tasks ADD CONSTRAINT tasks_free_access_check CHECK (participation_fee=0)");
  await pool.query("ALTER TABLE task_participations DROP CONSTRAINT IF EXISTS task_participations_nonnegative_fee_check");
  await pool.query("ALTER TABLE task_participations ADD CONSTRAINT task_participations_nonnegative_fee_check CHECK (participation_fee>=0)");
}

function registerWorkspace(app, deps) {
  const {pool,auth,admin,tx,json,bcrypt} = deps;

  const academyLessons=[
    {id:"getting-started",title:"Getting started with WORKHUB",minutes:5,body:"WORKHUB connects members with clearly described digital assignments. Registration and task participation are free. Browse the signed-in Tasks area and only begin assignments that are published and available. Read the reward, deadline, deliverable and acceptance criteria before joining."},
    {id:"task-instructions",title:"Understanding task instructions",minutes:6,body:"Every task should explain its purpose, steps, required deliverable, deadline and acceptance criteria. Follow the instructions in order. If anything is unclear, ask WORKHUB support before submitting. Never invent results or claim work you did not complete."},
    {id:"quality-and-evidence",title:"Quality, accuracy and evidence",minutes:7,body:"Submit original, accurate work that meets every stated requirement. Check spelling, formatting, links and evidence before sending. Use only permitted methods and truthful evidence. Do not copy another member's work, use fake accounts, automate prohibited activity or manipulate results."},
    {id:"submissions-and-review",title:"Submitting work and review",minutes:5,body:"Submit your completed deliverable through the task page before its deadline. Your submission remains pending until reviewed. A reward is credited only after approval. Rejected work does not earn the advertised reward; read the feedback and contact support if you need clarification."},
    {id:"account-safety-and-earnings",title:"Account safety and earnings",minutes:5,body:"Keep your password private and use your own account. Never pay anyone to unlock a task or promise a guaranteed income. Pending earnings are not withdrawable until approved. Available earnings, membership withdrawal thresholds and payment-provider availability determine when a payout can be requested."},
    {id:"professional-communication",title:"Professional communication",minutes:5,body:"Communicate respectfully with task owners and support. Keep messages clear, factual and related to the assignment. Never share another member’s private information or make claims you cannot verify. Ask for clarification early when requirements are unclear."},
    {id:"time-management",title:"Planning and meeting deadlines",minutes:6,body:"Check the deadline before joining. Break the work into small steps, allow time to review your deliverable and submit before the deadline. If you cannot complete an assignment, contact support rather than submitting incomplete or misleading work."},
    {id:"digital-literacy",title:"Digital work and file handling",minutes:6,body:"Use common document and spreadsheet tools carefully. Name files clearly, check that links open, use accepted file formats and remove unrelated personal information from evidence. Keep a copy of your work until the review is complete."},
    {id:"quality-control",title:"Quality checks before submission",minutes:5,body:"Compare your finished work with every acceptance criterion. Check facts, spelling, calculations, formatting and evidence. Make sure the submission is your own work and that any sources or assets are permitted by the task instructions."},
    {id:"fair-work-practices",title:"Fair work and platform rules",minutes:5,body:"Use one genuine account and follow the provider’s rules. Do not use bots, fake engagement, duplicate accounts, copied work or fabricated screenshots. Violations may lead to rejected submissions or account review. Report suspicious tasks to WORKHUB support."}
  ];
  app.get("/api/academy",auth,async(req,res)=>{const [p,c]=await Promise.all([pool.query("SELECT lesson_id FROM academy_lesson_progress WHERE member_id=$1",[req.user.id]),pool.query("SELECT certificate_number,course_title,score,issued_at FROM academy_certificates WHERE member_id=$1",[req.user.id])]);return json(res,{courseTitle:"WORKHUB Academy: Work Ready",lessons:academyLessons,completed:p.rows.map(x=>x.lesson_id),certificate:c.rows[0]||null,passMark:80});});
  app.post("/api/academy/lessons/:id/complete",auth,async(req,res)=>{const lesson=academyLessons.find(x=>x.id===req.params.id);if(!lesson)return json(res,{error:"Academy lesson not found."},404);await pool.query("INSERT INTO academy_lesson_progress(member_id,lesson_id) VALUES($1,$2) ON CONFLICT(member_id,lesson_id) DO NOTHING",[req.user.id,lesson.id]);return json(res,{message:"Lesson marked complete."});});
  app.post("/api/academy/exam",auth,async(req,res)=>{try{const answers=req.body.answers;if(!Array.isArray(answers)||answers.length!==5)return json(res,{error:"Complete all five assessment questions."},400);const completed=await pool.query("SELECT lesson_id FROM academy_lesson_progress WHERE member_id=$1",[req.user.id]);if(academyLessons.some(x=>!completed.rows.some(y=>y.lesson_id===x.id)))return json(res,{error:"Complete every Academy lesson before taking the assessment."},400);const key=[1,2,0,1,0],score=Math.round(answers.reduce((n,a,i)=>n+(Number(a)===key[i]?1:0),0)/5*100);if(score<80)return json(res,{passed:false,score,message:"You need at least 80% to earn your certificate. Review the lessons and try again."});const cert=await tx(async c=>{const existing=await c.query("SELECT certificate_number,course_title,score,issued_at FROM academy_certificates WHERE member_id=$1",[req.user.id]);if(existing.rowCount)return existing.rows[0];const number="WH-A-"+crypto.randomBytes(5).toString("hex").toUpperCase();const r=await c.query("INSERT INTO academy_certificates(member_id,certificate_number,course_title,score) VALUES($1,$2,$3,$4) RETURNING certificate_number,course_title,score,issued_at",[req.user.id,number,"WORKHUB Academy: Work Ready",score]);return r.rows[0];});return json(res,{passed:true,score,certificate:cert,message:"Congratulations! You have earned your WORKHUB Academy certificate."});}catch(e){return json(res,{error:"The assessment could not be processed."},500);}});
  app.get("/api/academy/certificates/:number",async(req,res)=>{const r=await pool.query("SELECT c.certificate_number,c.course_title,c.score,c.issued_at,m.full_name FROM academy_certificates c JOIN members m ON m.id=c.member_id WHERE c.certificate_number=$1",[String(req.params.number||"").toUpperCase()]);if(!r.rowCount)return json(res,{valid:false},404);return json(res,{valid:true,certificate:r.rows[0]});});
  const membershipPlans=[
    {code:"basic",name:"BASIC",price:130,days:30,videoLimitPerDay:20,jobApplicationsPerMonth:0,description:"An entry package for members who want more earning activities.",features:["Watch and earn","Product promotion","20 videos per day","No job applications","Earnings dashboard","Application status tracking"]},
    {code:"standard",name:"STANDARD",price:450,days:60,videoLimitPerDay:60,jobApplicationsPerMonth:20,description:"More flexibility and access for active contributors.",features:["Everything in BASIC","60 videos per day","Up to 20 job applications per calendar month","Priority application review","Work-hour tracking","Withdrawal support"]},
    {code:"premium",name:"PREMIUM",price:950,days:90,videoLimitPerDay:null,jobApplicationsPerMonth:null,description:"Maximum access for dedicated freelancers.",features:["Everything in STANDARD","Unlimited job applications","Unlimited videos, subject to available inventory","Priority support","Advanced earnings analytics","Early access to new opportunities"]}
  ];
  app.get("/api/membership",auth,async(req,res)=>{
    await pool.query("UPDATE member_memberships SET status='expired',updated_at=now() WHERE member_id=$1 AND status='active' AND expires_at<=now()",[req.user.id]);
    const [active,history]=await Promise.all([
      pool.query("SELECT plan_code,amount,starts_at,expires_at FROM member_memberships WHERE member_id=$1 AND status='active' AND expires_at>now() ORDER BY expires_at DESC LIMIT 1",[req.user.id]),
      pool.query("SELECT plan_code,amount,status,created_at FROM member_memberships WHERE member_id=$1 ORDER BY created_at DESC LIMIT 20",[req.user.id])
    ]);
    const current=active.rows[0]||null;
    const plan=membershipPlans.find(x=>x.code===current?.plan_code)||null;
    const access=plan?{plan:plan.code,videoLimitPerDay:plan.videoLimitPerDay,jobApplicationsPerMonth:plan.jobApplicationsPerMonth}:{plan:"free",videoLimitPerDay:20,jobApplicationsPerMonth:0};
    return json(res,{plans:membershipPlans.map(({code,name,price,days,videoLimitPerDay,jobApplicationsPerMonth,description,features})=>({code,name,price,days,videoLimitPerDay,jobApplicationsPerMonth,description,features})),current:current?{plan:current.plan_code,amount:Number(current.amount),startsAt:current.starts_at,expiresAt:current.expires_at}:null,access,history:history.rows.map(x=>({plan:x.plan_code,amount:Number(x.amount),status:x.status,createdAt:x.created_at})),checkout:{available:false,provider:"M-PESA",message:"M-PESA membership checkout is not connected yet. No package payment can be accepted or activated."}});
  });
  app.post("/api/membership/checkout",auth,async(req,res)=>{
    return json(res,{error:"M-PESA membership checkout is not connected yet. No payment has been requested and no membership has been activated."},503);
  });
  app.get("/api/my/overview",auth,async(req,res)=>{
    const [a,b,c]=await Promise.all([
      pool.query("SELECT (SELECT COUNT(*)::int FROM task_participations WHERE member_id=$1) AS joined,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='pending') AS pending,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='approved') AS approved,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='rejected') AS rejected,(SELECT COALESCE(SUM(amount),0) FROM wallet_transactions WHERE member_id=$1 AND transaction_type='task_reward' AND direction='credit' AND status='confirmed') AS lifetime_earned",[req.user.id]),
      pool.query("SELECT transaction_type,direction,amount,description,created_at,status FROM wallet_transactions WHERE member_id=$1 ORDER BY created_at DESC LIMIT 6",[req.user.id]),
      pool.query("SELECT referral_code FROM members WHERE id=$1",[req.user.id])
    ]);
    return json(res,{stats:a.rows[0],activity:b.rows,membership:req.user.membership,referralCode:c.rows[0]?.referral_code||null});
  });
  app.get("/api/my/profile",auth,async(req,res)=>{const r=await pool.query("SELECT full_name,email,phone,phone_country_code,date_of_birth,referral_code,username,country,city,gender,skills,about,photo_url,created_at,email_verified_at,phone_verified_at FROM members WHERE id=$1",[req.user.id]);return json(res,{profile:r.rows[0]});});
  app.post("/api/my/profile/photo",auth,parseProfileUpload,async(req,res)=>{
    let storage,objectKey;
    try{
      if(!req.file)throw Error("Choose a JPG, PNG or WEBP photo from your device.");
      const detected=profileImageType(req.file.buffer);
      if(!detected||detected!==req.file.mimetype)throw Error("The selected file is not a valid supported image.");
      storage=profileStorage();
      const ext=detected==="image/jpeg"?"jpg":detected==="image/png"?"png":"webp";
      objectKey="member-profile/"+req.user.id+"/"+crypto.randomUUID()+"."+ext;
      await storage.client.send(new PutObjectCommand({Bucket:storage.bucket,Key:objectKey,Body:req.file.buffer,ContentType:detected,CacheControl:"private, no-store",Metadata:{member:String(req.user.id)}}));
      const old=(await pool.query("SELECT photo_url FROM members WHERE id=$1",[req.user.id])).rows[0]?.photo_url||"";
      await pool.query("UPDATE members SET photo_url=$1,updated_at=now() WHERE id=$2",["r2:"+objectKey,req.user.id]);
      if(old.startsWith("r2:")){try{await storage.client.send(new DeleteObjectCommand({Bucket:storage.bucket,Key:old.slice(3)}));}catch{}}
      return json(res,{message:"Profile photo updated.",photoUrl:"r2:"+objectKey},201);
    }catch(e){
      if(storage&&objectKey){try{await storage.client.send(new DeleteObjectCommand({Bucket:storage.bucket,Key:objectKey}));}catch{}}
      return json(res,{error:e.message||"Profile photo upload failed."},400);
    }
  });
  app.get("/api/my/profile/photo",auth,async(req,res)=>{
    try{
      const row=(await pool.query("SELECT photo_url FROM members WHERE id=$1",[req.user.id])).rows[0];
      if(!row?.photo_url?.startsWith("r2:"))return json(res,{error:"No uploaded profile photo was found."},404);
      const storage=profileStorage(),obj=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:row.photo_url.slice(3)}));
      const bytes=await obj.Body.transformToByteArray();
      res.set("Content-Type",obj.ContentType||"application/octet-stream").set("Content-Length",String(bytes.length)).set("Content-Disposition",'inline; filename="workhub-profile-photo"').set("Cache-Control","private, no-store").set("X-Content-Type-Options","nosniff");
      return res.status(200).end(Buffer.from(bytes));
    }catch(e){return json(res,{error:"Could not retrieve your profile photo."},503);}
  });
  app.patch("/api/my/profile",auth,async(req,res)=>{try{
    const b=req.body||{},name=String(b.fullName??b.name??"").trim(),username=String(b.username||"").trim().toLowerCase(),country=String(b.country||"").trim(),city=String(b.city||"").trim(),dob=String(b.dateOfBirth||"").trim(),gender=String(b.gender||"").trim(),skills=String(b.skills||"").trim(),about=String(b.about||"").trim(),photo=Object.prototype.hasOwnProperty.call(b,"photoUrl")?String(b.photoUrl||"").trim():null;
    if(name.length<2||name.length>120)throw Error("Full name must be between 2 and 120 characters.");
    if(!/^[a-z0-9_]{3,30}$/.test(username))throw Error("Username is required and must be 3–30 lowercase letters, numbers or underscores.");
    if(country.length>80||city.length>100||skills.length>1000||about.length>2000)throw Error("Check the country, city, skills and about fields.");
    if(dob){const d=new Date(dob+"T00:00:00Z");if(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==dob||d>new Date(new Date().toISOString().slice(0,10)+"T00:00:00Z"))throw Error("Enter a valid date of birth.");}
    if(gender&&!["female","male","other","prefer_not_to_say"].includes(gender))throw Error("Select a valid gender option.");
    if(photo){let u;try{u=new URL(photo);}catch{throw Error("Photo URL must be a valid HTTPS image address.");}if(u.protocol!=="https:"||u.username||u.password)throw Error("Photo URL must use HTTPS.");}
    await pool.query("UPDATE members SET full_name=$1,username=$2,country=NULLIF($3,''),city=NULLIF($4,''),date_of_birth=$5,gender=NULLIF($6,''),skills=NULLIF($7,''),about=NULLIF($8,''),photo_url=CASE WHEN $9::boolean THEN NULLIF($10,'') ELSE photo_url END,updated_at=now() WHERE id=$11",[name,username,country,city,dob||null,gender,skills,about,photo!==null,photo,req.user.id]);
    return json(res,{message:"Profile updated."});
  }catch(e){return json(res,{error:e.code==="23505"?"That username is already in use. Choose another one.":e.message},400);}});
  app.post("/api/my/password",auth,async(req,res)=>{try{const cur=String(req.body.currentPassword||""),next=String(req.body.newPassword||"");const r=await pool.query("SELECT password_hash FROM members WHERE id=$1",[req.user.id]);if(!await bcrypt.compare(cur,r.rows[0].password_hash))return json(res,{error:"Current password is incorrect."},400);if(next.length<10||next.length>100)return json(res,{error:"New password must be at least 10 characters."},400);await pool.query("UPDATE members SET password_hash=$1,updated_at=now() WHERE id=$2",[await bcrypt.hash(next,12),req.user.id]);return json(res,{message:"Password changed."});}catch(e){return json(res,{error:e.message},400);}});
  app.get("/api/my/notifications",auth,async(req,res)=>{const r=await pool.query("SELECT id,title,body,category,read_at,created_at FROM user_notifications WHERE recipient_member_id=$1 ORDER BY created_at DESC LIMIT 100",[req.user.id]);return json(res,{notifications:r.rows});});
  app.post("/api/my/notifications/:id/read",auth,async(req,res)=>{await pool.query("UPDATE user_notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND recipient_member_id=$2",[req.params.id,req.user.id]);return json(res,{message:"Marked read."});});
  app.post("/api/my/notifications/read-all",auth,async(req,res)=>{const r=await pool.query("UPDATE user_notifications SET read_at=now() WHERE recipient_member_id=$1 AND read_at IS NULL",[req.user.id]);return json(res,{message:"All notifications marked as read.",updated:r.rowCount});});
  app.get("/api/my/announcements",auth,async(req,res)=>{const r=await pool.query("SELECT id,title,body,created_at FROM announcements WHERE published=true AND audience IN ('all','members') ORDER BY created_at DESC LIMIT 50");return json(res,{announcements:r.rows});});
  app.get("/api/my/referrals",auth,async(req,res)=>{const [u,r]=await Promise.all([pool.query("SELECT referral_code FROM members WHERE id=$1",[req.user.id]),pool.query("SELECT r.status,r.reward_amount,r.created_at,m.full_name AS member_name FROM referrals r JOIN members m ON m.id=r.referred_member_id WHERE r.referrer_member_id=$1 ORDER BY r.created_at DESC LIMIT 100",[req.user.id])]);return json(res,{code:u.rows[0]?.referral_code,referrals:r.rows,notice:"Referral rewards are not active until a separately funded programme is published."});});
  app.get("/api/my/statements",auth,async(req,res)=>{const r=await pool.query("SELECT created_at,transaction_type,direction,amount,bucket,status,reference,description,balance_after FROM wallet_transactions WHERE member_id=$1 ORDER BY created_at DESC LIMIT 500",[req.user.id]);return json(res,{transactions:r.rows});});
  app.get("/api/my/tickets",auth,async(req,res)=>{const r=await pool.query("SELECT id,subject,category,priority,status,created_at,updated_at FROM support_tickets WHERE member_id=$1 ORDER BY updated_at DESC LIMIT 50",[req.user.id]);return json(res,{tickets:r.rows});});
  app.post("/api/my/tickets",auth,async(req,res)=>{try{const subject=String(req.body.subject||"").trim(),message=String(req.body.message||"").trim(),category=String(req.body.category||"general");if(subject.length<5||subject.length>120||message.length<15||message.length>4000)throw Error("Enter a clear subject and a message of at least 15 characters.");const t=await tx(async c=>{const x=await c.query("INSERT INTO support_tickets(member_id,subject,category) VALUES($1,$2,$3) RETURNING id",[req.user.id,subject,category]);await c.query("INSERT INTO support_ticket_messages(ticket_id,sender_member_id,message) VALUES($1,$2,$3)",[x.rows[0].id,req.user.id,message]);return x.rows[0];});return json(res,{message:"Ticket created.",ticketId:t.id},201);}catch(e){return json(res,{error:e.message},400);}});
  app.get("/api/my/tickets/:id",auth,async(req,res)=>{const t=await pool.query("SELECT id,subject,category,status,created_at FROM support_tickets WHERE id=$1 AND member_id=$2",[req.params.id,req.user.id]);if(!t.rowCount)return json(res,{error:"Ticket not found."},404);const m=await pool.query("SELECT x.message,x.created_at,u.full_name AS sender FROM support_ticket_messages x JOIN members u ON u.id=x.sender_member_id WHERE x.ticket_id=$1 ORDER BY x.created_at",[req.params.id]);return json(res,{ticket:t.rows[0],messages:m.rows});});
  app.get("/api/admin/members",auth,admin,async(req,res)=>{const q=String(req.query.q||"").trim().slice(0,80);const r=await pool.query("SELECT m.id,m.full_name,m.email,m.phone,m.role,m.account_status,m.created_at,COALESCE(w.service_balance,0) AS service_balance,COALESCE(w.earnings_balance,0) AS earnings_balance,(SELECT COALESCE(SUM(amount),0) FROM wallet_transactions wt WHERE wt.member_id=m.id AND wt.transaction_type='task_reward' AND wt.direction='credit' AND wt.status='confirmed') AS lifetime_earned,(SELECT count(*)::int FROM task_submissions s WHERE s.member_id=m.id) AS submissions FROM members m LEFT JOIN wallets w ON w.member_id=m.id WHERE m.role IN ('worker','member') AND ($1='' OR m.full_name ILIKE '%'||$1||'%' OR m.email ILIKE '%'||$1||'%' OR m.phone ILIKE '%'||$1||'%') ORDER BY m.created_at DESC LIMIT 200",[q]);return json(res,{members:r.rows});});
  app.get("/api/admin/reports",auth,admin,async(req,res)=>{const [d,t]=await Promise.all([pool.query("SELECT date_trunc('week',created_at AT TIME ZONE 'Africa/Nairobi') AS week,COUNT(*)::int AS transactions,COALESCE(SUM(CASE WHEN transaction_type='task_reward' AND direction='credit' THEN amount ELSE 0 END),0) AS rewards_paid,COALESCE(SUM(CASE WHEN transaction_type='task_fee' AND direction='debit' THEN amount ELSE 0 END),0) AS access_fees FROM wallet_transactions WHERE created_at>=now()-interval '12 weeks' GROUP BY 1 ORDER BY 1 DESC"),pool.query("SELECT (SELECT count(*)::int FROM members WHERE role IN ('worker','member')) AS members,(SELECT count(*)::int FROM tasks) AS tasks,(SELECT count(*)::int FROM task_submissions) AS submissions,(SELECT COALESCE(sum(amount),0) FROM wallet_transactions WHERE transaction_type='task_reward' AND direction='credit') AS rewards_paid,(SELECT COALESCE(sum(available_amount),0) FROM business_funds) AS available_business_funds,(SELECT COALESCE(sum(reserved_amount),0) FROM business_funds) AS reserved_rewards")]);return json(res,{daily:d.rows,totals:t.rows[0]});});
  app.get("/api/admin/payments",auth,admin,async(req,res)=>{const r=await pool.query("SELECT p.id,p.kind,p.reference,p.phone,p.amount,p.status,p.mpesa_receipt,p.created_at,m.full_name AS member_name FROM payment_transactions p JOIN members m ON m.id=p.member_id ORDER BY p.created_at DESC LIMIT 200");return json(res,{payments:r.rows});});
  app.get("/api/admin/audit",auth,admin,async(req,res)=>{const r=await pool.query("SELECT a.action,a.target_type,a.target_id,a.details,a.created_at,m.full_name AS admin_name FROM admin_audit_logs a LEFT JOIN members m ON m.id=a.admin_member_id ORDER BY a.created_at DESC LIMIT 200");return json(res,{events:r.rows});});
  app.get("/api/admin/tickets",auth,admin,async(req,res)=>{const r=await pool.query("SELECT t.id,t.subject,t.category,t.priority,t.status,t.created_at,t.updated_at,m.full_name AS member_name,m.email FROM support_tickets t JOIN members m ON m.id=t.member_id ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,t.updated_at DESC LIMIT 200");return json(res,{tickets:r.rows});});
  app.get("/api/admin/tickets/:id",auth,admin,async(req,res)=>{const [t,m]=await Promise.all([pool.query("SELECT t.*,u.full_name AS member_name FROM support_tickets t JOIN members u ON u.id=t.member_id WHERE t.id=$1",[req.params.id]),pool.query("SELECT x.message,x.created_at,u.full_name AS sender FROM support_ticket_messages x JOIN members u ON u.id=x.sender_member_id WHERE x.ticket_id=$1 ORDER BY x.created_at",[req.params.id])]);if(!t.rowCount)return json(res,{error:"Ticket not found."},404);return json(res,{ticket:t.rows[0],messages:m.rows});});
  app.post("/api/admin/tickets/:id/reply",auth,admin,async(req,res)=>{try{const message=String(req.body.message||"").trim(),status=String(req.body.status||"in_progress");if(message.length<2||message.length>4000||!["open","in_progress","resolved","closed"].includes(status))throw Error("Enter a reply and valid status.");await tx(async c=>{const t=(await c.query("SELECT member_id FROM support_tickets WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];if(!t)throw Error("Ticket not found.");await c.query("INSERT INTO support_ticket_messages(ticket_id,sender_member_id,message) VALUES($1,$2,$3)",[req.params.id,req.user.id,message]);await c.query("UPDATE support_tickets SET status=$1,updated_at=now() WHERE id=$2",[status,req.params.id]);await c.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Support replied',$2,'support')",[t.member_id,message.slice(0,500)]);});return json(res,{message:"Reply sent."});}catch(e){return json(res,{error:e.message},400);}});
  app.post("/api/admin/announcements",auth,admin,async(req,res)=>{try{const title=String(req.body.title||"").trim(),body=String(req.body.body||"").trim(),audience=String(req.body.audience||"all");if(title.length<4||title.length>120||body.length<10||body.length>5000||!["all","members","admins"].includes(audience))throw Error("Enter a valid title, message and audience.");const r=await pool.query("INSERT INTO announcements(title,body,audience,created_by) VALUES($1,$2,$3,$4) RETURNING id",[title,body,audience,req.user.id]);if(audience!=="admins")await pool.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) SELECT id,$1,$2,'announcement' FROM members WHERE role IN ('worker','member') AND account_status='active'",[title,body.slice(0,500)]);return json(res,{message:"Announcement published.",id:r.rows[0].id},201);}catch(e){return json(res,{error:e.message},400);}});
}

module.exports = {ensureWorkspaceSchema,registerWorkspace};
