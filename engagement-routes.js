const NAIROBI_TZ = "Africa/Nairobi";
function dailyCheckinPoints(streak){return streak===1?5:streak===2?10:streak===3?15:streak===7?50:streak===30?250:5;}
function registerEngagement(app,{pool,auth,json}){
  app.get("/api/my/engagement",auth,async(req,res)=>{
    try{
      const r=await pool.query("SELECT checkin_date::text,points_earned FROM member_daily_checkins WHERE member_id=$1 ORDER BY checkin_date DESC LIMIT 365",[req.user.id]);
      const rows=r.rows,today=(await pool.query("SELECT (now() AT TIME ZONE 'Africa/Nairobi')::date::text AS day")).rows[0].day;
      let streak=0,cursor=new Date(today+"T00:00:00Z");
      for(const row of rows){const d=new Date(String(row.checkin_date).slice(0,10)+"T00:00:00Z");if(d.getTime()===cursor.getTime()){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}else if(d.getTime()<cursor.getTime())break;}
      const claimed=rows.some(x=>String(x.checkin_date).slice(0,10)===today);
      const [checkinTotals,challengePoints,pointLeaders]=await Promise.all([
        pool.query("SELECT COALESCE(SUM(points_earned),0)::int AS total FROM member_daily_checkins WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COALESCE(SUM(points_earned),0)::int AS total FROM member_challenge_rewards WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,(COALESCE((SELECT SUM(d.points_earned) FROM member_daily_checkins d WHERE d.member_id=m.id),0)+COALESCE((SELECT SUM(r.points_earned) FROM member_challenge_rewards r WHERE r.member_id=m.id),0))::int AS points FROM members m WHERE m.account_status='active' AND m.role IN ('member','worker') AND (EXISTS(SELECT 1 FROM member_daily_checkins d WHERE d.member_id=m.id) OR EXISTS(SELECT 1 FROM member_challenge_rewards r WHERE r.member_id=m.id)) ORDER BY points DESC LIMIT 10")
      ]);
      const total=Number(checkinTotals.rows[0].total||0)+Number(challengePoints.rows[0].total||0);
      return json(res,{today,streak,points:total,checkedInToday:claimed,pointLeaders:pointLeaders.rows.map((x,i)=>({rank:i+1,displayName:x.display_name,points:Number(x.points)})),nextMilestone:streak<3?3:streak<7?7:streak<30?30:null,history:rows.slice(0,7).map(x=>({date:String(x.checkin_date).slice(0,10),points:Number(x.points_earned)})),disclaimer:"Engagement points are recognition points only. They have no cash value, cannot be withdrawn or exchanged, and are separate from approved task earnings."});
    }catch(e){console.error("WORKHUB_ENGAGEMENT_READ_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Daily engagement is temporarily unavailable."},503);}
  });
  app.post("/api/my/engagement/check-in",auth,async(req,res)=>{
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      await client.query("SELECT id FROM members WHERE id=$1 FOR UPDATE",[req.user.id]);
      const day=(await client.query("SELECT (now() AT TIME ZONE 'Africa/Nairobi')::date::text AS day")).rows[0].day;
      const prior=(await client.query("SELECT checkin_date::text FROM member_daily_checkins WHERE member_id=$1 ORDER BY checkin_date DESC LIMIT 35",[req.user.id])).rows;
      const insert=await client.query("INSERT INTO member_daily_checkins(member_id,checkin_date,points_earned) VALUES($1,$2,5) ON CONFLICT(member_id,checkin_date) DO NOTHING RETURNING points_earned",[req.user.id,day]);
      if(!insert.rowCount){await client.query("COMMIT");return json(res,{claimed:false,message:"You have already checked in today."});}
      let streak=1;const cursor=new Date(day+"T00:00:00Z");cursor.setUTCDate(cursor.getUTCDate()-1);
      for(const row of prior){const d=new Date(String(row.checkin_date).slice(0,10)+"T00:00:00Z");if(d.getTime()===cursor.getTime()){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}else break;}
      const earned=dailyCheckinPoints(streak);
      const bonus=Math.max(0,earned-5);
      await client.query("UPDATE member_daily_checkins SET points_earned=$3 WHERE member_id=$1 AND checkin_date=$2",[req.user.id,day,earned]);
      await client.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Daily check-in complete',$2,'engagement')",[req.user.id,"You checked in for day "+streak+" and earned "+earned+" recognition points. These points have no cash value."]);
      await client.query("COMMIT");
      return json(res,{claimed:true,today:day,streak,pointsEarned:earned,bonus,message:"Check-in complete. Keep your streak going!"});
    }catch(e){await client.query("ROLLBACK").catch(()=>{});console.error("WORKHUB_ENGAGEMENT_CHECKIN_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Your check-in could not be saved. Please try again."},503);}
    finally{client.release();}
  });
}
async function ensureEngagementSchema(pool){
  await pool.query("CREATE TABLE IF NOT EXISTS member_daily_checkins(member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,checkin_date date NOT NULL,points_earned integer NOT NULL DEFAULT 5 CHECK(points_earned>=0),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(member_id,checkin_date))");
  await pool.query("CREATE INDEX IF NOT EXISTS member_daily_checkins_date_idx ON member_daily_checkins(checkin_date DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS member_challenge_rewards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,challenge_id text NOT NULL,period_start date NOT NULL,points_earned integer NOT NULL CHECK(points_earned>0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(member_id,challenge_id,period_start))");
  await pool.query("CREATE INDEX IF NOT EXISTS member_challenge_rewards_member_idx ON member_challenge_rewards(member_id,created_at DESC)");
}
module.exports={registerEngagement,ensureEngagementSchema,dailyCheckinPoints};
