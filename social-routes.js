"use strict";

const crypto = require("crypto");
const multer = require("multer");
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");

const socialUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
});
const parseSocialUpload = (req, res, next) => socialUpload.single("screenshot")(req, res, err => {
  if (err) return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Screenshot must be 8 MB or smaller." : "Choose one JPG, PNG or WEBP screenshot." });
  next();
});
const campaignMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, ["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"].includes(file.mimetype))
});
const parseCampaignMedia = (req,res,next) => campaignMediaUpload.single("media")(req,res,err => {
  if(err) return res.status(err.code==="LIMIT_FILE_SIZE"?413:400).json({error:err.code==="LIMIT_FILE_SIZE"?"Campaign media must be 50 MB or smaller.":"Choose JPG, PNG, WEBP, MP4 or WEBM media."});
  next();
});
function campaignMediaType(buffer) {
  const img=imageType(buffer); if(img) return img;
  if(buffer.length>=12 && buffer.toString("ascii",4,8)==="ftyp") return buffer.toString("ascii",8,12)==="qt  "?"video/quicktime":"video/mp4";
  if(buffer.length>=4 && buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))) return "video/webm";
  return null;
}
function storageClient() {
  const { B2_ENDPOINT, B2_REGION, B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME } = process.env;
  const hasB2Config = [B2_ENDPOINT, B2_REGION, B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME].some(Boolean);
  if (hasB2Config) {
    if (!B2_ENDPOINT || !B2_REGION || !B2_KEY_ID || !B2_APPLICATION_KEY || !B2_BUCKET_NAME) {
      throw Error("Backblaze B2 storage is not fully configured yet. Please try again later.");
    }
    const endpoint = B2_ENDPOINT.startsWith("http") ? B2_ENDPOINT : "https://" + B2_ENDPOINT;
    return {
      client: new S3Client({
        region: B2_REGION,
        endpoint,
        credentials: { accessKeyId: B2_KEY_ID, secretAccessKey: B2_APPLICATION_KEY }
      }),
      bucket: B2_BUCKET_NAME
    };
  }

  // Keep existing R2 configuration working until B2 credentials are added and verified.
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw Error("Private media storage is not configured yet. Please try again later.");
  }
  return {
    client: new S3Client({
      region: "auto",
      endpoint: "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY }
    }),
    bucket: R2_BUCKET_NAME
  };
}
function imageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "image/png";
  if (buffer.length >= 12 && buffer.toString("ascii",0,4) === "RIFF" && buffer.toString("ascii",8,12) === "WEBP") return "image/webp";
  return null;
}

