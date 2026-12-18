const NAIROBI_TZ = "Africa/Nairobi";
function dailyCheckinPoints(streak){return streak===1?5:streak===2?10:streak===3?15:streak===7?50:streak===30?250:5;}
function cashRewardForCheckin(weekday,weekdayCheckins){const day=Number(weekday);return day>=1&&day<=4?5:day===5&&Number(weekdayCheckins)===5?20:0;}
function registerEngagement(app,{pool,auth,admin,json,ledger}){
  app.get("/api/my/engagement",auth,async(req,res)=>{
    try{
      const r=await pool.query("SELECT checkin_date::text,points_earned FROM member_daily_checkins WHERE member_id=$1 ORDER BY checkin_date DESC LIMIT 365",[req.user.id]);
      const rows=r.rows,today=(await pool.query("SELECT (now() AT TIME ZONE 'Africa/Nairobi')::date::text AS day")).rows[0].day;
      let streak=0,cursor=new Date(today+"T00:00:00Z");
      for(const row of rows){const d=new Date(String(row.checkin_date).slice(0,10)+"T00:00:00Z");if(d.getTime()===cursor.getTime()){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}else if(d.getTime()<cursor.getTime())break;}
      const claimed=rows.some(x=>String(x.checkin_date).slice(0,10)===today);
      const [checkinTotals,challengePoints,cashTotals,walletInfo,weekInfo,cashClaimToday,minimumInfo,pointLeaders]=await Promise.all([
        pool.query("SELECT COALESCE(SUM(points_earned),0)::int AS total FROM member_daily_checkins WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COALESCE(SUM(points_earned),0)::int AS total FROM member_challenge_rewards WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COALESCE(SUM(amount_kes),0)::int AS total,COUNT(*) FILTER(WHERE amount_kes>0)::int AS paid_days FROM member_cash_rewards WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COALESCE(earnings_balance,0)::bigint AS balance FROM wallets WHERE member_id=$1",[req.user.id]),
        pool.query("SELECT COUNT(*)::int AS days FROM member_daily_checkins WHERE member_id=$1 AND checkin_date >= date_trunc('week', (now() AT TIME ZONE 'Africa/Nairobi'))::date AND checkin_date <= LEAST((now() AT TIME ZONE 'Africa/Nairobi')::date,date_trunc('week',(now() AT TIME ZONE 'Africa/Nairobi'))::date+4)",[req.user.id]),
        pool.query("SELECT EXISTS(SELECT 1 FROM member_cash_rewards WHERE member_id=$1 AND reward_date=$2::date) AS claimed",[req.user.id,today]),
        pool.query("SELECT minimum_withdrawal_balance FROM workhub_finance_settings WHERE singleton=true"),
        pool.query("SELECT COALESCE(NULLIF(m.username,''),'Member-'||upper(substr(replace(m.id::text,'-',''),1,4))) AS display_name,(COALESCE((SELECT SUM(d.points_earned) FROM member_daily_checkins d WHERE d.member_id=m.id),0)+COALESCE((SELECT SUM(r.points_earned) FROM member_challenge_rewards r WHERE r.member_id=m.id),0))::int AS points FROM members m WHERE m.account_status='active' AND m.role IN ('member','worker') AND (EXISTS(SELECT 1 FROM member_daily_checkins d WHERE d.member_id=m.id) OR EXISTS(SELECT 1 FROM member_challenge_rewards r WHERE r.member_id=m.id)) ORDER BY points DESC LIMIT 10")
      ]);
      const total=Number(checkinTotals.rows[0].total||0)+Number(challengePoints.rows[0].total||0);
      return json(res,{today,streak,points:total,checkedInToday:claimed,cashClaimedToday:Boolean(cashClaimToday.rows[0]?.claimed),cashRewards:{total:Number(cashTotals.rows[0]?.total||0),paidDays:Number(cashTotals.rows[0]?.paid_days||0),weekCheckins:Number(weekInfo.rows[0]?.days||0),weekTarget:5,weeklyBonusEligible:Number(weekInfo.rows[0]?.days||0)>=5,weeklyBonusAmount:20,balance:Number(walletInfo.rows[0]?.balance||0),minimumWithdrawal:Number(minimumInfo.rows[0]?.minimum_withdrawal_balance||800)},pointLeaders:pointLeaders.rows.map((x,i)=>({rank:i+1,displayName:x.display_name,points:Number(x.points)})),nextMilestone:streak<3?3:streak<7?7:streak<30?30:null,history:rows.slice(0,7).map(x=>({date:String(x.checkin_date).slice(0,10),points:Number(x.points_earned)})),disclaimer:"Engagement points are recognition points only. They have no cash value, cannot be withdrawn or exchanged, and are separate from approved task earnings."});
    }catch(e){console.error("WORKHUB_ENGAGEMENT_READ_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Daily engagement is temporarily unavailable."},503);}
  });
  app.post("/api/my/engagement/check-in",auth,async(req,res)=>{
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      await client.query("SELECT id FROM members WHERE id=$1 FOR UPDATE",[req.user.id]);
      const day=(await client.query("SELECT (now() AT TIME ZONE 'Africa/Nairobi')::date::text AS day")).rows[0].day;
      const prior=(await client.query("SELECT checkin_date::text FROM member_daily_checkins WHERE member_id=$1 ORDER BY checkin_date DESC LIMIT 35",[req.user.id])).rows;
      const pointsInsert=await client.query("INSERT INTO member_daily_checkins(member_id,checkin_date,points_earned) VALUES($1,$2,5) ON CONFLICT(member_id,checkin_date) DO NOTHING RETURNING points_earned",[req.user.id,day]);
      let streak=0,pointsEarned=0;
      if(pointsInsert.rowCount){
        streak=1;
        const cursor=new Date(day+"T00:00:00Z");cursor.setUTCDate(cursor.getUTCDate()-1);
        for(const row of prior){const d=new Date(String(row.checkin_date).slice(0,10)+"T00:00:00Z");if(d.getTime()===cursor.getTime()){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}else break;}
        pointsEarned=dailyCheckinPoints(streak);
        await client.query("UPDATE member_daily_checkins SET points_earned=$3 WHERE member_id=$1 AND checkin_date=$2",[req.user.id,day,pointsEarned]);
      }
      const calendar=(await client.query("SELECT extract(isodow FROM $1::date)::int AS weekday,($1::date - (extract(isodow FROM $1::date)::int-1))::date::text AS week_start",[day])).rows[0];
      let cashAmount=cashRewardForCheckin(calendar.weekday,0),cashReason=calendar.weekday>=1&&calendar.weekday<=4?"daily_checkin":"no_cash_reward";
      if(calendar.weekday===5){
        const weekdays=Number((await client.query("SELECT COUNT(*)::int AS n FROM member_daily_checkins WHERE member_id=$1 AND checkin_date BETWEEN $2::date AND $3::date",[req.user.id,calendar.week_start,day])).rows[0].n||0);
        cashAmount=cashRewardForCheckin(calendar.weekday,weekdays);
        cashReason=weekdays===5?"friday_streak_bonus":"friday_streak_missed";
      }
      const cashReference="daily-checkin:"+req.user.id+":"+day;
      const cashInsert=await client.query("INSERT INTO member_cash_rewards(member_id,reward_date,reward_type,amount_kes,reference) VALUES($1,$2,$3,$4,$5) ON CONFLICT(member_id,reward_date) DO NOTHING RETURNING amount_kes",[req.user.id,day,cashReason,cashAmount,cashReference]);
      const cashClaimed=Boolean(cashInsert.rowCount);
      if(!cashClaimed){
        const existing=(await client.query("SELECT amount_kes FROM member_cash_rewards WHERE member_id=$1 AND reward_date=$2",[req.user.id,day])).rows[0];
        cashAmount=Number(existing?.amount_kes||0);
      }
      let cashBalance=0;
      if(cashClaimed&&cashAmount>0){
        const wallet=(await client.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[req.user.id])).rows[0];
        if(!wallet)throw Error("Member wallet not found.");
        cashBalance=Number(wallet.earnings_balance)+cashAmount;
        await client.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[cashBalance,cashBalance,wallet.id]);
        await ledger(client,{memberId:req.user.id,walletId:wallet.id,bucket:"earnings",type:"daily_checkin_reward",amount:cashAmount,balance:cashBalance,reference:cashReference,description:cashAmount===20?"Friday five-day streak reward":"Daily check-in reward"});
      }else{
        const wallet=(await client.query("SELECT earnings_balance FROM wallets WHERE member_id=$1",[req.user.id])).rows[0];
        cashBalance=Number(wallet?.earnings_balance||0);
      }
      const rewardMessage=cashClaimed?(cashAmount===20?"Friday streak completed! KSh 20 has been added to your balance.":cashAmount===5?"KSh 5 has been added to your balance.":"Check-in recorded. Complete all five weekday check-ins to earn Friday's KSh 20 reward."):(cashAmount>0?"You have already claimed today's cash reward.":"Today's check-in has already been recorded.");
      if(cashClaimed)await client.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Daily check-in reward',$2,'engagement')",[req.user.id,rewardMessage]);
      await client.query("COMMIT");
      return json(res,{claimed:cashClaimed,cashClaimedToday:true,pointsClaimed:Boolean(pointsInsert.rowCount),today:day,streak,pointsEarned,cashReward:cashAmount,cashBalance,bonus:cashAmount===20,message:rewardMessage});
    }catch(e){await client.query("ROLLBACK").catch(()=>{});console.error("WORKHUB_ENGAGEMENT_CHECKIN_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Your check-in could not be saved. Please try again."},503);}
    finally{client.release();}
  });
  app.get("/api/admin/cash-rewards",auth,admin,async(req,res)=>{
    const [totals,recent]=await Promise.all([
      pool.query("SELECT COALESCE(SUM(amount_kes),0)::bigint AS total_awarded,COUNT(*) FILTER(WHERE amount_kes>0)::int AS paid_rewards,COUNT(DISTINCT member_id)::int AS members_rewarded FROM member_cash_rewards"),
      pool.query("SELECT r.reward_date::text,r.reward_type,r.amount_kes,r.reference,r.created_at,m.full_name,m.email,m.username FROM member_cash_rewards r JOIN members m ON m.id=r.member_id ORDER BY r.reward_date DESC,r.created_at DESC LIMIT 200")
    ]);
    return json(res,{totals:totals.rows[0],rewards:recent.rows});
  });
}
async function ensureEngagementSchema(pool){
  await pool.query("CREATE TABLE IF NOT EXISTS member_cash_rewards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,reward_date date NOT NULL,reward_type text NOT NULL CHECK(reward_type IN ('daily_checkin','friday_streak_bonus','friday_streak_missed','no_cash_reward')),amount_kes integer NOT NULL CHECK(amount_kes>=0),reference text NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(member_id,reward_date))");
  await pool.query("CREATE INDEX IF NOT EXISTS member_cash_rewards_member_date_idx ON member_cash_rewards(member_id,reward_date DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS member_daily_checkins(member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,checkin_date date NOT NULL,points_earned integer NOT NULL DEFAULT 5 CHECK(points_earned>=0),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(member_id,checkin_date))");
  await pool.query("CREATE INDEX IF NOT EXISTS member_daily_checkins_date_idx ON member_daily_checkins(checkin_date DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS member_challenge_rewards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,challenge_id text NOT NULL,period_start date NOT NULL,points_earned integer NOT NULL CHECK(points_earned>0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(member_id,challenge_id,period_start))");
  await pool.query("CREATE INDEX IF NOT EXISTS member_challenge_rewards_member_idx ON member_challenge_rewards(member_id,created_at DESC)");
}
module.exports={registerEngagement,ensureEngagementSchema,dailyCheckinPoints,cashRewardForCheckin};
