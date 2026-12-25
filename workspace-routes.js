const crypto = require("crypto");
async function ensureWorkspaceSchema(pool) {
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS referral_code text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS date_of_birth date");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS phone_country_code text");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS email_verified_at timestamptz");
  await pool.query("CREATE TABLE IF NOT EXISTS email_verification_codes(member_id uuid PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,code_hash text NOT NULL,expires_at timestamptz NOT NULL,attempts integer NOT NULL DEFAULT 0,last_sent_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE TABLE IF NOT EXISTS password_reset_tokens(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,token_hash text NOT NULL UNIQUE,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS password_reset_tokens_member_idx ON password_reset_tokens(member_id)");
  await pool.query("ALTER TABLE members ADD COLUMN IF NOT EXISTS auth_token_version integer NOT NULL DEFAULT 0");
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
  await pool.query("ALTER TABLE academy_certificates ADD COLUMN IF NOT EXISTS course_key text NOT NULL DEFAULT 'work-ready'");
  await pool.query("ALTER TABLE academy_certificates DROP CONSTRAINT IF EXISTS academy_certificates_member_id_key");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS academy_certificates_member_course_key ON academy_certificates(member_id,course_key)");
  await pool.query("CREATE TABLE IF NOT EXISTS academy_reward_pools(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),course_key text NOT NULL UNIQUE,course_title text NOT NULL,reward_amount numeric(12,2) NOT NULL CHECK(reward_amount>0),max_awards integer NOT NULL CHECK(max_awards>0),awarded_count integer NOT NULL DEFAULT 0 CHECK(awarded_count>=0),funding_id uuid NOT NULL REFERENCES business_funds(id) ON DELETE RESTRICT,reserved_remaining numeric(12,2) NOT NULL CHECK(reserved_remaining>=0),active boolean NOT NULL DEFAULT true,created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("ALTER TABLE academy_reward_pools DROP CONSTRAINT IF EXISTS academy_reward_pools_course_key_key");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS academy_reward_pools_one_active_course_key ON academy_reward_pools(course_key) WHERE active=true");
  await pool.query("CREATE TABLE IF NOT EXISTS academy_reward_awards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),pool_id uuid NOT NULL REFERENCES academy_reward_pools(id) ON DELETE RESTRICT,member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,course_key text NOT NULL,certificate_number text NOT NULL UNIQUE,amount numeric(12,2) NOT NULL CHECK(amount>0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(member_id,course_key))");
  await pool.query("ALTER TABLE wallet_transactions DROP CONSTRAINT IF EXISTS wallet_transactions_transaction_type_check");
  await pool.query("ALTER TABLE wallet_transactions ADD CONSTRAINT wallet_transactions_transaction_type_check CHECK (transaction_type IN ('deposit','task_fee','task_reward','withdrawal','refund','referral_reward','adjustment','daily_checkin_reward','academy_reward'))");
  await pool.query("UPDATE members SET referral_code='WH'||upper(substr(replace(id::text,'-',''),1,8)) WHERE referral_code IS NULL");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS members_referral_code_key ON members(referral_code)");
  await pool.query("CREATE TABLE IF NOT EXISTS user_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),recipient_member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,title text NOT NULL,body text NOT NULL,category text NOT NULL DEFAULT 'general',read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_user_notifications_member_created ON user_notifications(recipient_member_id,created_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS support_tickets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,subject text NOT NULL,category text NOT NULL DEFAULT 'general',priority text NOT NULL DEFAULT 'normal',status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS linked_submission_id uuid REFERENCES task_submissions(id) ON DELETE SET NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_support_tickets_linked_submission ON support_tickets(linked_submission_id) WHERE linked_submission_id IS NOT NULL");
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
  const {pool,auth,admin,tx,json,bcrypt,ledger} = deps;

  const academyCourses = {
    "digital-skills": {
      key:"digital-skills", title:"Digital Skills & Online Work", category:"Digital Skills",
      description:"Build the core skills needed to work safely and professionally online.", durationMinutes:35,
      lessons:[
        {id:"online-work-basics",title:"Understanding online work",minutes:8,body:"Learn the difference between genuine remote work, freelance services, surveys and misleading income promises. Check who is offering the work, what the deliverable is, how payment is earned and what evidence is required. Never pay a fee to unlock a job."},
        {id:"digital-professionalism",title:"Digital professionalism",minutes:8,body:"Use a clear professional name, a concise skills summary and respectful communication. Keep your account details accurate, protect passwords and one-time codes, and never impersonate another person or create fake accounts."},
        {id:"research-and-communication",title:"Research and communication",minutes:9,body:"Follow instructions carefully, use reliable sources, record where information came from and write concise updates. If a task is unclear, ask a specific question before starting rather than guessing or inventing facts."},
        {id:"practical-profile",title:"Practical: prepare your online-work profile",minutes:10,body:"Prepare a short profile summary describing your real skills, tools you can use and the type of digital work you can complete. Include one example of a task you could perform and explain how you would check its quality. Do not include passwords or private identity documents."}
      ],
      questions:[
        {q:"What is the safest way to judge an online work opportunity?",o:["Pay an activation fee first","Check the organisation, task requirements and payment terms","Trust any guaranteed-income claim"],a:1},
        {q:"What belongs in a professional skills profile?",o:["Only skills and experience you genuinely have","Invented certificates","Another person's work history"],a:0},
        {q:"What should you do when task instructions are unclear?",o:["Guess and submit","Copy another worker","Ask the task owner for clarification"],a:2},
        {q:"How should you protect your WORKHUB account?",o:["Share your one-time code","Keep credentials private and use a strong password","Reuse a public password"],a:1},
        {q:"What makes a work sample trustworthy?",o:["It is your own work and accurately described","It is copied without permission","It claims results you did not achieve"],a:0}
      ]
    },
    "data-entry": {
      key:"data-entry", title:"Data Entry & Spreadsheet Skills", category:"Data Operations",
      description:"Practise accurate data entry, spreadsheet organisation and basic quality checks.", durationMinutes:40,
      lessons:[
        {id:"data-entry-principles",title:"Accurate data entry",minutes:9,body:"Enter information exactly as supplied. Preserve spelling, dates, reference numbers and required formats. Do not guess missing values. Use a consistent method and flag unclear or conflicting records for review."},
        {id:"spreadsheet-structure",title:"Spreadsheet structure",minutes:10,body:"Use one clear header row, keep each record on its own row and place one type of information in each column. Avoid merged cells in working datasets. Use consistent date, currency and number formats."},
        {id:"sorting-and-validation",title:"Sorting, filters and validation",minutes:10,body:"Sort complete tables rather than isolated columns. Use filters to inspect subsets, validation to reduce entry mistakes and formulas only when you understand their effect. Keep an untouched source copy before making major changes."},
        {id:"practical-data-check",title:"Practical: clean a small dataset",minutes:11,body:"Create a small sample table with columns for name, date, category and amount. Check for blank fields, duplicate rows and inconsistent formats. Describe the corrections you would make and how you would preserve the original data. Use fictional sample information only."}
      ],
      questions:[
        {q:"What should you do when a source record has a missing value?",o:["Invent a value","Leave it blank or flag it according to the instructions","Copy a value from another row"],a:1},
        {q:"How should a basic spreadsheet dataset be organised?",o:["One record per row with clear column headers","All information in one cell","Different headers on every page"],a:0},
        {q:"Before sorting a spreadsheet, what should you select?",o:["Only the first column","A random group of cells","The full table or dataset"],a:2},
        {q:"Why keep an untouched source copy?",o:["To hide errors","To recover and compare the original information","To duplicate payment records"],a:1},
        {q:"What is a duplicate check used for?",o:["Finding repeated records that may need review","Increasing the number of rows","Changing values at random"],a:0}
      ]
    },
    "online-research": {
      key:"online-research", title:"Online Research & Verification", category:"Research",
      description:"Learn to find, compare and verify information using reliable online sources.", durationMinutes:40,
      lessons:[
        {id:"research-question",title:"Defining a research question",minutes:8,body:"Turn a broad request into a clear question. Identify the exact facts needed, the intended audience, the time period and any location or source requirements. Keep the research focused on the requested scope."},
        {id:"reliable-sources",title:"Finding reliable sources",minutes:10,body:"Prefer original records, official websites, recognised institutions and sources that explain their evidence. Check who published the information, when it was updated and whether the source directly supports the claim."},
        {id:"cross-checking-facts",title:"Cross-checking and recording findings",minutes:10,body:"Compare important facts against more than one independent reliable source where possible. Distinguish confirmed facts from estimates or opinions. Record source titles, URLs and access dates so another person can verify your work."},
        {id:"practical-research-brief",title:"Practical: prepare a research brief",minutes:12,body:"Choose a simple public-interest topic, write one focused research question and list three reliable sources you would consult. Explain what each source can verify and how you would resolve conflicting information. Do not collect private personal data."}
      ],
      questions:[
        {q:"What makes a research question useful?",o:["It is specific about the facts needed","It asks for everything on the internet","It has no defined scope"],a:0},
        {q:"Which source is usually strongest for an official policy?",o:["An anonymous social post","The official organisation's published policy","An unsourced comment"],a:1},
        {q:"How should conflicting information be handled?",o:["Choose the most dramatic claim","Hide the conflict","Check dates, original sources and independent evidence"],a:2},
        {q:"What should a research brief include?",o:["Only a personal opinion","Findings and traceable source details","Private data unrelated to the question"],a:1},
        {q:"What is the difference between a fact and an estimate?",o:["An estimate includes uncertainty or assumptions","They are always identical","A fact never needs evidence"],a:0}
      ]
    }
    "digital-marketing":{"key":"digital-marketing","title":"Digital Marketing Foundations","category":"Marketing","description":"Plan useful campaigns, reach the right audience and measure outcomes responsibly","durationMinutes":30,"lessons":[{"id":"foundation","title":"A","minutes":9,"body":"u"},{"id":"practice","title":"D","minutes":10,"body":"e"},{"id":"assignment","title":"C","minutes":11,"body":"o"},{"title":"C","body":"r"},{"title":"M","body":"e"},{"title":"T","body":"r"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "freelancing":{"key":"freelancing","title":"Freelancing & Client Work","category":"Freelancing","description":"Package a service, agree a clear scope and deliver reliable client work","durationMinutes":30,"lessons":[{"id":"foundation","title":"C","minutes":9,"body":"h"},{"id":"practice","title":"S","minutes":10,"body":"t"},{"id":"assignment","title":"P","minutes":11,"body":"r"},{"title":"A","body":" "},{"title":"D","body":"e"},{"title":"C","body":"h"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "graphic-design":{"key":"graphic-design","title":"Graphic Design Essentials","category":"Creative Skills","description":"Practise visual hierarchy, typography, colour and responsible use of design assets","durationMinutes":30,"lessons":[{"id":"foundation","title":"D","minutes":9,"body":"e"},{"id":"practice","title":"I","minutes":10,"body":"d"},{"id":"assignment","title":"T","minutes":11,"body":"y"},{"title":"U","body":"s"},{"title":"A","body":"s"},{"title":"U","body":"s"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "ai-tools":{"key":"ai-tools","title":"Practical AI Tools","category":"AI Literacy","description":"Use AI assistants productively while checking accuracy, privacy and originality","durationMinutes":30,"lessons":[{"id":"foundation","title":"W","minutes":9,"body":"h"},{"id":"practice","title":"A","minutes":10,"body":"I"},{"id":"assignment","title":"W","minutes":11,"body":"r"},{"title":"G","body":"i"},{"title":"V","body":"e"},{"title":"D","body":"o"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "communication-skills":{"key":"communication-skills","title":"Professional Communication Skills","category":"Communication","description":"Write clear messages, listen actively and handle workplace conversations constructively","durationMinutes":30,"lessons":[{"id":"foundation","title":"W","minutes":9,"body":"r"},{"id":"practice","title":"P","minutes":10,"body":"u"},{"id":"assignment","title":"L","minutes":11,"body":"i"},{"title":"L","body":"i"},{"title":"F","body":"e"},{"title":"S","body":"e"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "online-business":{"key":"online-business","title":"Starting a Small Online Business","category":"Entrepreneurship","description":"Validate a customer problem, test an offer and understand basic business operations","durationMinutes":30,"lessons":[{"id":"foundation","title":"F","minutes":9,"body":"i"},{"id":"practice","title":"S","minutes":10,"body":"t"},{"id":"assignment","title":"S","minutes":11,"body":"h"},{"title":"D","body":"e"},{"title":"T","body":"e"},{"title":"R","body":"u"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]},
    "social-media-management":{"key":"social-media-management","title":"Social Media Management","category":"Social Media","description":"Plan useful content, manage communities and measure social performance responsibly","durationMinutes":30,"lessons":[{"id":"foundation","title":"B","minutes":9,"body":"u"},{"id":"practice","title":"S","minutes":10,"body":"e"},{"id":"assignment","title":"M","minutes":11,"body":"a"},{"title":"R","body":"e"},{"title":"R","body":"e"},{"title":"C","body":"o"}],"questions":[{"q":"What is the strongest starting point for this skill?","o":["A clear goal and a real audience or need","Copying someone else's work","Promising results without evidence"],"a":0},{"q":"What should you do when information or instructions are unclear?","o":["Guess and hide the uncertainty","Ask a focused question and verify the facts","Invent missing details"],"a":1},{"q":"Which approach is most professional?","o":["Protect private information and respect permissions","Share confidential details publicly","Use assets without checking rights"],"a":0},{"q":"How should you assess whether your work is effective?","o":["Use measures connected to the goal","Count unrelated activity only","Assume success without checking"],"a":0},{"q":"What is the purpose of the practical assignment?","o":["Apply the lesson to a realistic example","Guarantee income","Replace all further practice"],"a":0}]}
  };
  const academyCourseList = Object.values(academyCourses);
  app.get("/api/academy",auth,async(req,res)=>{
    const [progress,certificates,pools,awards]=await Promise.all([
      pool.query("SELECT lesson_id FROM academy_lesson_progress WHERE member_id=$1",[req.user.id]),
      pool.query("SELECT course_key,certificate_number,course_title,score,issued_at FROM academy_certificates WHERE member_id=$1",[req.user.id]),
      pool.query("SELECT course_key,reward_amount,max_awards-awarded_count AS remaining_awards,reserved_remaining FROM academy_reward_pools WHERE active=true AND awarded_count<max_awards AND reserved_remaining>=reward_amount"),
      pool.query("SELECT course_key,amount,created_at FROM academy_reward_awards WHERE member_id=$1",[req.user.id])
    ]);
    const completed=new Set(progress.rows.map(x=>x.lesson_id));
    const certificatesByCourse=new Map(certificates.rows.map(x=>[x.course_key,x]));
    const rewardsByCourse=new Map(pools.rows.map(x=>[x.course_key,x]));
    const awardsByCourse=new Map(awards.rows.map(x=>[x.course_key,x]));
    const courses=academyCourseList.map(course=>{
      const prefix=course.key+":";
      const completedLessonIds=course.lessons.filter(l=>completed.has(prefix+l.id)).map(l=>l.id);
      const reward=rewardsByCourse.get(course.key)||null;
      const award=awardsByCourse.get(course.key)||null;
      return {key:course.key,title:course.title,category:course.category,description:course.description,durationMinutes:course.durationMinutes,lessons:course.lessons,completedLessonIds,certificate:certificatesByCourse.get(course.key)||null,targetRewardAmount:50,cashReward:reward?{available:true,amount:Number(reward.reward_amount),remainingAwards:Number(reward.remaining_awards)}:{available:false,targetAmount:50},cashAward:award?{amount:Number(award.amount),createdAt:award.created_at}:null};
    });
    return json(res,{courses,passMark:80});
  });
  app.post("/api/academy/:courseKey/lessons/:id/complete",auth,async(req,res)=>{
    const course=academyCourses[String(req.params.courseKey||"")];
    const lesson=course?.lessons.find(x=>x.id===req.params.id);
    if(!lesson)return json(res,{error:"Academy lesson not found."},404);
    await pool.query("INSERT INTO academy_lesson_progress(member_id,lesson_id) VALUES($1,$2) ON CONFLICT(member_id,lesson_id) DO NOTHING",[req.user.id,course.key+":"+lesson.id]);
    return json(res,{message:"Lesson marked complete."});
  });
  app.post("/api/academy/:courseKey/exam",auth,async(req,res)=>{
    try{
      const course=academyCourses[String(req.params.courseKey||"")];
      if(!course)return json(res,{error:"Academy course not found."},404);
      const answers=req.body.answers;
      if(!Array.isArray(answers)||answers.length!==course.questions.length)return json(res,{error:"Complete all five assessment questions."},400);
      const completed=await pool.query("SELECT lesson_id FROM academy_lesson_progress WHERE member_id=$1",[req.user.id]);
      if(course.lessons.some(x=>!completed.rows.some(y=>y.lesson_id===course.key+":"+x.id)))return json(res,{error:"Complete every lesson in this course before taking its assessment."},400);
      const score=Math.round(answers.reduce((n,a,i)=>n+(Number(a)===course.questions[i].a?1:0),0)/course.questions.length*100);
      if(score<80)return json(res,{passed:false,score,message:"You need at least 80% to earn your certificate. Review the lessons and try again."});
      const result=await tx(async c=>{
        await c.query("SELECT id FROM members WHERE id=$1 FOR UPDATE",[req.user.id]);
        const existing=await c.query("SELECT certificate_number,course_title,score,issued_at FROM academy_certificates WHERE member_id=$1 AND course_key=$2",[req.user.id,course.key]);
        if(existing.rowCount){
          const award=await c.query("SELECT amount FROM academy_reward_awards WHERE member_id=$1 AND course_key=$2",[req.user.id,course.key]);
          return{certificate:existing.rows[0],award:award.rows[0]||null,already:true};
        }
        const poolRow=(await c.query("SELECT * FROM academy_reward_pools WHERE course_key=$1 AND active=true AND awarded_count<max_awards AND reserved_remaining>=reward_amount ORDER BY created_at DESC LIMIT 1 FOR UPDATE",[course.key])).rows[0]||null;
        const number="WH-A-"+course.key.slice(0,3).toUpperCase()+"-"+crypto.randomBytes(5).toString("hex").toUpperCase();
        const cert=(await c.query("INSERT INTO academy_certificates(member_id,course_key,certificate_number,course_title,score) VALUES($1,$2,$3,$4,$5) RETURNING certificate_number,course_title,score,issued_at",[req.user.id,course.key,number,course.title,score])).rows[0];
        let award=null;
        if(poolRow){
          const fund=(await c.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[poolRow.funding_id])).rows[0];
          if(fund&&Number(fund.reserved_amount)>=Number(poolRow.reward_amount)){
            const wallet=(await c.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[req.user.id])).rows[0];
            if(wallet){
              const amount=Number(poolRow.reward_amount),next=Number(wallet.earnings_balance)+amount;
              await c.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[next,next,wallet.id]);
              await c.query("UPDATE business_funds SET reserved_amount=reserved_amount-$1 WHERE id=$2",[amount,fund.id]);
              await c.query("UPDATE academy_reward_pools SET awarded_count=awarded_count+1,reserved_remaining=reserved_remaining-$1,active=CASE WHEN awarded_count+1>=max_awards THEN false ELSE active END WHERE id=$2",[amount,poolRow.id]);
              await c.query("INSERT INTO academy_reward_awards(pool_id,member_id,course_key,certificate_number,amount) VALUES($1,$2,$3,$4,$5)",[poolRow.id,req.user.id,course.key,number,amount]);
              await ledger(c,{memberId:req.user.id,walletId:wallet.id,bucket:"earnings",type:"academy_reward",amount,balance:next,reference:"academy-reward:"+number,description:course.title+" completion reward"});
              await c.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'WORKHUB Academy reward credited',$2,'academy_reward')",[req.user.id,"Congratulations! You completed "+course.title+" and KSh "+amount.toLocaleString("en-KE")+" has been credited to your WORKHUB earnings balance."]);
              await c.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'academy_cash_reward_credited','academy_reward',$2,$3::jsonb)",[req.user.id,poolRow.id,JSON.stringify({memberId:req.user.id,amount,courseKey:course.key,fundingId:fund.id,certificateNumber:number})]);
              award={amount};
            }
          }
        }
        return{certificate:cert,award,already:false};
      });
      return json(res,{passed:true,score,certificate:result.certificate,cashAward:result.award?{amount:Number(result.award.amount)}:null,message:result.award?"Congratulations! You earned your WORKHUB Academy certificate and KSh "+Number(result.award.amount).toLocaleString("en-KE")+" has been credited to your earnings balance.":(result.already?"You already hold this Academy certificate.":"Congratulations! You earned your WORKHUB Academy certificate. No cash reward is currently funded for this course.")});
    }catch(e){return json(res,{error:e.message||"The assessment could not be processed."},400);}
  });
  app.get("/api/admin/academy/rewards",auth,admin,async(req,res)=>{
    const [pools,funds]=await Promise.all([
      pool.query("SELECT p.*,b.source_name,b.external_reference FROM academy_reward_pools p JOIN business_funds b ON b.id=p.funding_id WHERE p.course_key=ANY($1::text[]) ORDER BY p.course_key,p.created_at DESC",[academyCourseList.map(x=>x.key)]),
      pool.query("SELECT id,source_name,external_reference,available_amount,reserved_amount FROM business_funds WHERE available_amount>0 OR id IN (SELECT funding_id FROM academy_reward_pools WHERE active=true) ORDER BY created_at ASC")
    ]);
    return json(res,{pools:pools.rows.map(x=>({id:x.id,courseKey:x.course_key,courseTitle:x.course_title,rewardAmount:Number(x.reward_amount),maxAwards:x.max_awards,awardedCount:x.awarded_count,remainingAwards:x.max_awards-x.awarded_count,reservedRemaining:Number(x.reserved_remaining),active:x.active,fundName:x.source_name,fundReference:x.external_reference})),funds:funds.rows});
  });
  app.post("/api/admin/academy/rewards",auth,admin,async(req,res)=>{
    try{
      const course=academyCourses[String(req.body.courseKey||"")];
      const amount=Number(req.body.rewardAmount),budget=Number(req.body.budgetAmount),fundingId=String(req.body.fundingId||"");
      if(!course)throw Error("Choose a valid Academy course.");
      if(!Number.isSafeInteger(amount)||amount<1||!Number.isSafeInteger(budget)||budget<amount||!fundingId)throw Error("Enter a whole-KSh reward, a funding budget at least as large as one reward, and a verified business-revenue fund.");
      const recipients=Math.floor(budget/amount);
      const total=amount*recipients;
      if(!Number.isSafeInteger(total)||recipients<1||recipients>2147483647)throw Error("The funded reward budget is too large.");
      await tx(async c=>{
        const old=(await c.query("SELECT * FROM academy_reward_pools WHERE course_key=$1 AND active=true FOR UPDATE",[course.key])).rows[0];
        if(old&&Number(old.reserved_remaining)>0){
          const released=await c.query("UPDATE business_funds SET available_amount=available_amount+$1,reserved_amount=reserved_amount-$1 WHERE id=$2 AND reserved_amount >= $1",[old.reserved_remaining,old.funding_id]);
          if(!released.rowCount)throw Error("The previous Academy reserve could not be reconciled. No new reward pool was created.");
        }
        if(old)await c.query("UPDATE academy_reward_pools SET active=false WHERE id=$1",[old.id]);
        const fund=(await c.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[fundingId])).rows[0];
        if(!fund||Number(fund.available_amount)<total)throw Error("The selected business-revenue fund does not have enough available money for the full Academy reward budget.");
        await c.query("UPDATE business_funds SET available_amount=available_amount-$1,reserved_amount=reserved_amount+$1 WHERE id=$2",[total,fund.id]);
        const created=await c.query("INSERT INTO academy_reward_pools(course_key,course_title,reward_amount,max_awards,funding_id,reserved_remaining,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",[course.key,course.title,amount,recipients,fund.id,total,req.user.id]);
        await c.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'academy_reward_pool_funded','academy_reward_pool',$2,$3::jsonb)",[req.user.id,created.rows[0].id,JSON.stringify({courseKey:course.key,rewardAmount:amount,fundedAwards:recipients,totalReserved:total,fundingId:fund.id})]);
      });
      return json(res,{message:"Academy reward budget reserved. Every eligible member can earn once per course while funded rewards remain.",reservedTotal:total,fundedAwards:recipients,rewardAmount:amount});
    }catch(e){return json(res,{error:e.message||"The Academy reward pool could not be funded."},400);}
  });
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
      pool.query("SELECT (SELECT COUNT(*)::int FROM task_participations WHERE member_id=$1) AS joined,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='pending') AS pending,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='approved') AS approved,(SELECT COUNT(*)::int FROM task_submissions WHERE member_id=$1 AND status='rejected') AS rejected,(SELECT COALESCE(SUM(amount),0) FROM wallet_transactions WHERE member_id=$1 AND transaction_type IN ('task_reward','academy_reward') AND direction='credit' AND status='confirmed') AS lifetime_earned",[req.user.id]),
      pool.query("SELECT transaction_type,direction,amount,description,created_at,status FROM wallet_transactions WHERE member_id=$1 ORDER BY created_at DESC LIMIT 6",[req.user.id]),
      pool.query("SELECT referral_code FROM members WHERE id=$1",[req.user.id])
    ]);
    return json(res,{stats:a.rows[0],activity:b.rows,membership:req.user.membership,referralCode:c.rows[0]?.referral_code||null});
  });
  app.get("/api/my/profile",auth,async(req,res)=>{const r=await pool.query("SELECT full_name,email,phone,phone_country_code,date_of_birth,referral_code,username,country,city,gender,skills,about,photo_url,created_at,email_verified_at,phone_verified_at FROM members WHERE id=$1",[req.user.id]);return json(res,{profile:r.rows[0]});});
  app.patch("/api/my/profile",auth,async(req,res)=>{try{
    const b=req.body||{},name=String(b.fullName??b.name??"").trim(),username=String(b.username||"").trim().toLowerCase(),country=String(b.country||"").trim(),city=String(b.city||"").trim(),dob=String(b.dateOfBirth||"").trim(),gender=String(b.gender||"").trim(),skills=String(b.skills||"").trim(),about=String(b.about||"").trim(),photo=Object.prototype.hasOwnProperty.call(b,"photoUrl")?String(b.photoUrl||"").trim():null;
    if(name.length<2||name.length>120)throw Error("Full name must be between 2 and 120 characters.");
    if(!/^[a-z0-9_]{3,30}$/.test(username))throw Error("Username is required and must be 3–30 lowercase letters, numbers or underscores.");
    if(country.length>80||city.length>100||skills.length>1000||about.length>2000)throw Error("Check the country, city, skills and about fields.");
    if(dob){const d=new Date(dob+"T00:00:00Z");if(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==dob||d>new Date(new Date().toISOString().slice(0,10)+"T00:00:00Z"))throw Error("Enter a valid date of birth.");}
    if(gender&&!["female","male","other","prefer_not_to_say"].includes(gender))throw Error("Select a valid gender option.");
    if(photo){if(!/^avatar:(leaf|rocket|light|target|wave|butterfly|panda|fox|koala|tiger|star|art)$/.test(photo)){let u;try{u=new URL(photo);}catch{throw Error("Choose a valid WORKHUB avatar.");}if(u.protocol!=="https:"||u.username||u.password)throw Error("Photo URL must use HTTPS.");}}
    await pool.query("UPDATE members SET full_name=$1,username=$2,country=NULLIF($3,''),city=NULLIF($4,''),date_of_birth=$5,gender=NULLIF($6,''),skills=NULLIF($7,''),about=NULLIF($8,''),photo_url=CASE WHEN $9::boolean THEN NULLIF($10,'') ELSE photo_url END,updated_at=now() WHERE id=$11",[name,username,country,city,dob||null,gender,skills,about,photo!==null,photo,req.user.id]);
    return json(res,{message:"Profile updated."});
  }catch(e){return json(res,{error:e.code==="23505"?"That username is already in use. Choose another one.":e.message},400);}});
  app.post("/api/my/password",auth,async(req,res)=>{try{const cur=String(req.body.currentPassword||""),next=String(req.body.newPassword||"");const r=await pool.query("SELECT password_hash FROM members WHERE id=$1",[req.user.id]);if(!await bcrypt.compare(cur,r.rows[0].password_hash))return json(res,{error:"Current password is incorrect."},400);if(next.length<10||next.length>100)return json(res,{error:"New password must be at least 10 characters."},400);await pool.query("UPDATE members SET password_hash=$1,auth_token_version=COALESCE(auth_token_version,0)+1,updated_at=now() WHERE id=$2",[await bcrypt.hash(next,12),req.user.id]);return json(res,{message:"Password changed. For your protection, all existing sign-in sessions have been signed out.",sessionsRevoked:true});}catch(e){return json(res,{error:e.message},400);}});
  app.get("/api/my/notifications",auth,async(req,res)=>{const r=await pool.query("SELECT id,title,body,category,read_at,created_at FROM user_notifications WHERE recipient_member_id=$1 ORDER BY created_at DESC LIMIT 100",[req.user.id]);return json(res,{notifications:r.rows});});
  app.post("/api/my/notifications/:id/read",auth,async(req,res)=>{await pool.query("UPDATE user_notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND recipient_member_id=$2",[req.params.id,req.user.id]);return json(res,{message:"Marked read."});});
  app.post("/api/my/notifications/read-all",auth,async(req,res)=>{const r=await pool.query("UPDATE user_notifications SET read_at=now() WHERE recipient_member_id=$1 AND read_at IS NULL",[req.user.id]);return json(res,{message:"All notifications marked as read.",updated:r.rowCount});});
  app.get("/api/my/announcements",auth,async(req,res)=>{const r=await pool.query("SELECT id,title,body,created_at FROM announcements WHERE published=true AND audience IN ('all','members') ORDER BY created_at DESC LIMIT 50");return json(res,{announcements:r.rows});});
  app.get("/api/my/referrals",auth,async(req,res)=>{const [u,r,t]=await Promise.all([pool.query("SELECT referral_code FROM members WHERE id=$1",[req.user.id]),pool.query("SELECT r.status,r.reward_amount,r.created_at,m.full_name AS member_name FROM referrals r JOIN members m ON m.id=r.referred_member_id WHERE r.referrer_member_id=$1 ORDER BY r.created_at DESC LIMIT 100",[req.user.id]),pool.query("SELECT COALESCE(SUM(CASE WHEN status='rewarded' THEN reward_amount ELSE 0 END),0) AS earned,COALESCE(SUM(CASE WHEN status='qualified' THEN reward_amount ELSE 0 END),0) AS pending,COUNT(*)::int AS total FROM referrals WHERE referrer_member_id=$1",[req.user.id])]);return json(res,{programme:"HUBSTAR",rewardKes:20,allocationPercent:10,code:u.rows[0]?.referral_code,referrals:r.rows,totals:{earnedKes:Number(t.rows[0]?.earned||0),pendingKes:Number(t.rows[0]?.pending||0),total:Number(t.rows[0]?.total||0)},notice:"Earn KSh 20 when a referred member completes their first eligible partner task and WORKHUB approves it against a converted provider settlement. The reward is held for a 30-day provider reversal window, then paid from 10% of WORKHUB owner commission when the pool has enough funds."});});
  app.get("/api/my/statements",auth,async(req,res)=>{const r=await pool.query("SELECT created_at,transaction_type,direction,amount,bucket,status,reference,description,balance_after FROM wallet_transactions WHERE member_id=$1 ORDER BY created_at DESC LIMIT 500",[req.user.id]);return json(res,{transactions:r.rows});});
  app.get("/api/my/tickets",auth,async(req,res)=>{const r=await pool.query("SELECT t.id,t.subject,t.category,t.priority,t.status,t.linked_submission_id,t.created_at,t.updated_at,tk.title AS task_title FROM support_tickets t LEFT JOIN task_submissions s ON s.id=t.linked_submission_id LEFT JOIN task_participations p ON p.id=s.participation_id LEFT JOIN tasks tk ON tk.id=p.task_id WHERE t.member_id=$1 ORDER BY t.updated_at DESC LIMIT 50",[req.user.id]);return json(res,{tickets:r.rows});});
  app.post("/api/my/tickets",auth,async(req,res)=>{try{const subject=String(req.body.subject||"").trim(),message=String(req.body.message||"").trim(),category=String(req.body.category||"general"),submissionId=String(req.body.submissionId||"").trim()||null;if(subject.length<5||subject.length>120||message.length<15||message.length>4000)throw Error("Enter a clear subject and a message of at least 15 characters.");if(submissionId&&!/^[0-9a-f-]{36}$/i.test(submissionId))throw Error("Choose a valid submission reference.");const t=await tx(async c=>{if(submissionId){const owned=await c.query("SELECT id FROM task_submissions WHERE id=$1 AND member_id=$2",[submissionId,req.user.id]);if(!owned.rowCount)throw Error("That submission was not found in your account.");}const x=await c.query("INSERT INTO support_tickets(member_id,subject,category,linked_submission_id) VALUES($1,$2,$3,$4) RETURNING id",[req.user.id,subject,category,submissionId]);await c.query("INSERT INTO support_ticket_messages(ticket_id,sender_member_id,message) VALUES($1,$2,$3)",[x.rows[0].id,req.user.id,message]);return x.rows[0];});return json(res,{message:"Ticket created.",ticketId:t.id},201);}catch(e){return json(res,{error:e.message},400);}});
  app.get("/api/my/tickets/:id",auth,async(req,res)=>{const t=await pool.query("SELECT id,subject,category,status,created_at FROM support_tickets WHERE id=$1 AND member_id=$2",[req.params.id,req.user.id]);if(!t.rowCount)return json(res,{error:"Ticket not found."},404);const m=await pool.query("SELECT x.message,x.created_at,u.full_name AS sender FROM support_ticket_messages x JOIN members u ON u.id=x.sender_member_id WHERE x.ticket_id=$1 ORDER BY x.created_at",[req.params.id]);return json(res,{ticket:t.rows[0],messages:m.rows});});
  app.get("/api/admin/members",auth,admin,async(req,res)=>{const q=String(req.query.q||"").trim().slice(0,80);const r=await pool.query("SELECT m.id,m.full_name,m.email,m.phone,m.role,m.account_status,m.created_at,COALESCE(w.earnings_balance,0) AS earnings_balance,(SELECT COALESCE(SUM(amount),0) FROM wallet_transactions wt WHERE wt.member_id=m.id AND wt.transaction_type='task_reward' AND wt.direction='credit' AND wt.status='confirmed') AS lifetime_earned,(SELECT count(*)::int FROM task_submissions s WHERE s.member_id=m.id) AS submissions FROM members m LEFT JOIN wallets w ON w.member_id=m.id WHERE m.role IN ('worker','member') AND ($1='' OR m.full_name ILIKE '%'||$1||'%' OR m.email ILIKE '%'||$1||'%' OR m.phone ILIKE '%'||$1||'%') ORDER BY m.created_at DESC LIMIT 200",[q]);return json(res,{members:r.rows});});
  app.get("/api/admin/reports",auth,admin,async(req,res)=>{const [d,t]=await Promise.all([pool.query("SELECT date_trunc('week',created_at AT TIME ZONE 'Africa/Nairobi') AS week,COUNT(*)::int AS transactions,COALESCE(SUM(CASE WHEN transaction_type IN ('task_reward','academy_reward','daily_checkin_reward') AND direction='credit' AND status='confirmed' THEN amount ELSE 0 END),0) AS rewards_paid,COALESCE(SUM(CASE WHEN transaction_type='task_fee' AND direction='debit' THEN amount ELSE 0 END),0) AS access_fees FROM wallet_transactions WHERE created_at>=now()-interval '12 weeks' GROUP BY 1 ORDER BY 1 DESC"),pool.query("SELECT (SELECT count(*)::int FROM members WHERE role IN ('worker','member')) AS members,(SELECT count(*)::int FROM tasks) AS tasks,(SELECT count(*)::int FROM task_submissions) AS submissions,(SELECT COALESCE(sum(amount),0) FROM wallet_transactions WHERE transaction_type IN ('task_reward','daily_checkin_reward') AND direction='credit' AND status='confirmed') AS rewards_paid,(SELECT COALESCE(sum(available_amount),0) FROM business_funds) AS available_business_funds,(SELECT COALESCE(sum(reserved_amount),0) FROM business_funds) AS reserved_rewards")]);return json(res,{daily:d.rows,totals:t.rows[0]});});
  app.get("/api/admin/payments",auth,admin,async(req,res)=>{const r=await pool.query("SELECT p.id,p.kind,p.reference,p.phone,p.amount,p.provider_amount,p.workhub_fee,p.provider_fee,p.status,p.mpesa_receipt,p.created_at,m.full_name AS member_name FROM payment_transactions p JOIN members m ON m.id=p.member_id WHERE p.kind='withdrawal' ORDER BY p.created_at DESC LIMIT 200");return json(res,{payments:r.rows});});
  app.get("/api/admin/audit",auth,admin,async(req,res)=>{const r=await pool.query("SELECT a.action,a.target_type,a.target_id,a.details,a.created_at,m.full_name AS admin_name FROM admin_audit_logs a LEFT JOIN members m ON m.id=a.admin_member_id ORDER BY a.created_at DESC LIMIT 200");return json(res,{events:r.rows});});
  app.get("/api/admin/tickets",auth,admin,async(req,res)=>{const r=await pool.query("SELECT t.id,t.subject,t.category,t.priority,t.status,t.linked_submission_id,t.created_at,t.updated_at,m.full_name AS member_name,m.email,ts.status AS submission_status,tk.title AS task_title FROM support_tickets t JOIN members m ON m.id=t.member_id LEFT JOIN task_submissions ts ON ts.id=t.linked_submission_id LEFT JOIN task_participations tp ON tp.id=ts.participation_id LEFT JOIN tasks tk ON tk.id=tp.task_id ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,t.updated_at DESC LIMIT 200");return json(res,{tickets:r.rows});});
  app.get("/api/admin/tickets/:id",auth,admin,async(req,res)=>{const [t,m]=await Promise.all([pool.query("SELECT t.*,u.full_name AS member_name,ts.status AS submission_status,tk.title AS task_title FROM support_tickets t JOIN members u ON u.id=t.member_id LEFT JOIN task_submissions ts ON ts.id=t.linked_submission_id LEFT JOIN task_participations tp ON tp.id=ts.participation_id LEFT JOIN tasks tk ON tk.id=tp.task_id WHERE t.id=$1",[req.params.id]),pool.query("SELECT x.message,x.created_at,u.full_name AS sender FROM support_ticket_messages x JOIN members u ON u.id=x.sender_member_id WHERE x.ticket_id=$1 ORDER BY x.created_at",[req.params.id])]);if(!t.rowCount)return json(res,{error:"Ticket not found."},404);return json(res,{ticket:t.rows[0],messages:m.rows});});
  app.post("/api/admin/tickets/:id/reply",auth,admin,async(req,res)=>{try{const message=String(req.body.message||"").trim(),status=String(req.body.status||"in_progress"),priority=String(req.body.priority||"normal");if(message.length<2||message.length>4000||!["open","in_progress","resolved","closed"].includes(status)||!["low","normal","high","urgent"].includes(priority))throw Error("Enter a reply and valid status and priority.");await tx(async c=>{const t=(await c.query("SELECT member_id FROM support_tickets WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];if(!t)throw Error("Ticket not found.");await c.query("INSERT INTO support_ticket_messages(ticket_id,sender_member_id,message) VALUES($1,$2,$3)",[req.params.id,req.user.id,message]);await c.query("UPDATE support_tickets SET status=$1,priority=$2,updated_at=now() WHERE id=$3",[status,priority,req.params.id]);await c.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Support replied',$2,'support')",[t.member_id,message.slice(0,500)]);});return json(res,{message:"Reply sent and case updated."});}catch(e){return json(res,{error:e.message},400);}});
  app.post("/api/admin/announcements",auth,admin,async(req,res)=>{try{const title=String(req.body.title||"").trim(),body=String(req.body.body||"").trim(),audience=String(req.body.audience||"all");if(title.length<4||title.length>120||body.length<10||body.length>5000||!["all","members","admins"].includes(audience))throw Error("Enter a valid title, message and audience.");const r=await pool.query("INSERT INTO announcements(title,body,audience,created_by) VALUES($1,$2,$3,$4) RETURNING id",[title,body,audience,req.user.id]);if(audience!=="admins")await pool.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) SELECT id,$1,$2,'announcement' FROM members WHERE role IN ('worker','member') AND account_status='active'",[title,body.slice(0,500)]);return json(res,{message:"Announcement published.",id:r.rows[0].id},201);}catch(e){return json(res,{error:e.message},400);}});
}

module.exports = {ensureWorkspaceSchema,registerWorkspace};