async function ensureSocialSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS social_campaigns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      title text NOT NULL,
      platform text NOT NULL CHECK(platform IN ('Instagram','TikTok','YouTube','LinkedIn','Facebook','X / Twitter','WhatsApp')),
      image_url text NOT NULL,
      instructions text NOT NULL,
      required_views integer NOT NULL CHECK(required_views > 0),
      reward_kes bigint NOT NULL CHECK(reward_kes > 0),
      capacity integer NOT NULL CHECK(capacity > 0),
      claimed_count integer NOT NULL DEFAULT 0,
      funding_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      reserved_total bigint NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','paused','completed')),
      created_by uuid REFERENCES members(id) ON DELETE SET NULL,
      approved_by uuid REFERENCES members(id) ON DELETE SET NULL,
      published_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS social_evidence_uploads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL REFERENCES social_campaigns(id) ON DELETE RESTRICT,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      object_key text NOT NULL UNIQUE,
      content_type text NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp')),
      file_size integer NOT NULL CHECK(file_size > 0 AND file_size <= 8388608),
      created_at timestamptz NOT NULL DEFAULT now(),
      consumed_at timestamptz
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS social_submissions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL REFERENCES social_campaigns(id) ON DELETE RESTRICT,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      post_url text NOT NULL,
      screenshot_url text NOT NULL,
      reported_views integer NOT NULL CHECK(reported_views >= 0),
      status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      review_note text,
      reward_paid bigint,
      reviewed_by uuid REFERENCES members(id) ON DELETE SET NULL,
      submitted_at timestamptz NOT NULL DEFAULT now(),
      reviewed_at timestamptz,
      UNIQUE(campaign_id,member_id)
    )
  `);
  await pool.query("ALTER TABLE social_submissions ADD COLUMN IF NOT EXISTS screenshot_upload_id uuid REFERENCES social_evidence_uploads(id) ON DELETE RESTRICT");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS social_campaign_media_uploads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      admin_member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      object_key text NOT NULL UNIQUE,
      content_type text NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime')),
      file_size integer NOT NULL CHECK(file_size > 0 AND file_size <= 52428800),
      original_name text NOT NULL,
      consumed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("ALTER TABLE social_campaigns ADD COLUMN IF NOT EXISTS media_upload_id uuid REFERENCES social_campaign_media_uploads(id) ON DELETE RESTRICT");
  await pool.query("ALTER TABLE social_campaign_media_uploads DROP CONSTRAINT IF EXISTS social_campaign_media_uploads_content_type_check");
  await pool.query("ALTER TABLE social_campaign_media_uploads ADD CONSTRAINT social_campaign_media_uploads_content_type_check CHECK(content_type IN ('image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'))");
  await pool.query("ALTER TABLE social_campaigns ADD COLUMN IF NOT EXISTS caption text NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE social_campaigns ADD COLUMN IF NOT EXISTS hashtags text NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE social_submissions ADD COLUMN IF NOT EXISTS review_after timestamptz");
  await pool.query("ALTER TABLE social_submissions ADD COLUMN IF NOT EXISTS review_by timestamptz");
  await pool.query("UPDATE social_submissions SET review_after=submitted_at+interval '24 hours',review_by=submitted_at+interval '48 hours' WHERE review_after IS NULL OR review_by IS NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_social_campaign_status ON social_campaigns(status,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_social_submission_status ON social_submissions(status,submitted_at)");
}

function registerSocial(app,{pool,auth,admin,tx,json,ledger,verifyTikTokSubmission}) {
  const platforms=['TikTok'];
  const secureUrl=(v)=>{const s=String(v||'').trim();let u;try{u=new URL(s);}catch{throw Error('Enter a valid HTTPS link.');}if(u.protocol!=='https:'||u.username||u.password)throw Error('Links must use HTTPS.');return u.toString();};

  app.get('/api/my/social-campaigns',auth,async(req,res)=>{
    const [c,s]=await Promise.all([
      pool.query("SELECT c.id,c.title,c.platform,c.image_url,c.instructions,c.required_views,c.reward_kes,c.capacity,c.claimed_count,c.caption,c.hashtags,c.created_at,c.media_upload_id,mu.content_type AS media_content_type,CASE WHEN c.media_upload_id IS NOT NULL THEN '/api/my/social-campaigns/'||c.id||'/media' ELSE c.image_url END AS media_url FROM social_campaigns c LEFT JOIN social_campaign_media_uploads mu ON mu.id=c.media_upload_id WHERE c.platform='TikTok' AND c.status='published' AND c.claimed_count<c.capacity AND NOT EXISTS(SELECT 1 FROM social_submissions x WHERE x.campaign_id=c.id AND x.member_id=$1) ORDER BY c.created_at DESC",[req.user.id]),
      pool.query("SELECT s.id,s.status,s.reported_views,s.review_note,s.reward_paid,s.submitted_at,s.review_after,s.review_by,s.screenshot_upload_id,c.title,c.platform,c.reward_kes FROM social_submissions s JOIN social_campaigns c ON c.id=s.campaign_id WHERE s.member_id=$1 ORDER BY s.submitted_at DESC LIMIT 100",[req.user.id])
    ]);
    const stats=await pool.query("SELECT COALESCE(SUM(reward_paid),0) AS earned,COUNT(*)::int AS submissions FROM social_submissions WHERE member_id=$1 AND status='approved'",[req.user.id]);
    return json(res,{campaigns:c.rows,submissions:s.rows,stats:stats.rows[0]});
  });

  app.post('/api/admin/social-campaign-media',auth,admin,parseCampaignMedia,async(req,res)=>{
    let storage,objectKey;
    try{
      if(!req.file)throw Error("Choose a campaign photo or video first.");
      const detected=campaignMediaType(req.file.buffer);
      if(!detected||detected!==req.file.mimetype)throw Error("The selected file does not match a supported image or video format.");
      storage=storageClient();
      const ext=detected==="image/jpeg"?"jpg":detected==="image/png"?"png":detected==="image/webp"?"webp":detected==="video/mp4"?"mp4":"webm";
      objectKey="social-campaign-media/"+req.user.id+"/"+crypto.randomUUID()+"."+ext;
      await storage.client.send(new PutObjectCommand({Bucket:storage.bucket,Key:objectKey,Body:req.file.buffer,ContentType:detected,CacheControl:"private, no-store",Metadata:{admin:String(req.user.id)}}));
      const saved=await pool.query("INSERT INTO social_campaign_media_uploads(admin_member_id,object_key,content_type,file_size,original_name) VALUES($1,$2,$3,$4,$5) RETURNING id",[req.user.id,objectKey,detected,req.file.size,String(req.file.originalname||"campaign-media").slice(0,180)]);
      return json(res,{uploadId:saved.rows[0].id,contentType:detected,message:"Campaign media uploaded securely."},201);
    }catch(e){
      if(storage&&objectKey){try{await storage.client.send(new DeleteObjectCommand({Bucket:storage.bucket,Key:objectKey}));}catch{}}
      return json(res,{error:e.message||"Campaign media upload failed."},400);
    }
  });

  async function sendCampaignMedia(req,res,adminOnly){
    try{
      const sql=adminOnly
        ?"SELECT mu.object_key,mu.content_type FROM social_campaigns c JOIN social_campaign_media_uploads mu ON mu.id=c.media_upload_id WHERE c.id=$1"
        :"SELECT mu.object_key,mu.content_type FROM social_campaigns c JOIN social_campaign_media_uploads mu ON mu.id=c.media_upload_id WHERE c.id=$1 AND c.status='published'";
      const row=(await pool.query(sql,[req.params.id])).rows[0];
      if(!row)return json(res,{error:"Campaign media not found."},404);
      const storage=storageClient(),obj=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:row.object_key}));
      const bytes=await obj.Body.transformToByteArray();
      res.set("Content-Type",row.content_type).set("Content-Length",String(bytes.length)).set("Content-Disposition",'inline; filename="workhub-campaign-media"').set("Cache-Control","private, no-store").set("X-Content-Type-Options","nosniff");
      return res.status(200).end(Buffer.from(bytes));
    }catch(e){return json(res,{error:"Could not retrieve campaign media."},503);}
  }
  app.get('/api/my/social-campaigns/:id/media',auth,(req,res)=>sendCampaignMedia(req,res,false));
  app.get('/api/admin/social-campaigns/:id/media',auth,admin,(req,res)=>sendCampaignMedia(req,res,true));

  app.post('/api/my/social-campaigns/:id/evidence',auth,parseSocialUpload,async(req,res)=>{
    let client, objectKey;
    try {
      if (!req.file) throw Error("Choose a JPG, PNG or WEBP screenshot from your phone.");
      const detected=imageType(req.file.buffer);
      if (!detected || detected!==req.file.mimetype) throw Error("The selected file is not a supported image.");
      const campaign=await pool.query("SELECT c.id FROM social_campaigns c WHERE c.id=$1 AND c.status='published' AND c.claimed_count<c.capacity AND NOT EXISTS(SELECT 1 FROM social_submissions s WHERE s.campaign_id=c.id AND s.member_id=$2)",[req.params.id,req.user.id]);
      if(!campaign.rowCount)throw Error("This campaign is no longer available.");
      const storage=storageClient();client=storage.client;
      const ext=detected==="image/jpeg"?"jpg":detected==="image/png"?"png":"webp";
      objectKey="social-evidence/"+req.user.id+"/"+crypto.randomUUID()+"."+ext;
      await client.send(new PutObjectCommand({Bucket:storage.bucket,Key:objectKey,Body:req.file.buffer,ContentType:detected,CacheControl:"private, no-store",Metadata:{member: String(req.user.id),campaign: String(req.params.id)}}));
      const saved=await pool.query("INSERT INTO social_evidence_uploads(campaign_id,member_id,object_key,content_type,file_size) VALUES($1,$2,$3,$4,$5) RETURNING id",[req.params.id,req.user.id,objectKey,detected,req.file.size]);
      return json(res,{uploadId:saved.rows[0].id,message:"Screenshot uploaded securely."},201);
    } catch(e) {
      if(client&&objectKey){try{const storage=storageClient();await client.send(new DeleteObjectCommand({Bucket:storage.bucket,Key:objectKey}));}catch{}}
      return json(res,{error:e.message||"Screenshot upload failed."},400);
    }
  });

  app.post('/api/my/social-campaigns/:id/submit',auth,async(req,res)=>{
    try{
      const postUrl=secureUrl(req.body.postUrl),uploadId=String(req.body.screenshotUploadId||"");
      if(!/^[0-9a-f-]{36}$/i.test(uploadId))throw Error("Upload your screenshot before submitting.");
      const views=Number(req.body.reportedViews);
      if(!Number.isSafeInteger(views)||views<0||views>1000000000)throw Error('Enter the view count shown on your post.');
      const row=await tx(async db=>{
        const c=(await db.query("SELECT * FROM social_campaigns WHERE id=$1 AND status='published' FOR UPDATE",[req.params.id])).rows[0];
        if(!c||Number(c.claimed_count)>=Number(c.capacity))throw Error('This campaign is no longer available.');
        if(views<Number(c.required_views))throw Error('Your post has not reached the campaign view target yet.');
        const evidence=(await db.query("SELECT id FROM social_evidence_uploads WHERE id=$1 AND campaign_id=$2 AND member_id=$3 AND consumed_at IS NULL FOR UPDATE",[uploadId,c.id,req.user.id])).rows[0];
        if(!evidence)throw Error("Screenshot upload was not found or has already been used. Please upload it again.");
        const x=await db.query("INSERT INTO social_submissions(campaign_id,member_id,post_url,screenshot_url,screenshot_upload_id,reported_views,review_after,review_by) VALUES($1,$2,$3,'',$4,$5,now()+interval '24 hours',now()+interval '48 hours') RETURNING id,submitted_at,review_after,review_by",[c.id,req.user.id,postUrl,uploadId,views]);
        await db.query("UPDATE social_evidence_uploads SET consumed_at=now() WHERE id=$1",[uploadId]);
        await db.query("UPDATE social_campaigns SET claimed_count=claimed_count+1,updated_at=now(),status=CASE WHEN claimed_count+1>=capacity THEN 'completed' ELSE status END WHERE id=$1",[c.id]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'social_submission_received','social_submission',$2,$3::jsonb)",[req.user.id,x.rows[0].id,JSON.stringify({campaignId:c.id,platform:c.platform,reportedViews:views})]);
        return x.rows[0];
      });
      return json(res,{message:'Your post proof is received. WORKHUB will recheck that it remains public after 24 hours and complete the review within the 24–48 hour review window. Earnings are credited only after approval.',submission:row},201);
    }catch(e){return json(res,{error:e.code==='23505'?'You have already submitted for this campaign.':e.message},400);}
  });

  app.get('/api/admin/social-campaigns',auth,admin,async(req,res)=>{
    const [campaigns,submissions,funds]=await Promise.all([
      pool.query("SELECT c.*,f.source_name,f.available_amount,f.reserved_amount,mu.content_type AS media_content_type FROM social_campaigns c LEFT JOIN business_funds f ON f.id=c.funding_id LEFT JOIN social_campaign_media_uploads mu ON mu.id=c.media_upload_id ORDER BY c.created_at DESC LIMIT 200"),
      pool.query("SELECT s.*,c.title,c.platform,c.required_views,c.reward_kes,m.full_name AS member_name,m.email FROM social_submissions s JOIN social_campaigns c ON c.id=s.campaign_id JOIN members m ON m.id=s.member_id WHERE s.status='pending' ORDER BY s.submitted_at LIMIT 200"),
      pool.query("SELECT id,source_name,available_amount FROM business_funds WHERE available_amount>0 ORDER BY created_at DESC LIMIT 100")
    ]);
    return json(res,{campaigns:campaigns.rows,submissions:submissions.rows,funds:funds.rows,platforms});
  });

  app.post('/api/admin/social-campaigns',auth,admin,async(req,res)=>{
    try{
      const title=String(req.body.title||'').trim(),platform=String(req.body.platform||''),instructions=String(req.body.instructions||'').trim(),caption=String(req.body.caption||'').trim(),hashtags=String(req.body.hashtags||'').trim(),mediaUploadId=String(req.body.mediaUploadId||'');
      const requiredViews=Number(req.body.requiredViews),rewardKes=Number(req.body.rewardKes),capacity=Number(req.body.capacity);
      if(title.length<4||title.length>120||!platforms.includes(platform)||instructions.length<20||instructions.length>5000||caption.length>1200||hashtags.length>600||!/^[0-9a-f-]{36}$/i.test(mediaUploadId))throw Error('Enter a campaign title, supported platform, uploaded media and clear instructions (20–5,000 characters).');
      if(!Number.isSafeInteger(requiredViews)||requiredViews<1||requiredViews>100000000||!Number.isSafeInteger(rewardKes)||rewardKes<1||rewardKes>1000000||!Number.isSafeInteger(capacity)||capacity<1||capacity>100000)throw Error('Enter valid whole-number views, KSh reward and campaign capacity.');
      const r=await tx(async db=>{
        const media=(await db.query("SELECT id FROM social_campaign_media_uploads WHERE id=$1 AND admin_member_id=$2 AND consumed_at IS NULL FOR UPDATE",[mediaUploadId,req.user.id])).rows[0];
        if(!media)throw Error("Campaign media upload was not found or has already been used. Upload the media again.");
        const created=await db.query("INSERT INTO social_campaigns(title,platform,image_url,media_upload_id,caption,hashtags,instructions,required_views,reward_kes,capacity,created_by) VALUES($1,$2,'uploaded-media',$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id",[title,platform,mediaUploadId,caption,hashtags,instructions,requiredViews,rewardKes,capacity,req.user.id]);
        await db.query("UPDATE social_campaign_media_uploads SET consumed_at=now() WHERE id=$1",[mediaUploadId]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'social_campaign_created','social_campaign',$2,$3::jsonb)",[req.user.id,created.rows[0].id,JSON.stringify({title,platform,requiredViews,rewardKes,capacity,mediaUploadId})]);
        return created.rows[0];
      });
      return json(res,{message:'Campaign saved as a draft. Select verified business funds and publish it when fully funded.',campaignId:r.id},201);
    }catch(e){return json(res,{error:e.message},400);}
  });

  app.post('/api/admin/social-campaigns/:id/status',auth,admin,async(req,res)=>{
    try{
      const status=String(req.body.status||"");
      if(!["paused","published","completed"].includes(status))throw Error("Choose pause, resume or close.");
      await tx(async db=>{
        const c=(await db.query("SELECT * FROM social_campaigns WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
        if(!c||c.status==="completed")throw Error("This campaign is already closed or unavailable.");
        if(status==="published"){
          if(c.status!=="paused"||Number(c.claimed_count)>=Number(c.capacity))throw Error("Only a paused campaign with open places can be resumed.");
          await db.query("UPDATE social_campaigns SET status='published',updated_at=now() WHERE id=$1",[c.id]);
        }else if(status==="paused"){
          if(c.status!=="published")throw Error("Only a live campaign can be paused.");
          await db.query("UPDATE social_campaigns SET status='paused',updated_at=now() WHERE id=$1",[c.id]);
        }else{
          const pending=await db.query("SELECT COUNT(*)::int AS n FROM social_submissions WHERE campaign_id=$1 AND status='pending'",[c.id]);
          if(Number(pending.rows[0].n)>0)throw Error("Review or reject all pending submissions before closing this campaign.");
          if(c.funding_id&&Number(c.reserved_total)>0){
            const paid=await db.query("SELECT COALESCE(SUM(reward_paid),0)::bigint AS amount FROM social_submissions WHERE campaign_id=$1 AND status='approved'",[c.id]);
            const unused=Math.max(0,Number(c.reserved_total)-Number(paid.rows[0].amount||0));
            if(unused>0)await db.query("UPDATE business_funds SET available_amount=available_amount+$1,reserved_amount=GREATEST(0,reserved_amount-$1) WHERE id=$2",[unused,c.funding_id]);
            await db.query("UPDATE social_campaigns SET reserved_total=$1,status='completed',updated_at=now() WHERE id=$2",[Number(paid.rows[0].amount||0),c.id]);
          }else await db.query("UPDATE social_campaigns SET status='completed',updated_at=now() WHERE id=$1",[c.id]);
        }
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'social_campaign',$3,$4::jsonb)",[req.user.id,"social_campaign_"+status,c.id,JSON.stringify({previousStatus:c.status,newStatus:status})]);
      });
      return json(res,{message:status==="paused"?"Campaign paused.":status==="published"?"Campaign resumed.":"Campaign closed; unused reserved funds were returned to available business funds."});
    }catch(e){return json(res,{error:e.message},400);}
  });

  app.post('/api/admin/social-campaigns/:id/publish',auth,admin,async(req,res)=>{
    try{
      await tx(async db=>{
        const c=(await db.query("SELECT * FROM social_campaigns WHERE id=$1 AND status='draft' FOR UPDATE",[req.params.id])).rows[0];
        if(!c)throw Error('Draft campaign not found.');
        const fund=(await db.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[req.body.fundingId])).rows[0];
        if(!fund)throw Error('Select verified external business-revenue funds.');
        const total=Number(c.reward_kes)*Number(c.capacity);
        if(!Number.isSafeInteger(total)||Number(fund.available_amount)<total)throw Error('The selected fund must cover every campaign reward before publication.');
        await db.query("UPDATE business_funds SET available_amount=available_amount-$1,reserved_amount=reserved_amount+$1 WHERE id=$2",[total,fund.id]);
        await db.query("UPDATE social_campaigns SET funding_id=$1,reserved_total=$2,status='published',approved_by=$3,published_at=now(),updated_at=now() WHERE id=$4",[fund.id,total,req.user.id,c.id]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'social_campaign_published','social_campaign',$2,$3::jsonb)",[req.user.id,c.id,JSON.stringify({fundingId:fund.id,reservedTotal:total})]);
      });
      return json(res,{message:'Campaign published. Its full reward budget is reserved.'});
    }catch(e){return json(res,{error:e.message},400);}
  });

  async function sendSocialEvidence(req,res,adminOnly) {
    try {
      const where=adminOnly?"s.id=$1":"s.id=$1 AND s.member_id=$2";
      const args=adminOnly?[req.params.id]:[req.params.id,req.user.id];
      const row=(await pool.query("SELECT s.screenshot_url,s.screenshot_upload_id,e.object_key,e.content_type FROM social_submissions s LEFT JOIN social_evidence_uploads e ON e.id=s.screenshot_upload_id WHERE "+where,args)).rows[0];
      if(!row)return json(res,{error:"Evidence not found."},404);
      if(!row.screenshot_upload_id){if(row.screenshot_url)return res.redirect(302,row.screenshot_url);return json(res,{error:"Evidence not found."},404);}
      const storage=storageClient(),obj=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:row.object_key}));
      const bytes=await obj.Body.transformToByteArray();
      res.set("Content-Type",row.content_type).set("Content-Length",String(bytes.length)).set("Content-Disposition",'inline; filename="workhub-social-evidence"').set("Cache-Control","private, no-store").set("X-Content-Type-Options","nosniff");
      return res.status(200).end(Buffer.from(bytes));
    } catch(e) { return json(res,{error:"Could not retrieve private screenshot evidence."},503); }
  }
  app.get('/api/admin/social-submissions/:id/evidence',auth,admin,(req,res)=>sendSocialEvidence(req,res,true));
  app.get('/api/my/social-submissions/:id/evidence',auth,(req,res)=>sendSocialEvidence(req,res,false));

  app.post('/api/admin/social-submissions/:id/review',auth,admin,async(req,res)=>{
    try{
      const decision=String(req.body.decision||''),note=String(req.body.note||'').trim(),postStillPublic=req.body.postStillPublic===true;
      if(!['approved','rejected'].includes(decision))throw Error('Choose approve or reject.');
      if(decision==='approved'&&!postStillPublic)throw Error('Confirm that you rechecked the public post after the 24-hour waiting period.');
      if(decision==='approved'){
        const check=(await pool.query("SELECT s.id,s.member_id,s.post_url,s.tiktok_video_id,c.required_views FROM social_submissions s JOIN social_campaigns c ON c.id=s.campaign_id WHERE s.id=$1 AND s.status='pending' AND c.platform='TikTok'",[req.params.id])).rows[0];
        if(!check||!check.tiktok_video_id)throw Error('TikTok submissions must be connected and verified through the official TikTok account before approval.');
        if(typeof verifyTikTokSubmission!=='function')throw Error('TikTok verification is temporarily unavailable.');
        await verifyTikTokSubmission(check);
      }
      if(decision==='rejected'&&note.length<15)throw Error('A clear rejection reason of at least 15 characters is required.');
      if(note.length>2000)throw Error('Review note must be 2,000 characters or fewer.');
      await tx(async db=>{
        const s=(await db.query("SELECT s.*,c.title,c.reward_kes,c.funding_id,c.status AS campaign_status FROM social_submissions s JOIN social_campaigns c ON c.id=s.campaign_id WHERE s.id=$1 FOR UPDATE OF s,c",[req.params.id])).rows[0];
        if(!s||s.status!=='pending')throw Error('Pending social submission not found.');
        if(decision==='approved'&&s.review_after&&new Date(s.review_after).getTime()>Date.now())throw Error('This submission must remain public for at least 24 hours before it can be approved. Recheck the public post after the waiting period.');
        if(decision==='approved'){
          const f=(await db.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[s.funding_id])).rows[0];
          if(!f||Number(f.reserved_amount)<Number(s.reward_kes))throw Error('Reserved campaign funding is missing.');
          const w=(await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[s.member_id])).rows[0];
          if(!w)throw Error('Member wallet not found.');
          const next=Number(w.earnings_balance)+Number(s.reward_kes);
          await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[next,next,w.id]);
          await db.query("UPDATE business_funds SET reserved_amount=reserved_amount-$1 WHERE id=$2",[s.reward_kes,f.id]);
          await ledger(db,{memberId:s.member_id,walletId:w.id,bucket:'earnings',type:'social_promotion_reward',amount:s.reward_kes,balance:next,reference:'social-promotion:'+s.id,description:'Approved WORKHUB social promotion: '+s.title});
          await db.query("UPDATE social_submissions SET status='approved',review_note=$1,reward_paid=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$4",[note||null,s.reward_kes,req.user.id,s.id]);
          await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Social promotion approved',$2,'social_promotion')",[s.member_id,'Your WORKHUB social promotion was approved and KSh '+Number(s.reward_kes).toLocaleString('en-KE')+' has been added to your earnings balance.']);
        }else{
          await db.query("UPDATE social_submissions SET status='rejected',review_note=$1,reviewed_by=$2,reviewed_at=now() WHERE id=$3",[note,req.user.id,s.id]);
          await db.query("UPDATE social_campaigns SET claimed_count=GREATEST(claimed_count-1,0),status=CASE WHEN status='completed' THEN 'published' ELSE status END,updated_at=now() WHERE id=$1",[s.campaign_id]);
          await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Social promotion needs attention',$2,'social_promotion')",[s.member_id,'Your WORKHUB social promotion was not approved: '+note]);
        }
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'social_submission',$3,$4::jsonb)",[req.user.id,'social_submission_'+decision,s.id,JSON.stringify({memberId:s.member_id,campaignId:s.campaign_id,rewardKes:decision==='approved'?Number(s.reward_kes):0,note})]);
      });
      return json(res,{message:decision==='approved'?'Submission approved and funded reward credited.':'Submission rejected; no reward was credited.'});
    }catch(e){return json(res,{error:e.message},400);}
  });
}
module.exports={ensureSocialSchema,registerSocial};
