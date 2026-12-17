const LEVELS=[
 {name:'Newcomer',min:0,description:'Your WORKHUB journey starts here.'},
 {name:'Explorer',min:5,description:'You have built momentum with verified work.'},
 {name:'Contributor',min:15,description:'You are becoming a consistent WORKHUB contributor.'},
 {name:'Professional',min:40,description:'Your verified work shows strong consistency.'},
 {name:'Elite',min:100,description:'You are among WORKHUB most experienced contributors.'}
];
function levelFor(count){const n=Math.max(0,Number(count)||0);let i=0;for(let x=0;x<LEVELS.length;x++)if(n>=LEVELS[x].min)i=x;const cur=LEVELS[i],next=LEVELS[i+1]||null;return{name:cur.name,description:cur.description,min:cur.min,nextName:next?next.name:null,remaining:next?Math.max(0,next.min-n):0};}
function registerGrowth(app,{pool,auth,json}){
 app.get('/api/my/growth',auth,async(req,res)=>{
  try{
   const [totals,week,todayLessons,board,certificate]=await Promise.all([
    pool.query("SELECT COUNT(*)::int AS approved,COUNT(*) FILTER (WHERE reviewed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi'))::int AS approved_today FROM task_submissions WHERE member_id=$1 AND status='approved'",[req.user.id]),
    pool.query("SELECT COUNT(*)::int AS approved FROM task_submissions WHERE member_id=$1 AND status='approved' AND reviewed_at >= ((date_trunc('week',now() AT TIME ZONE 'Africa/Nairobi')) AT TIME ZONE 'Africa/Nairobi')",[req.user.id]),
    pool.query("SELECT COUNT(*)::int AS completed FROM academy_lesson_progress WHERE member_id=$1 AND completed_at >= (date_trunc('day',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')",[req.user.id]),
    pool.query("SELECT m.id,COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,COUNT(s.id)::int AS approved_tasks FROM members m JOIN task_submissions s ON s.member_id=m.id AND s.status='approved' WHERE m.account_status='active' AND m.role IN ('member','worker') GROUP BY m.id,m.username ORDER BY approved_tasks DESC,MIN(s.reviewed_at) ASC LIMIT 10"),
    pool.query('SELECT 1 FROM academy_certificates WHERE member_id=$1 LIMIT 1',[req.user.id])
   ]);
   const approved=Number(totals.rows[0]?.approved||0),today=Number(totals.rows[0]?.approved_today||0),lessons=Number(todayLessons.rows[0]?.completed||0),level=levelFor(approved),weekly=Number(week.rows[0]?.approved||0);
   const badges=[
    {id:'first-task',name:'First Verified Task',icon:'🌱',description:'Complete your first approved assignment.',earned:approved>=1},
    {id:'ten-tasks',name:'Reliable Contributor',icon:'⭐',description:'Reach 10 approved assignments.',earned:approved>=10},
    {id:'fifty-tasks',name:'Power Contributor',icon:'🏅',description:'Reach 50 approved assignments.',earned:approved>=50},
    {id:'academy',name:'Work Ready',icon:'🎓',description:'Earn your WORKHUB Academy certificate.',earned:certificate.rowCount>0}
   ];
   const challenges=[
    {id:'approved-task-today',title:'Verified work today',description:'Have one genuine task submission approved today.',progress:Math.min(today,1),target:1,complete:today>=1,periodLabel:'Resets at midnight East Africa Time'},
    {id:'academy-lesson-today',title:'Learn something new',description:'Complete one WORKHUB Academy lesson today.',progress:Math.min(lessons,1),target:1,complete:lessons>=1,periodLabel:'Resets at midnight East Africa Time'},
    {id:'weekly-three',title:'Build a weekly rhythm',description:'Reach three approved assignments this week.',progress:Math.min(weekly,3),target:3,complete:weekly>=3,periodLabel:'Resets every Monday East Africa Time'}
   ];
   const leaderboard=board.rows.map((m,i)=>({rank:i+1,displayName:m.display_name,approvedTasks:Number(m.approved_tasks)}));
   return json(res,{approvedTasks:approved,level,badges,challenges,leaderboard,disclaimer:'Levels and challenges are recognition features, not cash rewards. Only approved, genuine work counts.'});
  }catch(e){console.error('WORKHUB_GROWTH_READ_FAILED',{code:e?.code||'UNKNOWN'});return json(res,{error:'Progress data is temporarily unavailable.'},503);}
 });
}
module.exports={LEVELS,levelFor,registerGrowth};