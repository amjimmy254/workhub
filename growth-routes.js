const LEVELS=[
 {name:'Newcomer',min:0,description:'Your WORKHUB journey starts here.'},
 {name:'Explorer',min:5,description:'You have built momentum with verified work.'},
 {name:'Contributor',min:15,description:'You are becoming a consistent WORKHUB contributor.'},
 {name:'Professional',min:40,description:'Your verified work shows strong consistency.'},
 {name:'Elite',min:100,description:'You are among WORKHUB most experienced contributors.'}
];
function levelFor(count){const n=Math.max(0,Number(count)||0);let i=0;for(let x=0;x<LEVELS.length;x++)if(n>=LEVELS[x].min)i=x;const cur=LEVELS[i],next=LEVELS[i+1]||null;return{name:cur.name,description:cur.description,min:cur.min,nextName:next?next.name:null,remaining:next?Math.max(0,next.min-n):0};}
function localDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function mondayOf(date){const d=new Date(date+'T12:00:00+03:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
const CHALLENGE_POINTS={'approved-task-today':15,'academy-lesson-today':10,'weekly-three':30};
function registerGrowth(app,{pool,auth,admin,json}){
 app.post('/api/my/growth/challenges/:id/claim',auth,async(req,res)=>{
  try{
   const key=String(req.params.id||''),today=localDate(),week=mondayOf(today);
   const config={
    'approved-task-today':{points:CHALLENGE_POINTS[key],period:today,sql:"SELECT COUNT(*)::int AS n FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,today],target:1},
    'academy-lesson-today':{points:CHALLENGE_POINTS[key],period:today,sql:"SELECT COUNT(*)::int AS n FROM academy_lesson_progress WHERE member_id=$1 AND completed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,today],target:1},
    'weekly-three':{points:CHALLENGE_POINTS[key],period:week,sql:"SELECT COUNT(*)::int AS n FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,week],target:3}
   }[key];
   if(!config)return json(res,{error:'Challenge not found.'},404);
   const completed=await pool.query(config.sql,config.params);
   if(Number(completed.rows[0]?.n||0)<config.target)return json(res,{error:'This challenge is not complete yet. Complete the verified activity first.'},400);
   const result=await pool.query("INSERT INTO member_challenge_rewards(member_id,challenge_id,period_start,points_earned) VALUES($1,$2,$3,$4) ON CONFLICT(member_id,challenge_id,period_start) DO NOTHING RETURNING points_earned",[req.user.id,key,config.period,config.points]);
   const total=await pool.query("SELECT (COALESCE((SELECT SUM(points_earned) FROM member_daily_checkins WHERE member_id=$1),0)+COALESCE((SELECT SUM(points_earned) FROM member_challenge_rewards WHERE member_id=$1),0))::int AS points",[req.user.id]);
   return json(res,{claimed:result.rowCount>0,pointsEarned:result.rowCount?config.points:0,totalPoints:Number(total.rows[0].points),message:result.rowCount?'Challenge claimed. Recognition points added.':'You have already claimed this challenge.'});
  }catch(e){console.error('WORKHUB_CHALLENGE_CLAIM_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Challenge reward could not be processed.'},503);}
 });
 app.get('/api/my/growth',auth,async(req,res)=>{
  try{
   const today=localDate(),week=mondayOf(today);
   const [totals,weekTotals,todayLessons,board,certificate,claims]=await Promise.all([
    pool.query("SELECT COUNT(*)::int AS approved,COUNT(*) FILTER (WHERE reviewed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi'))::int AS approved_today FROM task_submissions WHERE member_id=$1 AND status='approved'",[req.user.id]),
    pool.query("SELECT COUNT(*)::int AS approved FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",[req.user.id,week]),
    pool.query("SELECT COUNT(*)::int AS completed FROM academy_lesson_progress WHERE member_id=$1 AND completed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')",[req.user.id]),
    pool.query("SELECT m.id,COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,COUNT(s.id)::int AS approved_tasks FROM members m JOIN task_submissions s ON s.member_id=m.id AND s.status='approved' WHERE m.account_status='active' AND m.role IN ('member','worker') GROUP BY m.id,m.username ORDER BY approved_tasks DESC,MIN(s.reviewed_at) ASC LIMIT 10"),
    pool.query('SELECT 1 FROM academy_certificates WHERE member_id=$1 LIMIT 1',[req.user.id]),
    pool.query("SELECT challenge_id,period_start::text FROM member_challenge_rewards WHERE member_id=$1",[req.user.id])
   ]);
   const approved=Number(totals.rows[0]?.approved||0),todayApproved=Number(totals.rows[0]?.approved_today||0),lessons=Number(todayLessons.rows[0]?.completed||0),weekly=Number(weekTotals.rows[0]?.approved||0),level=levelFor(approved);
   const claimed=new Set(claims.rows.map(x=>x.challenge_id+':'+String(x.period_start).slice(0,10)));
   const challenges=[
    {id:'approved-task-today',title:'Verified work today',description:'Have one genuine task submission approved today.',progress:Math.min(todayApproved,1),target:1,complete:todayApproved>=1,points:15,period:today,periodLabel:'Resets at midnight East Africa Time'},
    {id:'academy-lesson-today',title:'Learn something new',description:'Complete one WORKHUB Academy lesson today.',progress:Math.min(lessons,1),target:1,complete:lessons>=1,points:10,period:today,periodLabel:'Resets at midnight East Africa Time'},
    {id:'weekly-three',title:'Build a weekly rhythm',description:'Reach three approved assignments this week.',progress:Math.min(weekly,3),target:3,complete:weekly>=3,points:30,period:week,periodLabel:'Resets every Monday East Africa Time'}
   ].map(c=>{const wasClaimed=claimed.has(c.id+':'+c.period);return{...c,claimed:wasClaimed,claimable:c.complete&&!wasClaimed};});
   const leaderboard=board.rows.map((m,i)=>({rank:i+1,displayName:m.display_name,approvedTasks:Number(m.approved_tasks)}));
   return json(res,{approvedTasks:approved,level,badges:[
    {id:'first-task',name:'First Verified Task',icon:'🌱',description:'Complete your first approved assignment.',earned:approved>=1},
    {id:'ten-tasks',name:'Reliable Contributor',icon:'⭐',description:'Reach 10 approved assignments.',earned:approved>=10},
    {id:'fifty-tasks',name:'Power Contributor',icon:'🏅',description:'Reach 50 approved assignments.',earned:approved>=50},
    {id:'academy',name:'Work Ready',icon:'🎓',description:'Earn your WORKHUB Academy certificate.',earned:certificate.rowCount>0}
   ],challenges,leaderboard,disclaimer:'Levels and challenges are recognition features, not cash rewards. Only approved, genuine work counts.'});
  }catch(e){console.error('WORKHUB_GROWTH_READ_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Progress data is temporarily unavailable.'},503);}
 });
 app.get('/api/admin/engagement',auth,admin,async(req,res)=>{
  try{
   const [daily,totals,leaders]=await Promise.all([
    pool.query("SELECT COUNT(DISTINCT member_id)::int AS active_today FROM member_daily_checkins WHERE checkin_date=(now() AT TIME ZONE 'Africa/Nairobi')::date"),
    pool.query("SELECT (SELECT COUNT(*) FROM member_daily_checkins)::int AS checkins,(COALESCE((SELECT SUM(points_earned) FROM member_daily_checkins),0)+COALESCE((SELECT SUM(points_earned) FROM member_challenge_rewards),0))::int AS points_awarded,(SELECT COUNT(DISTINCT member_id) FROM member_daily_checkins)::int AS members"),
    pool.query("SELECT COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS member_name,(COALESCE((SELECT SUM(d.points_earned) FROM member_daily_checkins d WHERE d.member_id=m.id),0)+COALESCE((SELECT SUM(r.points_earned) FROM member_challenge_rewards r WHERE r.member_id=m.id),0))::int AS points FROM members m WHERE m.account_status='active' AND m.role IN ('member','worker') AND (EXISTS(SELECT 1 FROM member_daily_checkins d WHERE d.member_id=m.id) OR EXISTS(SELECT 1 FROM member_challenge_rewards r WHERE r.member_id=m.id)) ORDER BY points DESC LIMIT 20")
   ]);
   return json(res,{activeToday:Number(daily.rows[0].active_today),totals:totals.rows[0],leaders:leaders.rows});
  }catch(e){console.error('WORKHUB_ADMIN_ENGAGEMENT_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Engagement reporting is temporarily unavailable.'},503);}
 });
}
module.exports={LEVELS,levelFor,localDate,mondayOf,CHALLENGE_POINTS,registerGrowth};
