const LEVELS=[
 {name:'Newcomer',min:0,description:'Your WORKHUB journey starts here.'},
 {name:'Explorer',min:5,description:'You have built momentum with verified work.'},
 {name:'Contributor',min:15,description:'You are becoming a consistent WORKHUB contributor.'},
 {name:'Professional',min:40,description:'Your verified work shows strong consistency.'},
 {name:'Elite',min:100,description:'You are among WORKHUB most experienced contributors.'}
];
function levelFor(count){const n=Math.max(0,Number(count)||0);let i=0;for(let x=0;x<LEVELS.length;x++)if(n>=LEVELS[x].min)i=x;const cur=LEVELS[i],next=LEVELS[i+1]||null;return{name:cur.name,description:cur.description,min:cur.min,nextName:next?next.name:null,remaining:next?Math.max(0,next.min-n):0};}
function streakReward(day){if(day===7)return 50;if(day===30)return 250;if(day===1)return 5;if(day===2)return 10;if(day===3)return 15;return 5;}
function nairobiDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function previousDate(value){const d=new Date(value+'T12:00:00+03:00');d.setDate(d.getDate()-1);return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
async function ensureGrowthSchema(pool){
 await pool.query("CREATE TABLE IF NOT EXISTS workhub_engagement_checkins(member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,local_date date NOT NULL,streak_count integer NOT NULL CHECK(streak_count>0),points_awarded integer NOT NULL CHECK(points_awarded>=0),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(member_id,local_date))");
 await pool.query("CREATE INDEX IF NOT EXISTS workhub_engagement_checkins_date_idx ON workhub_engagement_checkins(local_date DESC)");
 await pool.query("CREATE TABLE IF NOT EXISTS workhub_engagement_point_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,event_key text NOT NULL UNIQUE,source text NOT NULL,points integer NOT NULL CHECK(points>0),created_at timestamptz NOT NULL DEFAULT now())");
 await pool.query("CREATE INDEX IF NOT EXISTS workhub_engagement_points_member_idx ON workhub_engagement_point_events(member_id,created_at DESC)");
}
function registerGrowth(app,{pool,auth,admin,json,tx}){
 app.post('/api/my/engagement/check-in',auth,async(req,res)=>{
  try{
   const today=nairobiDate(),yesterday=previousDate(today);
   const result=await tx(async c=>{
    await c.query("SELECT id FROM members WHERE id=$1 FOR UPDATE",[req.user.id]);
    const existing=await c.query("SELECT streak_count,points_awarded FROM workhub_engagement_checkins WHERE member_id=$1 AND local_date=$2",[req.user.id,today]);
    if(existing.rowCount)return{alreadyCheckedIn:true,streak:Number(existing.rows[0].streak_count),awarded:Number(existing.rows[0].points_awarded)};
    const prior=await c.query("SELECT streak_count,local_date FROM workhub_engagement_checkins WHERE member_id=$1 AND local_date<$2 ORDER BY local_date DESC LIMIT 1",[req.user.id,today]);
    const streak=prior.rowCount&&String(prior.rows[0].local_date).slice(0,10)===yesterday?Number(prior.rows[0].streak_count)+1:1;
    const points=streakReward(streak);
    await c.query("INSERT INTO workhub_engagement_checkins(member_id,local_date,streak_count,points_awarded) VALUES($1,$2,$3,$4)",[req.user.id,today,streak,points]);
    await c.query("INSERT INTO workhub_engagement_point_events(member_id,event_key,source,points) VALUES($1,$2,'daily_checkin',$3) ON CONFLICT(event_key) DO NOTHING",[req.user.id,'checkin:'+req.user.id+':'+today,points]);
    return{alreadyCheckedIn:false,streak,awarded:points};
   });
   const total=await pool.query("SELECT COALESCE(SUM(points),0)::int AS points FROM workhub_engagement_point_events WHERE member_id=$1",[req.user.id]);
   return json(res,{...result,totalPoints:Number(total.rows[0].points),message:result.alreadyCheckedIn?'You have already checked in today.':'Daily check-in recorded. Keep your streak going.'});
  }catch(e){console.error('WORKHUB_ENGAGEMENT_CHECKIN_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Daily check-in is temporarily unavailable.'},503);}
 });
 app.post('/api/my/growth/challenges/:id/claim',auth,async(req,res)=>{
  try{
   const key=String(req.params.id||''),today=nairobiDate(),weekStart=(()=>{const d=new Date(today+'T12:00:00+03:00');const day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);})();
   const challenges={
    'approved-task-today':{points:15,period:today,sql:"SELECT COUNT(*)::int AS n FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,today]},
    'academy-lesson-today':{points:10,period:today,sql:"SELECT COUNT(*)::int AS n FROM academy_lesson_progress WHERE member_id=$1 AND completed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,today]},
    'weekly-three':{points:30,period:weekStart,sql:"SELECT COUNT(*)::int AS n FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ($2::date::timestamp AT TIME ZONE 'Africa/Nairobi')",params:[req.user.id,weekStart],target:3}
   };
   const challenge=challenges[key];if(!challenge)return json(res,{error:'Challenge not found.'},404);
   const done=await pool.query(challenge.sql,challenge.params);if(Number(done.rows[0].n)<(challenge.target||1))return json(res,{error:'This challenge is not complete yet. Finish the verified activity first.'},400);
   const eventKey='challenge:'+req.user.id+':'+key+':'+challenge.period;
   const claimed=await pool.query("INSERT INTO workhub_engagement_point_events(member_id,event_key,source,points) VALUES($1,$2,$3,$4) ON CONFLICT(event_key) DO NOTHING RETURNING id",[req.user.id,eventKey,'challenge:'+key,challenge.points]);
   const total=await pool.query("SELECT COALESCE(SUM(points),0)::int AS points FROM workhub_engagement_point_events WHERE member_id=$1",[req.user.id]);
   return json(res,{claimed:claimed.rowCount>0,pointsAwarded:claimed.rowCount?challenge.points:0,totalPoints:Number(total.rows[0].points),message:claimed.rowCount?'Challenge completed. Achievement points added.':'You have already claimed this challenge.'});
  }catch(e){console.error('WORKHUB_CHALLENGE_CLAIM_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Challenge reward could not be processed.'},503);}
 });
 app.get('/api/my/growth',auth,async(req,res)=>{
  try{
   const [totals,week,todayLessons,board,certificate,checkin,points,claims]=await Promise.all([
    pool.query("SELECT COUNT(*)::int AS approved,COUNT(*) FILTER (WHERE reviewed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi'))::int AS approved_today FROM task_submissions WHERE member_id=$1 AND status='approved'",[req.user.id]),
    pool.query("SELECT COUNT(*)::int AS approved FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ((date_trunc('week',now() AT TIME ZONE 'Africa/Nairobi')) AT TIME ZONE 'Africa/Nairobi')",[req.user.id]),
    pool.query("SELECT COUNT(*)::int AS completed FROM academy_lesson_progress WHERE member_id=$1 AND completed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')",[req.user.id]),
    pool.query("SELECT m.id,COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,COUNT(s.id)::int AS approved_tasks FROM members m JOIN task_submissions s ON s.member_id=m.id AND s.status='approved' WHERE m.account_status='active' AND m.role IN ('member','worker') GROUP BY m.id,m.username ORDER BY approved_tasks DESC,MIN(s.reviewed_at) ASC LIMIT 10"),
    pool.query('SELECT 1 FROM academy_certificates WHERE member_id=$1 LIMIT 1',[req.user.id]),
    pool.query("SELECT streak_count,local_date,points_awarded FROM workhub_engagement_checkins WHERE member_id=$1 ORDER BY local_date DESC LIMIT 1",[req.user.id]),
    pool.query("SELECT COALESCE(SUM(points),0)::int AS total,(SELECT COUNT(*)::int FROM workhub_engagement_point_events WHERE member_id=$1) AS events FROM workhub_engagement_point_events WHERE member_id=$1",[req.user.id]),
    pool.query("SELECT event_key FROM workhub_engagement_point_events WHERE member_id=$1 AND source LIKE 'challenge:%'",[req.user.id])
   ]);
   const approved=Number(totals.rows[0]?.approved||0),today=Number(totals.rows[0]?.approved_today||0),lessons=Number(todayLessons.rows[0]?.completed||0),level=levelFor(approved),weekly=Number(week.rows[0]?.approved||0),last=checkin.rows[0]||null,todayDate=nairobiDate();
   const currentStreak=last&&String(last.local_date).slice(0,10)===todayDate?Number(last.streak_count):last&&String(last.local_date).slice(0,10)===previousDate(todayDate)?Number(last.streak_count):0;
   const claimed=new Set(claims.rows.map(x=>x.event_key));
   const challenges=[
    {id:'approved-task-today',title:'Verified work today',description:'Have one genuine task submission approved today.',progress:Math.min(today,1),target:1,complete:today>=1,points:15,periodLabel:'Resets at midnight East Africa Time'},
    {id:'academy-lesson-today',title:'Learn something new',description:'Complete one WORKHUB Academy lesson today.',progress:Math.min(lessons,1),target:1,complete:lessons>=1,points:10,periodLabel:'Resets at midnight East Africa Time'},
    {id:'weekly-three',title:'Build a weekly rhythm',description:'Reach three approved assignments this week.',progress:Math.min(weekly,3),target:3,complete:weekly>=3,points:30,periodLabel:'Resets every Monday East Africa Time'}
   ].map(c=>({...c,claimed:claimed.has('challenge:'+req.user.id+':'+c.id+':'+(c.id==='weekly-three'?(()=>{const d=new Date(todayDate+'T12:00:00+03:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);})():todayDate)),claimable:c.complete&&!claimed.has('challenge:'+req.user.id+':'+c.id+':'+(c.id==='weekly-three'?(()=>{const d=new Date(todayDate+'T12:00:00+03:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);})():todayDate))}));
   const leaderboard=board.rows.map((m,i)=>({rank:i+1,displayName:m.display_name,approvedTasks:Number(m.approved_tasks)}));
   const pointLeaders=await pool.query("SELECT COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,COALESCE(SUM(e.points),0)::int AS points FROM members m JOIN workhub_engagement_point_events e ON e.member_id=m.id WHERE m.account_status='active' AND m.role IN ('member','worker') GROUP BY m.id,m.username ORDER BY points DESC,MIN(e.created_at) ASC LIMIT 10");
   return json(res,{approvedTasks:approved,level,badges:[
    {id:'first-task',name:'First Verified Task',icon:'🌱',description:'Complete your first approved assignment.',earned:approved>=1},
    {id:'ten-tasks',name:'Reliable Contributor',icon:'⭐',description:'Reach 10 approved assignments.',earned:approved>=10},
    {id:'fifty-tasks',name:'Power Contributor',icon:'🏅',description:'Reach 50 approved assignments.',earned:approved>=50},
    {id:'academy',name:'Work Ready',icon:'🎓',description:'Earn your WORKHUB Academy certificate.',earned:certificate.rowCount>0},
    {id:'seven-day-streak',name:'Seven-day streak',icon:'🔥',description:'Check in for seven consecutive days.',earned:currentStreak>=7}
   ],challenges,leaderboard,engagement:{streak:currentStreak,longestStreak:Number(last?.streak_count||0),points:Number(points.rows[0]?.total||0),checkinToday:!!last&&String(last.local_date).slice(0,10)===todayDate,pointLeaders:pointLeaders.rows.map((x,i)=>({rank:i+1,displayName:x.display_name,points:Number(x.points)}))},disclaimer:'Achievement points and streaks are recognition features only. They are not cash, cannot be withdrawn or transferred, and do not change approved task earnings. Sponsored rewards, if introduced, will be separately funded and announced.'});
  }catch(e){console.error('WORKHUB_GROWTH_READ_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Progress data is temporarily unavailable.'},503);}
 });
 app.get('/api/admin/engagement',auth,admin,async(req,res)=>{
  try{const [daily,totals,leaders]=await Promise.all([
   pool.query("SELECT COUNT(DISTINCT member_id)::int AS active_today FROM workhub_engagement_checkins WHERE local_date=$1",[nairobiDate()]),
   pool.query("SELECT COUNT(*)::int AS checkins,COALESCE(SUM(points),0)::int AS points_awarded,COUNT(DISTINCT member_id)::int AS members FROM workhub_engagement_point_events"),
   pool.query("SELECT COALESCE(NULLIF(m.username,''),m.full_name) AS member_name,COALESCE(SUM(e.points),0)::int AS points FROM members m JOIN workhub_engagement_point_events e ON e.member_id=m.id GROUP BY m.id,m.username,m.full_name ORDER BY points DESC LIMIT 20")
  ]);return json(res,{activeToday:daily.rows[0].active_today,totals:totals.rows[0],leaders:leaders.rows});}
  catch(e){return json(res,{error:'Engagement reporting is temporarily unavailable.'},503);}
 });
}
module.exports={LEVELS,levelFor,streakReward,nairobiDate,previousDate,ensureGrowthSchema,registerGrowth};
