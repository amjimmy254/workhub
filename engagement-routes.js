const NAIROBI_TZ = "Africa/Nairobi";
function registerEngagement(app,{pool,auth,json}){
  app.get("/api/my/engagement",auth,async(req,res)=>{
    try{
      const r=await pool.query(`SELECT checkin_date::text,points_earned FROM member_daily_checkins WHERE member_id=$1 ORDER BY checkin_date DESC LIMIT 365`,[req.user.id]);
      const rows=r.rows, today=(await pool.query("SELECT (now() AT TIME ZONE 'Africa/Nairobi')::date::text AS day")).rows[0].day;
      let streak=0, cursor=new Date(today+"T00:00:00Z");
      for(const row of rows){const d=new Date(String(row.checkin_date).slice(0,10)+"T00:00:00Z");if(d.getTime()===cursor.getTime()){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}else if(d.getTime()<cursor.getTime())break;}
      const total=rows.reduce((n,x)=>n+Number(x.points_earned||0),0),claimed=rows.some(x=>String(x.checkin_date).slice(0,10)===today);
      return json(res,{today,streak,points:total,checkedInToday:claimed,nextMilestone:streak<3?3:streak<7?7:streak<30?30:null,history:rows.slice(0,7).map(x=>({date:String(x.checkin_date).slice(0,10),points:Number(x.points_earned)})),disclaimer:"Engagement points are recognition points only. They have no cash value, cannot be withdrawn or exchanged, and are separate from approved task earnings."});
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
      const bonus=streak===3?10:streak===7?25:streak===30?100:0;
      const earned=5+bonus;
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
}
module.exports={registerEngagement,ensureEngagementSchema};
