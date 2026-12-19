const DEFAULT_MEMBER_DAILY_LIMIT = 20;
const DEFAULT_ADMIN_DAILY_LIMIT = 100;
const MAX_MESSAGE_LENGTH = 800;

async function ensureHubIqSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hub_iq_messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      role text NOT NULL CHECK (role IN ('user','assistant')),
      message text NOT NULL,
      intent text,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS hub_iq_messages_member_created_idx ON hub_iq_messages(member_id, created_at DESC)");
}

function normalise(value) {
  let q = String(value || "").toLowerCase().replace(/[^a-z0-9@.\s'-]/g, " ").replace(/\s+/g, " ").trim();
  const corrections = { earnngs: "earnings", earnins: "earnings", withdrwal: "withdrawal", withdral: "withdrawal", widrawal: "withdrawal", widraw: "withdraw", referal: "referral", submision: "submission", acount: "account", balnce: "balance", loggin: "login", pasword: "password", avaiable: "available", taskes: "tasks" };
  q = q.replace(/\b[a-z]+\b/g, word => corrections[word] || word);
  q = q.replace(/\b(jobs?|gigs?|assignments?)\b/g, " task").replace(/\b(cash ?out|cashout|payouts?)\b/g, " withdrawal").replace(/\b(signing in|sign-in|log ?in)\b/g, " login");
  return q;
}

function includesAny(value, words) {
  return words.some(word => value.includes(word));
}

async function answerMember(message, user, pool) {
  const q = normalise(message);
  if (/^(?:hi|hello|hey|howdy|habari|sasa|niaje|mambo|poa|good morning|good afternoon|good evening|good day|morning|afternoon|evening|how are you|how is it going|what's up|whats up)(?:\b|[!?., ]|$)/.test(q)) {
    return { intent: "greeting", answer: "Hello! 😊 I'm HUB IQ, your WORKHUB assistant. I'm doing well, thank you for asking. How can I help you today? You can ask me about tasks, earnings, submissions, referrals, withdrawals or your account." };
  }
  if (includesAny(q, ["who are you", "what are you", "what can you do", "help me"])) {
    return { intent: "about", answer: "I'm HUB IQ 🤖, WORKHUB's free rule-based assistant. I use approved WORKHUB information and your own account records to answer common questions. I can't make payments, change balances, approve tasks or change account settings." };
  }
  if (includesAny(q, ["my balance", "available balance", "how much have i earned", "how much money", "my earnings", "pending earnings", "lifetime earned"])) {
    const available = Number(user.earnings_balance || 0).toLocaleString("en-KE");
    const pending = Number(user.pending_earnings || 0).toLocaleString("en-KE");
    const lifetime = Number(user.lifetime_earned || 0).toLocaleString("en-KE");
    return { intent: "earnings", answer: "Here is the earnings information currently available on your WORKHUB account:\n\n• Available earnings: KSh " + available + "\n• Pending earnings: KSh " + pending + "\n• Lifetime approved task and Academy rewards: KSh " + lifetime + "\n\nYour wallet page shows the full transaction history. HUB IQ cannot edit your balance." };
  }
  if (includesAny(q, ["earn more", "increase my earnings", "how to earn", "improve my earnings", "make more money", "earnings tips"])) {
    const r = await pool.query("SELECT COUNT(*) FILTER (WHERE status='approved')::int AS approved, COUNT(*) FILTER (WHERE status IN ('pending','under_review'))::int AS awaiting_review, COUNT(*)::int AS total FROM task_submissions WHERE member_id=$1", [user.id]);
    const approved = Number(r.rows[0]?.approved || 0), awaiting = Number(r.rows[0]?.awaiting_review || 0), total = Number(r.rows[0]?.total || 0);
    const rate = total ? Math.round(approved / total * 100) : null;
    return { intent: "earnings_coach", answer: "Here is a practical WORKHUB earnings plan based on your account activity:\n\n• Approved submissions: " + approved + "\n• Awaiting review: " + awaiting + (rate === null ? "" : "\n• Approval rate so far: " + rate + "%") + "\n\n1. Choose assignments whose instructions and difficulty match your skills.\n2. Read the deliverable and acceptance criteria before starting.\n3. Submit original, complete work with the requested evidence.\n4. Check Find Jobs for funded assignments with available places.\n\nWORKHUB rewards are not guaranteed; only eligible work approved under the task rules earns the advertised reward." };
  }
  if (includesAny(q, ["find task", "available task", "recommend task", "what task", "jobs available", "tasks can i do", "show me tasks"])) {
    const result = await pool.query("SELECT t.id,t.title,t.department,t.difficulty,t.reward_amount,t.capacity,t.claimed_count,CASE WHEN EXISTS (SELECT 1 FROM task_participations p JOIN tasks prior ON prior.id=p.task_id JOIN task_submissions s ON s.participation_id=p.id WHERE p.member_id=$1 AND prior.department=t.department AND s.status='approved') THEN 1 ELSE 0 END AS member_fit FROM tasks t WHERE t.status='published' AND t.claimed_count<t.capacity ORDER BY member_fit DESC,t.reward_amount DESC,t.generated_at DESC LIMIT 5", [user.id]);
    if (!result.rowCount) return { intent: "task_finder", answer: "There are no open WORKHUB-managed assignments available at the moment. Check Find Jobs again later. Only published, funded assignments appear there." };
    const list = result.rows.map((t, i) => (i + 1) + ". " + t.title + " — " + t.department + ", " + t.difficulty + ", reward KSh " + Number(t.reward_amount).toLocaleString("en-KE") + ", " + Math.max(0, Number(t.capacity) - Number(t.claimed_count)) + " places left").join("\n");
    return { intent: "task_finder", answer: "Here are some currently open, funded WORKHUB assignments:\n\n" + list + "\n\nOpen Find Jobs in your dashboard to read the full instructions and join. Joining is free. Rewards are credited only after valid work is approved." };
  }
  if (includesAny(q, ["rejected", "rejection", "why was my task", "why did you reject"])) {
    const result = await pool.query("SELECT t.title,s.review_notes,s.reviewed_at FROM task_submissions s JOIN task_participations p ON p.id=s.participation_id JOIN tasks t ON t.id=p.task_id WHERE s.member_id=$1 AND s.status='rejected' ORDER BY s.reviewed_at DESC NULLS LAST LIMIT 1", [user.id]);
    if (!result.rowCount) return { intent: "submission_review", answer: "I couldn't find a rejected task submission in the records available to me. Open My Work to check your submission statuses. If a status looks incorrect, contact Help and Support." };
    const item = result.rows[0];
    return { intent: "submission_review", answer: "Your latest rejected submission was for: " + item.title + ".\n\nRecorded review reason: " + (item.review_notes || "No review note was recorded.") + "\n\nPlease compare the note with the task's acceptance criteria. If you believe there has been a mistake, open Help and Support and raise a ticket. HUB IQ cannot reverse a review decision." };
  }
  if (includesAny(q, ["withdraw", "withdrawal", "cash out", "mpesa payout", "get paid"])) {
    return { intent: "withdrawals", answer: "WORKHUB withdrawals are for approved available earnings only. Open My Earnings & Withdrawals to see the current eligibility requirements, registered payout methods and withdrawal status. If the withdrawal option is unavailable, payout configuration may not be enabled yet. HUB IQ cannot initiate or approve a payout." };
  }
  if (includesAny(q, ["referral", "refer", "invite", "hubstar", "referral code"])) {
    const result = await pool.query("SELECT referral_code FROM members WHERE id=$1", [user.id]);
    const code = result.rows[0]?.referral_code || "not currently available";
    return { intent: "referrals", answer: "Your WORKHUB referral code is: " + code + ". You can find your referral details in My Profile. Share your own code with people who may genuinely benefit from WORKHUB. Referral rewards, where applicable, follow the current published HUBSTAR rules; inviting people does not guarantee earnings." };
  }
  if (includesAny(q, ["login", "log in", "sign in", "password", "cannot access", "can't access"])) {
    return { intent: "account_access", answer: "For sign-in problems, check that you are using the registered email address and the correct password. Make sure your email is verified, check your internet connection, and use the password-reset option if needed. Never share your password or verification code. If it still fails, contact Help and Support." };
  }
  if (includesAny(q, ["daily reward", "daily check", "check in", "streak", "friday bonus"])) {
    return { intent: "daily_rewards", answer: "Open your WORKHUB Overview and find the Daily Cash Reward section. It shows your current check-in status, streak and any reward available to claim. A reward is added only after the platform confirms a successful eligible claim." };
  }
  if (includesAny(q, ["social promotion", "post and earn", "social media", "campaign"])) {
    return { intent: "social_tasks", answer: "Open Post & Earn to see available approved campaigns. Follow the campaign's platform, caption, public-post and evidence instructions exactly. Submit your own public post link and required proof. Rewards are credited only after verification and approval." };
  }
  if (includesAny(q, ["academy", "course", "certificate", "learn"])) {
    return { intent: "academy", answer: "WORKHUB Academy contains practical lessons and assessments. Open WORKHUB Academy in your dashboard to continue a course, review lesson progress and see whether a verified reward pool is available. Lessons are free; a cash award is only available when a reward pool has been funded." };
  }
  if (includesAny(q, ["task", "assignment", "instructions", "submit work"])) {
    const term = q.replace(/^(please\s+)?(explain|help me with|how do i do|what do i do in|tell me about)\s+/, "").slice(0, 100);
    const result = await pool.query("SELECT title,description,instructions,deliverable,resource_description FROM tasks WHERE status='published' AND (title ILIKE $1 OR department ILIKE $1) ORDER BY generated_at DESC LIMIT 1", ["%" + term + "%"]);
    if (result.rowCount) {
      const t = result.rows[0], instructions = typeof t.instructions === "string" ? t.instructions : JSON.stringify(t.instructions || {});
      return { intent: "task_guidance", answer: "Task: " + t.title + "\n\nDescription: " + t.description + "\n\nDeliverable: " + (t.deliverable || "See the task page.") + "\n\nInstructions: " + instructions + "\n\nResources: " + (t.resource_description || "See the task page.") + "\n\nFollow the published acceptance criteria and submit your own work." };
    }
    return { intent: "task_guidance", answer: "I can explain a task if you tell me its exact title. Open Find Jobs or My Work, copy the task title, and send it here. Always follow the original task instructions; ask the task owner if anything is unclear." };
  }
  if (includesAny(q, ["support", "contact", "complaint", "dispute", "problem", "issue"])) {
    return { intent: "support", answer: "You can contact the WORKHUB team through Help and Support in your dashboard. Create a ticket with a clear subject, explain what happened, and include the related task submission if relevant. Do not include your password or one-time verification code." };
  }
  return { intent: "unknown", answer: "I don't have a verified rule for that question yet, so I don't want to guess. Please email the WORKHUB support team at support@workhub.co.ke and include your question. The team can help you directly." };
}

async function answerAdmin(message, pool) {
  const q = normalise(message);
  if (/^(?:hi|hello|hey|howdy|habari|sasa|niaje|mambo|poa|good morning|good afternoon|good evening|good day|morning|afternoon|evening|how are you|how is it going|what's up|whats up)(?:\\b|[!?., ]|$)/.test(q)) {
    return { intent: "greeting", answer: "Hello! 😊 HUB IQ is ready to help with WORKHUB operations. How can I assist you today?" };
  }
  if (includesAny(q, ["member", "user", "registered", "sign up", "joined"])) {
    const r = await pool.query("SELECT COUNT(*) FILTER (WHERE role IN ('worker','member') AND account_status='active')::int AS active_members, COUNT(*) FILTER (WHERE role IN ('worker','member') AND created_at >= date_trunc('day', now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')::int AS joined_today FROM members");
    return { intent: "admin_members", answer: "WORKHUB member snapshot:\n• Active members: " + r.rows[0].active_members + "\n• Members registered today (Kenya time): " + r.rows[0].joined_today + "\n\nThis is a read-only report." };
  }
  if (includesAny(q, ["create task", "write task", "task template", "generate task"]) || (includesAny(q, ["create", "generate", "draft", "build"]) && includesAny(q, ["task", "assignment"]))) {
    const department = includesAny(q, ["data entry", "spreadsheet", "records", "data operations"]) ? "Data Operations"
      : includesAny(q, ["research", "directory", "verify information"]) ? "Research"
      : includesAny(q, ["write", "article", "caption", "content"]) ? "Content"
      : includesAny(q, ["test", "website", "app", "bug"]) ? "Digital Testing"
      : includesAny(q, ["design", "creative", "graphic"]) ? "Creative" : "Quality Assurance";
    const difficulty = ["expert", "advanced", "intermediate", "basic", "easy"].find(level => q.includes(level)) || "basic";
    const title = department === "Data Operations" ? "Structured data-entry and accuracy check"
      : department === "Research" ? "Public information research and verification"
      : department === "Content" ? "Original content preparation"
      : department === "Digital Testing" ? "Website or app usability test"
      : department === "Creative" ? "Creative asset preparation" : "Quality review assignment";
    return { intent: "admin_task_creation", answer: "HUB IQ TASK DRAFT — NOT SAVED\n\nSuggested title: " + title + "\nDepartment: " + department + "\nSuggested difficulty: " + difficulty + "\nBusiness purpose: [Explain the real business need and who will use the result.]\nDescription: [Describe the work in plain language.]\nDeliverable: [State the exact file, link, report or result to submit.]\nFree resources: [List the resources WORKHUB will provide.]\nAcceptance criteria: [Add measurable checks a reviewer can verify.]\nReward per approved worker: [Admin must set this.]\nCapacity: [Admin must set this.]\n\nNext: review and complete the existing Create Task Template form. Verify the business purpose and fund the full reward reserve from collected business revenue before publishing. HUB IQ has not created, saved, funded or published anything." };
  }
  if (includesAny(q, ["task", "assignment", "pending", "review", "submission", "queue"])) {
    const r = await pool.query("SELECT (SELECT COUNT(*)::int FROM tasks WHERE status='draft') AS draft_tasks, (SELECT COUNT(*)::int FROM tasks WHERE status='published') AS published_tasks, (SELECT COUNT(*)::int FROM task_submissions WHERE status IN ('pending','under_review')) AS pending_submissions");
    return { intent: "admin_tasks", answer: "WORKHUB task operations snapshot:\n• Draft tasks: " + r.rows[0].draft_tasks + "\n• Published tasks: " + r.rows[0].published_tasks + "\n• Submissions awaiting review: " + r.rows[0].pending_submissions + "\n\nThis is a read-only snapshot. Use the existing admin review queue for decisions; HUB IQ does not approve submissions." };
  }
  if (includesAny(q, ["reward", "paid", "payout", "withdraw", "fund", "money", "earning"])) {
    const r = await pool.query("SELECT (SELECT COALESCE(SUM(amount),0) FROM wallet_transactions WHERE transaction_type IN ('task_reward','academy_reward','daily_checkin_reward') AND direction='credit' AND status='confirmed') AS rewards_credited, (SELECT COALESCE(SUM(available_amount),0) FROM business_funds) AS available_funds, (SELECT COALESCE(SUM(reserved_amount),0) FROM business_funds) AS reserved_funds");
    return { intent: "admin_finance", answer: "WORKHUB funding and reward snapshot:\n• Confirmed reward credits: KSh " + Number(r.rows[0].rewards_credited).toLocaleString("en-KE") + "\n• Available business funds: KSh " + Number(r.rows[0].available_funds).toLocaleString("en-KE") + "\n• Reserved reward funds: KSh " + Number(r.rows[0].reserved_funds).toLocaleString("en-KE") + "\n\nThese are read-only totals from the existing records. No wallet or funding changes were made." };
  }
  if (includesAny(q, ["fraud", "suspicious", "duplicate", "risk"])) {
    const r = await pool.query(`
      WITH candidates AS (
        SELECT s.id,s.member_id,length(trim(coalesce(s.content,''))) AS content_length,
          md5(regexp_replace(lower(trim(coalesce(s.content,''))), '\\s+', ' ', 'g')) AS content_fingerprint,
          nullif(lower(trim(coalesce(s.evidence_url,''))),'') AS evidence_fingerprint
        FROM task_submissions s WHERE s.status IN ('pending','under_review')
      ),
      repeated_content AS (SELECT content_fingerprint FROM candidates WHERE content_length>=40 GROUP BY content_fingerprint HAVING COUNT(DISTINCT member_id)>=2),
      repeated_evidence AS (SELECT evidence_fingerprint FROM candidates WHERE evidence_fingerprint IS NOT NULL GROUP BY evidence_fingerprint HAVING COUNT(DISTINCT member_id)>=2),
      signals AS (
        SELECT c.id FROM candidates c
        LEFT JOIN repeated_content rc ON rc.content_fingerprint=c.content_fingerprint
        LEFT JOIN repeated_evidence re ON re.evidence_fingerprint=c.evidence_fingerprint
        WHERE rc.content_fingerprint IS NOT NULL OR re.evidence_fingerprint IS NOT NULL
      )
      SELECT COUNT(*)::int AS flagged FROM signals
    `);
    return { intent: "admin_risk", answer: "The existing submission risk review currently identifies " + r.rows[0].flagged + " pending submission(s) with repeated-content or repeated-evidence signals. These are review prompts, not proof of fraud. An authorised administrator must inspect the evidence; HUB IQ never auto-rejects work, suspends accounts or changes balances." };
  }
  return { intent: "unknown", answer: "I can provide read-only WORKHUB reports about members, tasks, pending submissions, reward funding and existing risk-review signals. I cannot answer that particular question reliably. Please email support@workhub.co.ke with your question so the WORKHUB team can assist." };
}

function registerHubIq(app, deps) {
  const { pool, auth, json } = deps;
  app.get("/api/hub-iq/history", auth, async (req, res) => {
    try {
      const [r, usage] = await Promise.all([
        pool.query("SELECT id,role,message,intent,created_at FROM hub_iq_messages WHERE member_id=$1 AND created_at >= now() - interval '20 minutes' ORDER BY created_at DESC, CASE role WHEN $2 THEN 1 ELSE 0 END DESC LIMIT 40", [req.user.id, "assistant"]),
        pool.query("SELECT COUNT(*)::int AS used FROM hub_iq_messages WHERE member_id=$1 AND role='user' AND (created_at AT TIME ZONE 'Africa/Nairobi')::date=(now() AT TIME ZONE 'Africa/Nairobi')::date", [req.user.id])
      ]);
      const dailyLimit = req.user.role === "admin" ? DEFAULT_ADMIN_DAILY_LIMIT : DEFAULT_MEMBER_DAILY_LIMIT;
      const used = Number(usage.rows[0]?.used || 0);
      return json(res, { messages: r.rows.reverse(), dailyLimit, used, remaining: Math.max(0, dailyLimit - used) });
    } catch (e) {
      console.error("HUB_IQ_HISTORY_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "HUB IQ history is temporarily unavailable." }, 503);
    }
  });

  app.post("/api/hub-iq/chat", auth, async (req, res) => {
    try {
      const message = String(req.body?.message || "").trim();
      if (message.length < 1 || message.length > MAX_MESSAGE_LENGTH) return json(res, { error: "Enter a message of up to 800 characters." }, 400);
      const limit = req.user.role === "admin" ? DEFAULT_ADMIN_DAILY_LIMIT : DEFAULT_MEMBER_DAILY_LIMIT;
      const saved = await deps.tx(async c => {
        // Serialise each member's daily quota check so parallel requests cannot exceed the limit.
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [req.user.id]);
        const usage = await c.query("SELECT COUNT(*)::int AS used FROM hub_iq_messages WHERE member_id=$1 AND role='user' AND (created_at AT TIME ZONE 'Africa/Nairobi')::date=(now() AT TIME ZONE 'Africa/Nairobi')::date", [req.user.id]);
        const used = Number(usage.rows[0]?.used || 0);
        if (used >= limit) {
          const error = new Error("You've reached today's HUB IQ message limit (" + limit + "). You can continue tomorrow or use the WORKHUB Help and Support centre.");
          error.status = 429;
          error.used = used;
          error.limit = limit;
          throw error;
        }
        const result = req.user.role === "admin" ? await answerAdmin(message, c) : await answerMember(message, req.user, c);
        await c.query("INSERT INTO hub_iq_messages(member_id,role,message,intent) VALUES($1,'user',$2,$3)", [req.user.id, message, result.intent]);
        await c.query("INSERT INTO hub_iq_messages(member_id,role,message,intent) VALUES($1,'assistant',$2,$3)", [req.user.id, result.answer, result.intent]);
        return { result, used: used + 1 };
      });
      return json(res, { answer: saved.result.answer, intent: saved.result.intent, used: saved.used, remaining: Math.max(0, limit - saved.used), limit });
    } catch (e) {
      if (e?.status === 429) return json(res, { error: e.message, used: e.used, remaining: 0, limit: e.limit }, 429);
      console.error("HUB_IQ_CHAT_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "HUB IQ could not complete that request. Please try again or contact WORKHUB support." }, 503);
    }
  });

  app.post("/api/hub-iq/submission-check", auth, async (req, res) => {
    try {
      const taskId = String(req.body?.taskId || "").trim();
      const content = String(req.body?.content || "");
      const evidence = String(req.body?.evidenceUrl || "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(taskId)) return json(res, { error: "Choose a valid active task before checking your submission." }, 400);
      if (content.length > 20000 || evidence.length > 2000) return json(res, { error: "Your submission or evidence link is too long." }, 400);
      const limit = req.user.role === "admin" ? DEFAULT_ADMIN_DAILY_LIMIT : DEFAULT_MEMBER_DAILY_LIMIT;
      const saved = await deps.tx(async c => {
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [req.user.id]);
        const usage = await c.query("SELECT COUNT(*)::int AS used FROM hub_iq_messages WHERE member_id=$1 AND role='user' AND (created_at AT TIME ZONE 'Africa/Nairobi')::date=(now() AT TIME ZONE 'Africa/Nairobi')::date", [req.user.id]);
        const used = Number(usage.rows[0]?.used || 0);
        if (used >= limit) {
          const error = new Error("You've reached today's HUB IQ message limit (" + limit + ").");
          error.status = 429; error.used = used; error.limit = limit; throw error;
        }
        const task = await c.query("SELECT t.title,t.instructions FROM task_participations p JOIN tasks t ON t.id=p.task_id WHERE p.task_id=$1 AND p.member_id=$2 AND p.status='active' AND t.status='published' LIMIT 1", [taskId, req.user.id]);
        if (!task.rowCount) {
          const error = new Error("I couldn't find an active published task for your account. Open My Work and refresh your assignments.");
          error.status = 404; throw error;
        }
        const contentOk = content.trim().length >= 20;
        const evidenceOk = !evidence || /^https:\/\/[^\s]+$/i.test(evidence);
        const checks = [
          (contentOk ? "✓" : "✗") + " Submission text: " + content.trim().length + " characters (minimum 20).",
          (evidenceOk ? "✓" : "✗") + " Evidence link: " + (evidence ? (evidenceOk ? "HTTPS format detected." : "Use a valid HTTPS link.") : "No evidence link supplied; check whether the task requires one.")
        ];
        const criteria = task.rows[0].instructions?.acceptanceCriteria;
        const answer = "HUB IQ pre-submission check — " + task.rows[0].title + "\n\n" + checks.join("\n") + "\n\n" + (criteria ? "Published acceptance criteria to review: " + criteria + "\n\n" : "") + "Before submitting, compare your work with the full task brief and make sure the deliverable is complete and original. This is a formatting and completeness check only; it does not approve work or guarantee a reward.";
        const prompt = "Check my draft submission for task: " + task.rows[0].title;
        await c.query("INSERT INTO hub_iq_messages(member_id,role,message,intent) VALUES($1,'user',$2,'submission_check')", [req.user.id, prompt]);
        await c.query("INSERT INTO hub_iq_messages(member_id,role,message,intent) VALUES($1,'assistant',$2,'submission_check')", [req.user.id, answer]);
        return { answer, ready: contentOk && evidenceOk, used: used + 1 };
      });
      return json(res, { answer: saved.answer, ready: saved.ready, used: saved.used, remaining: Math.max(0, limit - saved.used), limit });
    } catch (e) {
      if (e?.status === 429) return json(res, { error: e.message, used: e.used, remaining: 0, limit: e.limit }, 429);
      if (e?.status === 404) return json(res, { error: e.message }, 404);
      console.error("HUB_IQ_SUBMISSION_CHECK_FAILED", { code: e?.code || "UNKNOWN" });
      return json(res, { error: "HUB IQ could not check this draft. Please try again." }, 503);
    }
  });

}

module.exports = { ensureHubIqSchema, registerHubIq, answerMember, answerAdmin, normalise, DEFAULT_MEMBER_DAILY_LIMIT, DEFAULT_ADMIN_DAILY_LIMIT };
