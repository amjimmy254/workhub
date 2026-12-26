(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const kes=n=>"KSh "+Number(n||0).toLocaleString("en-KE");
let activeAwView=0,awRefreshBusy=false;
async function get(path){const r=await fetch(path,{headers:{Authorization:"Bearer "+token}});const d=await r.json().catch(()=>({error:"Unexpected response"}));if(!r.ok)throw Error(d.error||"Request failed");return d;}
async function post(path,body){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});const d=await r.json().catch(()=>({error:"Unexpected response"}));if(!r.ok)throw Error(d.error||"Request failed");return d;} async function put(path,body){const r=await fetch(path,{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});const d=await r.json().catch(()=>({error:"Unexpected response"}));if(!r.ok)throw Error(d.error||"Request failed");return d;}
const style=document.createElement("style");style.textContent=`#admin .aw-chart{padding:16px;border:1px solid #2a3d53;border-radius:14px;background:#0a1625;overflow-x:auto}#admin .aw-chart svg{width:100%;min-width:420px;height:auto;display:block}#admin .aw-legend{display:flex;gap:20px;color:#9aabc0;font-size:12px;margin-top:8px}#admin .aw-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}#admin .aw-legend .rewards{background:#d7ad68}#admin .aw-legend .fees{background:#68a7d8}
#admin .aw-nav{grid-column:1/-1;display:flex;gap:7px;flex-wrap:wrap;padding:14px;background:#0b1625;border:1px solid #293c52;border-radius:16px;position:sticky;top:0;z-index:3}
#admin .aw-nav button{background:#182a40;color:#cbd7e5;border:1px solid #354a62;padding:9px 12px;border-radius:10px;font-size:13px}
#admin .aw-nav button.active{background:#d7ad68;color:#101722}
#admin .aw-panel{grid-column:1/-1;min-width:0}
#admin .aw-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
#admin .aw-kpi{padding:15px;border:1px solid #2a3d53;border-radius:13px;background:#0a1625}
#admin .aw-kpi small{color:#9aabc0}#admin .aw-kpi strong{display:block;font-size:23px;margin-top:5px}
#admin .aw-table{width:100%;border-collapse:collapse;font-size:13px}#admin .aw-table th,#admin .aw-table td{padding:10px;border-bottom:1px solid #293c52;text-align:left;vertical-align:top}
#admin .aw-tools{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#admin .aw-tools input,#admin .aw-tools select{max-width:320px}
#admin .aw-hidden{display:none!important}
@media(max-width:700px){#admin .aw-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#admin .aw-nav{position:static}}
`;
style.textContent += "\n#admin .aw-chart{background:#fff!important;border-color:#e1eae4!important}\n#admin .aw-chart svg text{fill:#718378!important}\n#admin .aw-chart svg line{stroke:#dfe9e3!important}\n#admin .aw-chart svg polyline:first-of-type{stroke:#16865a!important}\n#admin .aw-chart svg polyline:nth-of-type(2){stroke:#d88a42!important}\n#admin .aw-legend{color:#718378!important}\n#admin .aw-legend .rewards{background:#16865a!important}\n#admin .aw-legend .fees{background:#d88a42!important}\n#admin .aw-nav{background:#fff!important;border-color:#e1eae4!important;box-shadow:0 5px 18px rgba(31,68,47,.05)!important}\n#admin .aw-nav button{background:#f1f7f3!important;color:#476251!important;border-color:#e1eae4!important}\n#admin .aw-nav button.active{background:#18764f!important;color:#fff!important}\n#admin .aw-kpi{background:#f8fbf9!important;border-color:#e1eae4!important}\n#admin .aw-kpi small{color:#718378!important}\n#admin .aw-table th,#admin .aw-table td{border-color:#e6eee8!important;color:#40594b!important}\n#admin .aw-hidden{display:none!important}\n";
style.textContent += "\n#admin .aw-nav button.active{background:#365b7c!important;color:#fff!important}\n#admin .aw-nav button{background:#f2f5f7!important;color:#526476!important;border-color:#e2e8ed!important}\n#admin .aw-kpi{background:#fff!important;border-color:#e1e7ed!important}\n#admin .aw-kpi strong{color:#1f2d3a!important}\n#admin .aw-kpi small,#admin .aw-legend{color:#657485!important}\n#admin .aw-table th,#admin .aw-table td{color:#405365!important;border-color:#e8edf1!important}\n#admin .aw-chart svg polyline:first-of-type{stroke:#365b7c!important}\n#admin .aw-chart svg polyline:nth-of-type(2){stroke:#b98550!important}\n#admin .aw-legend .rewards{background:#365b7c!important}\n#admin .aw-legend .fees{background:#b98550!important}\n";document.head.appendChild(style);
function panel(id,title,body){const x=document.createElement("section");x.id=id;x.className="aw-panel aw-hidden";x.innerHTML="<h2>"+title+"</h2>"+body;return x;}
function mount(){
 const admin=$("#admin");if(!admin||$("#awNav"))return;
 const nav=document.createElement("nav");nav.id="awNav";nav.className="aw-nav";
 nav.innerHTML=["Overview","Task factory","Submission reviews","Members","Finance & rewards","Withdrawals","Reports","Settings","Post & Earn campaigns","Payout settings","Risk review","Advertiser enquiries","Publisher applications","Advertiser campaigns","Publisher network operations"].map((x,i)=>'<button data-aw="'+i+'" class="'+(i===0?"active":"")+'">'+x+'</button>').join("");
 admin.prepend(nav);
 const sections=[...admin.querySelectorAll(":scope > section")];
 sections.forEach((x,i)=>{x.dataset.awOriginal=String(i);x.classList.add("aw-hidden");});
 const overview=panel("awOverview","Operations overview",'<div id="awKpis" class="aw-kpis"></div><h3>Member engagement</h3><div id="awEngagementKpis" class="aw-kpis"><div class="aw-kpi"><small>Loading engagement…</small></div></div><div id="awEngagementLeaders"></div><div class="aw-tools"><button id="awRefresh">Refresh now</button><span id="awRefreshStatus" class="muted">Automatic updates every 30 seconds</span></div><p class="muted">Live totals from WORKHUB records. Rewards are paid only from reserved external business revenue.</p>');
 const members=panel("awMembers","Member directory",'<div class="aw-tools"><input id="awMemberSearch" placeholder="Search name, email or phone"><button id="awMemberGo">Search</button></div><div id="awMemberRows"></div>');
 const withdrawals=panel("awWithdrawals","Withdrawals",'<p class="muted">Read-only withdrawal activity.</p><div id="awPaymentRows"></div>');
 const reports=panel("awReports","Reports and financial summary",'<div id="awReportTotals" class="aw-kpis"></div><h3>Weekly performance</h3><div id="awReportChart" class="aw-chart"></div><div class="aw-tools"><button id="awDownloadReport">Download weekly report (CSV)</button></div><h3>Weekly activity · last 12 weeks</h3><div id="awDailyRows"></div>');
 const settings=panel("awSettings","Platform communications and support",'<div class="grid"><div><h3>Publish announcement</h3><form id="awAnnouncement"><label>Title</label><input name="title" required minlength="4"><label>Message</label><textarea name="body" required minlength="10"></textarea><label>Audience</label><select name="audience"><option value="all">All members</option><option value="members">Members</option><option value="admins">Admins only</option></select><button>Publish announcement</button><p id="awAnnouncementMsg" class="status"></p></form></div><div><h3>Support inbox</h3><div id="awTickets"></div></div></div><section style="padding:14px;border:1px solid #dce8df;border-radius:12px;margin:14px 0"><h3>Feedback &amp; support pulse</h3><p class="muted">Private aggregate trends from support tickets. This view does not display member identities or message contents.</p><div id="awFeedbackPulse" class="muted" role="status" aria-live="polite">Loading feedback summary…</div></section><h3>Platform health</h3><div id="awHealth" class="muted">Checking service…</div><h3>Audit trail</h3><div id="awAudit"></div>');
 const riskPanel=panel("awRiskReview","Trust & safety · manual risk review",'<p class="muted">Potential duplicate evidence is shown for human review only. Similar submissions may be legitimate. Nothing here automatically rejects work, suspends accounts or changes balances.</p><div id="awRiskCounts" class="aw-kpis"></div><div id="awRiskRows"><p class="muted">Loading review signals…</p></div>');
 const financeOps=panel("awFinanceOps","Payout settings",'<p class="muted">Configure provider payout conversion and revenue sharing. Changes are recorded in the audit trail.</p><section style="padding:12px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><h3>Live withdrawal readiness</h3><p id="awWithdrawalReadiness" class="muted" role="status" aria-live="polite">Checking required payout configuration…</p></section><section style="padding:12px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><h3>PalPluss collection readiness</h3><p class="muted">Read-only checks. This does not create a payment link, send an STK prompt or move money.</p><div class="aw-tools"><button id="awPalplussRefresh" type="button">Check PalPluss readiness</button><span id="awPalplussStatus" class="muted" role="status" aria-live="polite">Not checked yet.</span></div><div id="awPalplussDetails" class="muted">Run the check to validate the configured key mode, webhook setup and service-wallet balance.</div></section><form id="awThresholdForm"><h3>Minimum withdrawal balance</h3><label>Minimum approved earnings (KES)</label><input id="awThresholdValue" type="number" min="1" step="1" required><button>Save withdrawal threshold</button><p id="awThresholdMsg" class="status"></p></form><hr><form id="awSettlementForm"><h3>Record provider settlement</h3><label>Provider</label><input name="providerName" required><label>Settlement reference</label><input name="providerReference" required><label>Amount received</label><input name="cryptoAmount" type="number" min="0.00000001" step="any" required><label>Currency</label><input name="currency" value="USD" required><label>Receipt / evidence note</label><textarea name="evidenceNote" minlength="10" required></textarea><button>Record settlement</button><p id="awSettlementMsg" class="status"></p></form><h3>Provider revenue and available funds</h3><div id="awFinanceRows"></div><h3>Provider-confirmed member tasks</h3><p class="muted">Review provider-confirmed work. Rewards are calculated automatically from the saved KSh/USD rate and member share. Only verified available KES funds can be used.</p><div id="awProviderLeadRows"></div><h3>Daily check-in cash rewards</h3><p class="muted">Cash check-in rewards credited to member balances. Friday awards require all five weekday check-ins.</p><div id="awCheckinCashRewards">Loading reward ledger…</div><h3>WORKHUB Academy · cash rewards</h3><p class="muted">Set the reward per graduate and the maximum number of graduates. WORKHUB reserves the entire budget from verified business revenue before the final assessment can issue cash rewards.</p><div id="awAcademyRewards">Loading Academy reward settings…</div>');
 const advertisers=panel("awAdvertisers","Advertiser campaign enquiries",'<p class="muted">Review business campaign proposals. An enquiry is not an order or proof of funding. Agree scope and pricing, then verify collected campaign funds before creating any member work.</p><div class="aw-tools"><button id="awAdvertiserRefresh" type="button">Refresh enquiries</button><span id="awAdvertiserStatus" class="muted" role="status"></span></div><div id="awAdvertiserQueue"><p class="muted">Loading advertiser enquiries…</p></div>');
 const publishers=panel("awPublishers","Publisher applications",'<p class="muted">Review property ownership, traffic sources, audience geography, placement details, privacy practices and incentivized-traffic disclosures. Approval here does not authorize campaign traffic, tracking links or payouts.</p><div class="aw-tools"><button id="awPublisherRefresh" type="button">Refresh publisher applications</button><span id="awPublisherStatus" class="muted" role="status"></span></div><div id="awPublisherQueue">Loading publisher applications…</div><h3>Publisher workspace access</h3><p class="muted">Enable access only after the application is approved and at least one DNS-verified property has passed WORKHUB review. This does not approve campaigns or integrations.</p><div id="awPublisherAccessQueue">Loading access eligibility…</div><h3>Publisher integration requests</h3><p class="muted">Review technical requirements and eligible property details. Approval is a review decision only; it does not configure credentials or activate a provider connection.</p><div id="awPublisherIntegrationQueue">Loading integration requests…</div>');
 const advertiserCampaigns=panel("awAdvertiserCampaigns","Advertiser campaign management",'<p class="muted">Create campaign briefs only from approved advertiser requests with provider-confirmed funded invoices. Review approval does not launch traffic, reserve additional funds or authorize conversion payouts.</p><div class="aw-tools"><button id="awAdvertiserCampaignRefresh" type="button">Refresh advertiser campaigns</button><span id="awAdvertiserCampaignStatus" class="muted" role="status"></span></div><h3>Funded invoices ready for campaign setup</h3><div id="awAdvertiserCampaignSetup">Loading funded invoices…</div><h3>Campaign review queue</h3><div id="awAdvertiserCampaignQueue">Loading campaigns…</div>');
 const social=panel("awSocial","Post & Earn · campaign manager",'<p class="muted">Upload the actual photo or video members must post. Set the platform, suggested caption, hashtags, minimum views, fixed reward and participant limit. Publishing reserves the complete campaign reward budget from verified business funds. Members submit a public post URL and private screenshot. Approval is blocked until at least 24 hours have passed; recheck that the post is still public and aim to complete review within 24–48 hours.</p><form id="awSocialCreate"><label>Campaign title</label><input name="title" required minlength="4" maxlength="120"><label>Platform</label><select name="platform"><option>Instagram</option><option>TikTok</option><option>YouTube</option><option>LinkedIn</option><option>Facebook</option><option>X / Twitter</option><option>WhatsApp</option></select><label>Campaign photo or video (JPG, PNG, WEBP, MP4 or WEBM · max 50 MB)</label><input name="media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,.mov" required><label>Suggested caption</label><textarea name="caption" maxlength="1200" placeholder="Text members can copy into their post"></textarea><label>Hashtags</label><input name="hashtags" maxlength="600" placeholder="#WORKHUB #Campaign"><label>Minimum required views</label><input name="requiredViews" type="number" min="1" step="1" required><label>Reward per approved post (KES)</label><input name="rewardKes" type="number" min="1" step="1" required><label>Maximum participants</label><input name="capacity" type="number" min="1" step="1" required><label>Posting instructions and disclosure rules</label><textarea name="instructions" minlength="20" maxlength="5000" required></textarea><button>Create funded campaign draft</button><p id="awSocialCreateMsg" class="status"></p></form><h3>Campaigns</h3><div id="awSocialCampaigns"></div><h3>Submissions · 24–48 hour verification queue</h3><div id="awSocialQueue"></div>');
 admin.append(overview,members,withdrawals,reports,settings,social,financeOps,riskPanel,advertisers,publishers,advertiserCampaigns);const networkOps=panel("awNetworkOps","Publisher network operations",'<p class="muted">Manage publisher placements, campaign launch gates and performance reporting. Reservation evidence is a manual finance attestation, not an automated ledger reserve. Only record it after funds are independently ring-fenced.</p><div class="aw-tools"><button id="awNetworkRefresh" type="button">Refresh</button><span id="awNetworkStatus" class="muted"></span></div><h3>Publisher placement requests</h3><p class="muted">Review requests submitted by publishers. Approving a request does not create or activate a tracking placement; that remains a separate operational approval.</p><div class="aw-tools"><button id="awPlacementRequestRefresh" type="button">Refresh placement requests</button><span id="awPlacementRequestStatus" class="muted" role="status"></span></div><div id="awPlacementRequestRows">Loading publisher placement requests…</div><h3>Create publisher placement</h3><form id="awPlacementCreate"><label>Approved publisher</label><select name="publisherApplicationId" required></select><label>Approved campaign</label><select name="campaignId" required></select><label>Placement name</label><input name="placementName" minlength="3" maxlength="120" required><label>Landing URL (HTTPS)</label><input name="landingUrl" type="url" required><button>Create pending placement</button><p id="awPlacementCreateMsg" class="muted"></p></form><h3>Placements</h3><div id="awPlacementRows"></div><h3>Launch controls</h3><div id="awLaunchRows"></div><h3>Conversion validation queue</h3><div id="awConversionRows">Loading conversions…</div><h3>Campaign funding reconciliation</h3><p class="muted">Read-only audit of invoice-to-fund links, budget amounts and launch reservations. Shared WORKHUB business-fund totals are not treated as campaign-specific cash.</p><div class="aw-tools"><button id="awFinanceReconciliationRefresh" type="button">Refresh finance audit</button><span id="awFinanceReconciliationStatus" class="muted" role="status"></span></div><div id="awFinanceReconciliationRows">Loading finance reconciliation…</div><h3>Campaign ledger evidence</h3><p class="muted">Read-only journal headers, account definitions and line evidence. This view cannot post entries, reserve funds or issue payouts.</p><div class="aw-tools"><button id="awLedgerInspectorRefresh" type="button">Refresh ledger records</button><span id="awLedgerInspectorStatus" class="muted" role="status"></span></div><div id="awLedgerInspectorRows">Loading journal evidence…</div><h3>Publisher performance report</h3><div class="aw-tools"><label>From <input id="awNetworkFrom" type="date"></label><label>To <input id="awNetworkTo" type="date"></label><button id="awNetworkReport" type="button">Run report</button></div><div id="awNetworkReportRows">Choose dates and run the report.</div><h3>Incentivized member traffic permission review</h3><p class="muted">Only approve after independently checking the provider contract, policy or written approval. This permission is separate from campaign approval, funding, launch, conversion validation and any payout.</p><div class="aw-tools"><button id="awTrafficPermissionRefresh" type="button">Refresh traffic permissions</button><span id="awTrafficPermissionStatus" class="muted" role="status"></span></div><div id="awTrafficPermissionRows">Loading permission requests…</div>');admin.append(networkOps);
 const views=["awOverview",sections[2]?.id,sections[3]?.id,"awMembers",sections[1]?.id,"awWithdrawals","awReports","awSettings"];
 nav.querySelectorAll("button").forEach(b=>b.onclick=()=>activate(Number(b.dataset.aw),views,sections));
 $("#awSocialCreate").onsubmit=async e=>{e.preventDefault();const form=e.target,file=form.elements.media.files[0],msg=$("#awSocialCreateMsg");if(!file){msg.textContent="Choose the campaign photo or video first.";return;}const button=form.querySelector("button");button.disabled=true;button.textContent="Uploading campaign media…";try{const fd=new FormData();fd.append("media",file);const upload=await fetch("/api/admin/social-campaign-media",{method:"POST",headers:{Authorization:"Bearer "+token},body:fd});const ud=await upload.json().catch(()=>({}));if(!upload.ok)throw Error(ud.error||"Campaign media upload failed.");const f=Object.fromEntries(new FormData(form));delete f.media;f.mediaUploadId=ud.uploadId;for(const k of ["requiredViews","rewardKes","capacity"])f[k]=Number(f[k]);const d=await post("/api/admin/social-campaigns",f);msg.textContent=d.message;form.reset();loadSocial();}catch(err){msg.textContent=err.message;}finally{button.disabled=false;button.textContent="Create funded campaign draft";}};
 $("#awThresholdForm").onsubmit=async e=>{e.preventDefault();const raw=$("#awThresholdValue").value;try{const d=await put("/api/admin/finance/withdrawal-threshold",{minimumBalance:raw===""?null:Number(raw)});$("#awThresholdMsg").textContent=d.message;loadFinanceOps();}catch(err){$("#awThresholdMsg").textContent=err.message;}};
 $("#awSettlementForm").onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));f.cryptoAmount=Number(f.cryptoAmount);try{const d=await post("/api/admin/provider-settlements",f);$("#awSettlementMsg").textContent=d.message;e.target.reset();loadFinanceOps();}catch(err){$("#awSettlementMsg").textContent=err.message;}};

 $("#awRefresh").onclick=loadOverview;
  $("#awPalplussRefresh").onclick=loadPalplussReadiness;
 $("#awAdvertiserRefresh").onclick=loadAdvertiserRequests;
 $("#awPublisherRefresh").onclick=loadPublisherApplications;
 $("#awPlacementRequestRefresh").onclick=loadPublisherPlacementRequests;
 $("#awTrafficPermissionRefresh").onclick=loadTrafficPermissionQueue;
 $("#awAdvertiserCampaignRefresh").onclick=loadAdvertiserCampaigns;
  $("#awFinanceReconciliationRefresh").onclick=loadCampaignFinanceReconciliation;
  $("#awLedgerInspectorRefresh").onclick=loadCampaignFinanceLedgerInspector;
 $("#awMemberGo").onclick=loadMembers;
 $("#awMemberSearch").addEventListener("keydown",e=>{if(e.key==="Enter")loadMembers();});
 $("#awAnnouncement").onsubmit=async e=>{e.preventDefault();try{const d=await post("/api/admin/announcements",Object.fromEntries(new FormData(e.target)));$("#awAnnouncementMsg").textContent=d.message;e.target.reset();}catch(err){$("#awAnnouncementMsg").textContent=err.message;}};
 activate(0,views,sections);loadOverview();
}
function activate(n,views,sections){activeAwView=n;document.querySelectorAll("#awNav button").forEach(b=>b.classList.toggle("active",Number(b.dataset.aw)===n));sections.forEach((x,i)=>x.classList.toggle("aw-hidden",i!==n && !((n===1&&i===2)||(n===2&&i===3)||(n===4&&i===1))));const ids=["awOverview","awMembers","awWithdrawals","awReports","awSettings","awSocial","awFinanceOps","awRiskReview","awAdvertisers","awPublishers","awAdvertiserCampaigns","awNetworkOps"],map={0:0,3:1,5:2,6:3,7:4,8:5,9:6,10:7,11:8,12:9,13:10,14:11},chosen=map[n];ids.forEach((id,i)=>{const el=$("#"+id);if(el)el.classList.toggle("aw-hidden",chosen!==i);});if(n===0)loadOverview();if(n===3)loadMembers();if(n===5)loadPayments();if(n===6)loadReports();if(n===7){loadTickets();loadFeedbackSummary();loadAudit();loadHealth();}if(n===8)loadSocial();if(n===9)loadFinanceOps();if(n===10)loadRiskQueue();if(n===11)loadAdvertiserRequests();if(n===12)loadPublisherApplications();if(n===13)loadAdvertiserCampaigns();if(n===14)loadNetworkOps();}

async function loadPublisherPlacementRequests(){
 const host=$("#awPlacementRequestRows"),status=$("#awPlacementRequestStatus");
 if(!host)return;
 host.textContent="Loading publisher placement requests…";
 try{
  const d=await get("/api/admin/publisher/placement-requests"),items=d.requests||[];
  if(status)status.textContent=items.length+" requests · refreshed "+new Date().toLocaleTimeString("en-KE");
  host.innerHTML=items.length?items.map(x=>{
   const id=esc(x.id),choices=["reviewing","approved","rejected","suspended"];
   return '<article style="padding:14px;border:1px solid #e1e7ed;border-radius:13px;margin:10px 0;background:#fff"><b>'+esc(x.placement_name)+' · '+esc(x.campaign_name||x.campaign_reference)+'</b><p>Publisher: '+esc(x.publisher_name)+' · '+esc(x.application_reference)+' · '+esc(x.contact_email)+'</p><p>Property: '+esc(x.property_name)+' · '+esc(x.property_url)+'</p><p>Proposed destination: <a href="'+esc(x.proposed_landing_url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.proposed_landing_url)+'</a></p><p>'+esc(x.placement_description)+'</p><p>Current status: <strong>'+esc(x.status)+'</strong> · Submitted: '+esc(x.created_at)+'</p><label for="awPlacementRequestState-'+id+'">Review decision</label><select id="awPlacementRequestState-'+id+'">'+choices.map(v=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+v+'</option>').join("")+'</select><label for="awPlacementRequestNotes-'+id+'">Internal review notes</label><textarea id="awPlacementRequestNotes-'+id+'" maxlength="3000">'+esc(x.admin_notes||"")+'</textarea><button type="button" data-review-publisher-placement="'+id+'">Save review decision</button></article>';
  }).join(""):'<p class="muted">No publisher placement requests are waiting for review.</p>';
  host.querySelectorAll("[data-review-publisher-placement]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.reviewPublisherPlacement,card=button.closest("article"),decision=card.querySelector("select").value,adminNotes=card.querySelector("textarea").value;
   if(!confirm("Save "+decision+" for this publisher placement request? This will not create a tracking link or start traffic."))return;
   button.disabled=true;
   try{const result=await patch("/api/admin/publisher/placement-requests/"+encodeURIComponent(id),{status:decision,adminNotes});alert(result.message||"Review saved.");await loadPublisherPlacementRequests();}
   catch(e){alert(e.message);}finally{button.disabled=false;}
  });
 }catch(e){host.textContent=e.message;if(status)status.textContent="Queue unavailable";}
}

async function loadTrafficPermissionQueue(){
 const host=$("#awTrafficPermissionRows"),status=$("#awTrafficPermissionStatus");
 if(!host)return;
 host.textContent="Loading incentivized traffic permission requests…";
 try{
  const d=await get("/api/admin/advertiser/traffic-permissions"),items=d.permissions||[];
  if(status)status.textContent=items.length+" campaigns · refreshed "+new Date().toLocaleTimeString("en-KE");
  host.innerHTML=items.length?items.map(x=>{
   const id=esc(x.campaign_id),state=x.status||"not reviewed";
   return '<article style="padding:14px;border:1px solid #e1e7ed;border-radius:13px;margin:10px 0;background:#fff"><b>'+esc(x.campaign_name||x.campaign_reference||x.campaign_id)+'</b><p>Campaign: '+esc(x.campaign_reference||x.campaign_id)+' · Traffic request: '+esc(x.traffic_policy)+'</p><p>Advertiser-supplied claim (not proof): '+esc(x.advertiser_claim||"None supplied")+'</p><p>Permission status: <strong>'+esc(state)+'</strong></p><p>Recorded evidence: '+esc(x.evidence_type||"—")+' · '+esc(x.evidence_reference||"—")+'</p><p>Last reviewer: '+esc(x.reviewed_by||"—")+' · '+esc(x.reviewed_at||"—")+'</p><label>Decision <select data-traffic-state="'+id+'"><option value="approved">Approve</option><option value="rejected">Reject</option><option value="revoked">Revoke</option></select></label><label>Provider name <input data-traffic-provider="'+id+'" maxlength="160" placeholder="Provider granting permission"></label><label>Evidence type <select data-traffic-evidence-type="'+id+'"><option value="provider_contract">Provider contract</option><option value="provider_policy">Provider policy</option><option value="written_approval">Written provider approval</option><option value="other">Other verifiable evidence</option></select></label><label>Evidence reference (required for approval) <input data-traffic-evidence-ref="'+id+'" maxlength="500" placeholder="Document reference or evidence URL"></label><label>Internal review note <textarea data-traffic-note="'+id+'" maxlength="2000" placeholder="Record what was checked and any limitations"></textarea></label><button type="button" data-review-traffic-permission="'+id+'">Save permission decision</button></article>';
  }).join(""):'<p class="muted">No campaigns currently request incentivized member traffic.</p>';
  host.querySelectorAll("[data-review-traffic-permission]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.reviewTrafficPermission,card=button.closest("article");
   const decision=card.querySelector("[data-traffic-state]").value;
   const providerName=card.querySelector("[data-traffic-provider]").value.trim();
   const evidenceType=card.querySelector("[data-traffic-evidence-type]").value;
   const evidenceReference=card.querySelector("[data-traffic-evidence-ref]").value.trim();
   const reviewNote=card.querySelector("[data-traffic-note]").value.trim();
   if(decision==="approved"&&(providerName.length<2||evidenceReference.length<6||reviewNote.length<10)){alert("Enter the provider name, evidence reference and a meaningful review note before approval.");return;}
   if(!confirm("Save "+decision+" for this campaign? Approval requires independently checked evidence and does not launch the campaign or enable payouts."))return;
   button.disabled=true;
   try{const result=await patch("/api/admin/advertiser/traffic-permissions/"+encodeURIComponent(id),{status:decision,providerName,evidenceType,evidenceReference,reviewNote});alert(result.message||"Traffic permission decision saved.");await loadTrafficPermissionQueue();}
   catch(e){alert(e.message);}finally{button.disabled=false;}
  });
 }catch(e){host.textContent=e.message;if(status)status.textContent="Permission queue unavailable";}
}
async function loadNetworkOps(){
 const status=$("#awNetworkStatus");
 loadPublisherPlacementRequests();
 loadTrafficPermissionQueue();
 try{
  const [pd,cd,pld,ld,vd]=await Promise.all([get("/api/admin/publisher/applications"),get("/api/admin/advertiser/campaigns"),get("/api/admin/advertiser/placements"),get("/api/admin/advertiser/launch-controls"),get("/api/admin/advertiser/conversions")]);
  const publishers=(pd.applications||[]).filter(x=>x.status==="approved"),campaigns=(cd.campaigns||[]).filter(x=>x.status==="approved"&&x.payment_status==="funded"&&["publishers","both"].includes(x.placement_scope));
  $("#awPlacementCreate [name=publisherApplicationId]").innerHTML=publishers.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.publisher_name)+' · '+esc(x.application_reference)+'</option>').join("")||'<option value="">No approved publishers</option>';
  $("#awPlacementCreate [name=campaignId]").innerHTML=campaigns.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.campaign_name)+' · '+esc(x.campaign_reference)+'</option>').join("")||'<option value="">No eligible campaigns</option>';
  const placements=pld.placements||[];
  $("#awPlacementRows").innerHTML=placements.map(x=>'<article style="padding:12px;border:1px solid #e1e7ed;border-radius:12px;margin:8px 0"><b>'+esc(x.placement_name)+' · '+esc(x.placement_reference)+'</b><p>'+esc(x.publisher_name)+' → '+esc(x.campaign_name)+' · '+esc(x.status)+'</p>'+(x.status==="pending"?'<button data-approve-placement="'+esc(x.id)+'" type="button">Approve placement</button>':"")+'</article>').join("")||'<p class="muted">No placements yet.</p>';
  $("#awPlacementRows").querySelectorAll("[data-approve-placement]").forEach(b=>b.onclick=async()=>{if(!confirm("Approve this placement? Traffic still requires the campaign live gate."))return;try{await patch("/api/admin/advertiser/placements/"+b.dataset.approvePlacement,{status:"approved"});loadNetworkOps();}catch(e){alert(e.message);}});
  const conversions=vd.conversions||[];
  $("#awConversionRows").innerHTML=conversions.map(v=>{
   const choices=v.status==="pending"?["confirmed","rejected"]:v.status==="confirmed"?["reversed"]:[];
   return '<article style="padding:12px;border:1px solid #e1e7ed;border-radius:12px;margin:8px 0"><b>'+esc(v.campaign_name)+' · '+esc(v.campaign_reference)+'</b><p>'+esc(v.publisher_name)+' · '+esc(v.placement_reference)+' · '+esc(v.conversion_event)+'</p><p>Event: '+esc(v.advertiser_event_id)+' · '+kes(v.reward_amount_kes)+' · <b>'+esc(v.status)+'</b></p>'+(choices.length?'<label>Validation result</label><select data-conversion-status="'+esc(v.id)+'">'+choices.map(x=>'<option value="'+x+'">'+x+'</option>').join("")+'</select><label>Validation note</label><textarea data-conversion-note="'+esc(v.id)+'" maxlength="2000" placeholder="Explain the verification result"></textarea><button type="button" data-review-conversion="'+esc(v.id)+'">Save validation</button>': '<p class="muted">No further status transition is available.</p>')+'</article>';
  }).join("")||'<p class="muted">No conversion events have been received.</p>';
  $("#awConversionRows").querySelectorAll("[data-review-conversion]").forEach(b=>b.onclick=async()=>{const id=b.dataset.reviewConversion,card=b.closest("article"),status=card.querySelector("[data-conversion-status]").value,note=card.querySelector("[data-conversion-note]").value;if(!note.trim()){alert("Enter a validation note for the audit trail.");return;}if(!confirm("Save conversion status "+status+"? This does not create a payout or wallet credit."))return;try{await patch("/api/admin/advertiser/conversions/"+encodeURIComponent(id),{status,validationNote:note});loadNetworkOps();}catch(e){alert(e.message);}});
  const controls=ld.launchControls||[];
  const newControls=campaigns.filter(c=>!controls.some(l=>l.campaign_id===c.id)).map(c=>'<article><b>'+esc(c.campaign_name)+'</b> · '+kes(c.budget_kes)+' <button type="button" data-create-launch="'+esc(c.id)+'">Create launch control</button></article>').join("");
  const existing=controls.map(l=>{let buttons="";if(l.status==="awaiting_reservation")buttons='<button type="button" data-confirm-res="'+esc(l.id)+'">Record reservation evidence</button>';if(l.status==="reserved")buttons='<button type="button" data-launch="'+esc(l.id)+'">Approve launch (second admin)</button> <button type="button" data-close="'+esc(l.id)+'">Close</button>';if(l.status==="live")buttons='<button type="button" data-pause="'+esc(l.id)+'">Pause</button>';if(l.status==="paused")buttons='<button type="button" data-close="'+esc(l.id)+'">Close</button>';return '<article style="padding:12px;border:1px solid #e1e7ed;border-radius:12px;margin:8px 0"><b>'+esc(l.campaign_name)+'</b> · '+esc(l.status)+' · '+kes(l.campaign_budget_kes)+'<p class="muted">Reservation reference: '+esc(l.reservation_reference||"Not recorded")+'. This is not independent bank verification. Traffic remains disabled until posted campaign-ledger reserve journals cover the full budget; this evidence alone cannot launch the campaign.</p>'+buttons+'</article>';}).join("");
  $("#awLaunchRows").innerHTML=newControls+existing||'<p class="muted">No launch controls.</p>';
  $("#awLaunchRows").querySelectorAll("[data-create-launch]").forEach(b=>b.onclick=async()=>{try{await post("/api/admin/advertiser/campaigns/"+b.dataset.createLaunch+"/launch-control",{});loadNetworkOps();}catch(e){alert(e.message);}});
  $("#awLaunchRows").querySelectorAll("[data-confirm-res]").forEach(b=>b.onclick=async()=>{const reservationReference=prompt("Actual finance ring-fencing reference (do not invent):");if(reservationReference===null)return;const reservationEvidence=prompt("Evidence description (minimum 20 characters):");if(reservationEvidence===null||reservationEvidence.trim().length<20)return alert("Evidence is required.");if(!confirm("Confirm funds have been independently ring-fenced? This only records your attestation and does not move money."))return;try{await patch("/api/admin/advertiser/launch-controls/"+b.dataset.confirmRes,{action:"confirm_reservation",reservationReference,reservationEvidence});loadNetworkOps();}catch(e){alert(e.message);}});
  $("#awLaunchRows").querySelectorAll("[data-launch]").forEach(b=>b.onclick=async()=>{if(!confirm("Launch tracking? A different administrator must have confirmed reservation evidence."))return;try{await patch("/api/admin/advertiser/launch-controls/"+b.dataset.launch,{action:"launch"});loadNetworkOps();}catch(e){alert(e.message);}});
  $("#awLaunchRows").querySelectorAll("[data-pause],[data-close]").forEach(b=>b.onclick=async()=>{const action=b.dataset.pause?"pause":"close";if(!confirm(action==="pause"?"Pause tracking?":"Close launch control permanently?"))return;try{await patch("/api/admin/advertiser/launch-controls/"+(b.dataset.pause||b.dataset.close),{action});loadNetworkOps();}catch(e){alert(e.message);}});
  if(status)status.textContent=placements.length+" placements · "+controls.length+" launch controls";
   loadCampaignFinanceReconciliation();
   loadCampaignFinanceLedgerInspector();
 }catch(e){if(status)status.textContent=e.message;}
}
async function createPublisherPlacement(e){e.preventDefault();const f=e.target,m=$("#awPlacementCreateMsg");if(!f.elements.publisherApplicationId.value||!f.elements.campaignId.value){m.textContent="Approved publisher and eligible campaign are required.";return;}try{const d=await post("/api/admin/advertiser/placements",Object.fromEntries(new FormData(f)));m.textContent="Created. Save this one-time embed code (it works after placement approval): "+(d.embedCode||"Embed code unavailable.");f.reset();loadNetworkOps();}catch(err){m.textContent=err.message;}}
function renderCampaignFinanceReconciliation(d){
 const host=$("#awFinanceReconciliationRows"),status=$("#awFinanceReconciliationStatus");
 if(!host)return;
 const issues=d.issues||[],invoices=d.fundedInvoicesAwaitingCampaign||[],controls=d.manualLaunchControls||[];
 const severity=x=>x==="critical"?"Critical":x==="high"?"High":"Review";
 const issueRows=issues.map(x=>'<tr><td>'+esc(severity(x.severity))+'</td><td>'+esc(x.campaignReference||x.campaignId)+'</td><td>'+esc(x.code)+'</td><td>'+esc(x.message)+'</td></tr>').join("");
 const invoiceRows=invoices.map(x=>'<tr><td>'+esc(x.external_reference)+'</td><td>'+kes(x.reward_budget_kes)+'</td><td>'+esc(x.paid_at||"—")+'</td></tr>').join("");
 const controlRows=controls.map(x=>'<tr><td>'+esc(x.campaignReference||x.campaignId)+'</td><td>'+esc(x.status)+'</td><td>'+kes(x.manuallyAttestedBudgetKes)+'</td><td>'+kes(x.postedNetReserveKes)+'</td></tr>').join("");
 host.innerHTML='<div class="aw-kpis"><div class="aw-kpi"><small>Campaigns audited</small><b>'+esc(d.campaignsAudited||0)+'</b></div><div class="aw-kpi"><small>Funding links verified</small><b>'+esc(d.verifiedFundingLinks||0)+'</b></div><div class="aw-kpi"><small>Issues found</small><b>'+esc(issues.length)+'</b></div><div class="aw-kpi"><small>Funded invoices awaiting campaign</small><b>'+esc(invoices.length)+'</b></div></div><h4>Reconciliation issues</h4>'+(issues.length?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Severity</th><th>Campaign</th><th>Check</th><th>Finding</th></tr></thead><tbody>'+issueRows+'</tbody></table></div>':'<p class="muted">No campaign-to-funding link or budget mismatch was detected in the audited records.</p>')+'<h4>Manual launch attestations</h4>'+(controls.length?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Campaign</th><th>Status</th><th>Attested KES</th><th>Posted net reserve KES</th></tr></thead><tbody>'+controlRows+'</tbody></table></div>':'<p class="muted">No reserved, live or paused launch controls.</p>')+'<h4>Funded invoices without campaign drafts</h4>'+(invoices.length?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Invoice</th><th>Reward budget</th><th>Paid at</th></tr></thead><tbody>'+invoiceRows+'</tbody></table></div>':'<p class="muted">No funded invoices are waiting for campaign setup.</p>')+'<p class="muted">'+esc(d.note||"Read-only report. No balances or wallets were changed.")+'</p>';
 if(status)status.textContent="Read-only audit complete · "+issues.length+" issue(s)";
}
async function loadCampaignFinanceReconciliation(){
 const host=$("#awFinanceReconciliationRows"),status=$("#awFinanceReconciliationStatus");
 if(host)host.textContent="Loading read-only finance audit…";
 if(status)status.textContent="";
 try{const d=await get("/api/admin/advertiser/finance-reconciliation");renderCampaignFinanceReconciliation(d);}
 catch(e){if(host)host.textContent=e.message;if(status)status.textContent="Audit unavailable";}
}
function renderCampaignFinanceLedgerInspector(d){
 const host=$("#awLedgerInspectorRows"),status=$("#awLedgerInspectorStatus");
 if(!host)return;
 const journals=d.journals||[],accounts=d.accounts||[];
 const journalRows=journals.map(j=>{
  const lines=(j.lines||[]).map(l=>'<tr><td>'+esc(l.lineNumber)+'</td><td>'+esc(l.accountCode)+' · '+esc(l.accountName)+'</td><td>'+esc(l.accountType)+'</td><td>'+kes(l.debitKes)+'</td><td>'+kes(l.creditKes)+'</td><td>'+esc(l.memo||"—")+'</td></tr>').join("");
  return '<article style="padding:12px;border:1px solid #e1e7ed;border-radius:12px;margin:8px 0"><b>'+esc(j.journal_reference)+'</b> · '+esc(j.status)+' · '+kes(j.amount_kes)+'<p class="muted">'+esc(j.journal_type)+' · '+esc(j.campaign_reference||j.campaign_id||"No campaign")+' · '+esc(j.created_at||"")+'</p><p>'+esc(j.memo||"")+'</p>'+(lines?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Line</th><th>Account</th><th>Type</th><th>Debit KES</th><th>Credit KES</th><th>Memo</th></tr></thead><tbody>'+lines+'</tbody></table></div>':'<p class="muted">No journal lines recorded.</p>')+'</article>';
 }).join("");
 const accountRows=accounts.map(a=>'<tr><td>'+esc(a.account_code)+'</td><td>'+esc(a.account_name)+'</td><td>'+esc(a.account_type)+'</td><td>'+esc(a.currency)+'</td><td>'+esc(a.is_control_account?"Control":"Campaign")+'</td></tr>').join("");
 host.innerHTML='<div class="aw-kpis"><div class="aw-kpi"><small>Journal records</small><b>'+esc(d.journalCount||0)+'</b></div><div class="aw-kpi"><small>Account definitions</small><b>'+esc(d.accountCount||0)+'</b></div><div class="aw-kpi"><small>Posting API</small><b>Disabled</b></div></div><h4>Journal evidence</h4>'+(journalRows||'<p class="muted">No campaign-finance journal records yet.</p>')+'<h4>Chart of accounts</h4>'+(accountRows?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Code</th><th>Account</th><th>Type</th><th>Currency</th><th>Scope</th></tr></thead><tbody>'+accountRows+'</tbody></table></div>':'<p class="muted">No campaign-finance accounts have been configured.</p>')+'<p class="muted">'+esc(d.note||"Read-only ledger inspector.")+'</p>';
 if(status)status.textContent="Read-only ledger loaded.";
}
async function loadCampaignFinanceLedgerInspector(){
 const host=$("#awLedgerInspectorRows"),status=$("#awLedgerInspectorStatus");
 if(host)host.textContent="Loading read-only journal evidence…";
 try{const d=await get("/api/admin/advertiser/finance-ledger");renderCampaignFinanceLedgerInspector(d);}
 catch(e){if(host)host.textContent=e.message;if(status)status.textContent="Ledger unavailable";}
}
async function loadPublisherPerformance(){const host=$("#awNetworkReportRows");host.textContent="Loading…";try{const q=new URLSearchParams(),from=$("#awNetworkFrom").value,to=$("#awNetworkTo").value;if(from)q.set("from",from);if(to)q.set("to",to);const d=await get("/api/admin/advertiser/publisher-performance"+(q.size?"?"+q.toString():""));const rows=d.rows||[];host.innerHTML=rows.length?'<div style="overflow-x:auto"><table class="aw-table"><thead><tr><th>Publisher</th><th>Campaign / placement</th><th>Clicks</th><th>Pending</th><th>Confirmed</th><th>Rejected</th><th>Reversed</th><th>Pending KES</th><th>Confirmed KES</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.publisher_name)+'</td><td>'+esc(x.campaign_name)+'<br>'+esc(x.placement_name)+'</td><td>'+esc(x.clicks)+'</td><td>'+esc(x.conversions_pending)+'</td><td>'+esc(x.conversions_confirmed)+'</td><td>'+esc(x.conversions_rejected)+'</td><td>'+esc(x.conversions_reversed)+'</td><td>'+kes(x.pending_conversion_value_kes)+'</td><td>'+kes(x.confirmed_conversion_value_kes)+'</td></tr>').join("")+'</tbody></table></div><p class="muted">Reporting only; confirmed conversion value is not a payable or wallet credit.</p>':'<p class="muted">No performance records found.</p>';}catch(e){host.textContent=e.message;}}
async function patch(path,body){const r=await fetch(path,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});const d=await r.json().catch(()=>({error:"Unexpected response"}));if(!r.ok)throw Error(d.error||"Request failed");return d;}
async function loadFinanceOps(){
  loadPalplussReadiness();
 try{
  const d=await get("/api/admin/finance");
  const withdrawalStatus=$("#awWithdrawalReadiness");
  if(withdrawalStatus)withdrawalStatus.textContent=d.withdrawalsEnabled===true?"ENABLED — WORKHUB can submit member M-Pesa payouts to PalPluss. Final completion is confirmed by the provider.":"DISABLED — member payouts remain blocked until the WORKHUB enable switch, B2C fee confirmation, PalPluss payout authorisation, API credentials, webhook secret and HTTPS callback configuration all pass validation.";
  $("#awThresholdValue").value=d.minimumWithdrawalBalance??800;
  const settlements=d.providerSettlements||[];
  const funds=d.ownerPayoutFunds||[];
  const pending=settlements.filter(x=>x.status==="received");
  const converted=settlements.filter(x=>x.status==="converted");
  const settlementCards=settlements.map(x=>{
   const id=esc(x.id);
   const details=x.status==="converted"
    ?'<p><b>Converted:</b> '+kes(x.kes_amount)+' · Actual rate: '+Number(x.kes_per_crypto_unit||0).toFixed(4)+' KSh per '+esc(x.currency)+'</p><p>Conversion reference: '+esc(x.conversion_reference||"—")+'</p><p class="muted">Converted '+esc(x.converted_at||"")+'</p>'
    :'<form class="awConvertSettlement" data-settlement-id="'+id+'" style="margin-top:12px;padding:12px;border:1px solid #dce8df;border-radius:10px"><h4>Enter actual conversion received</h4><label>Actual KSh received</label><input name="kesAmount" type="number" min="1" step="1" required><label>Actual KSh per '+esc(x.currency)+'</label><input name="kesPerCryptoUnit" type="number" min="0.00000001" step="any" required><label>Exchange / conversion reference</label><input name="conversionReference" minlength="4" required><label>Receipt evidence note</label><textarea name="evidenceNote" minlength="10" required></textarea><button type="submit">Confirm conversion and add KSh funds</button><p class="muted">Only enter the amount actually received in WORKHUB\'s bank or payment account.</p></form>';
   return '<article style="padding:13px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><b>'+esc(x.provider_name)+' · '+esc(x.provider_reference)+'</b><p>'+Number(x.crypto_amount)+' '+esc(x.currency)+' · <b>'+esc(x.status)+'</b></p><p class="muted">Recorded '+esc(x.received_at||"")+' · '+esc(x.evidence_note)+'</p>'+details+'</article>';
  }).join("");
  const fundsHtml=funds.map(f=>'<article style="padding:10px;border-bottom:1px solid #e5e7eb"><b>'+esc(f.source_name)+'</b><p>'+kes(f.available_amount)+' available · '+kes(f.reserved_amount)+' reserved</p><p class="muted">Reference: '+esc(f.external_reference||"—")+'</p></article>').join("");

  $("#awFinanceRows").innerHTML='<form id="awProviderRewardSettings" style="padding:14px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><h3>Provider reward split</h3><label>KSh per USD</label><input id="awProviderKesRate" type="number" min="1" max="10000" step="0.01" value="'+Number(d.providerKesPerUsd??130)+'" required><label>Member share (%)</label><input id="awProviderMemberShare" type="number" min="0" max="100" step="0.01" value="'+Number(d.providerMemberSharePercent??43)+'" required><label>Owner share (%)</label><input id="awProviderOwnerShare" type="number" min="0" max="100" step="0.01" value="'+Number(d.providerOwnerSharePercent??57)+'" required><button type="submit">Save provider reward settings</button><p id="awProviderRewardMsg" class="muted">The two shares must total 100%.</p></form><h3>Settlement overview</h3><p>Pending conversion: <b>'+pending.length+'</b> · Converted: <b>'+converted.length+'</b></p><p>Owner payout funds: <b>'+kes(d.totals?.availableKes)+'</b> available · '+kes(d.totals?.reservedKes)+' reserved</p><h3>Provider settlement history</h3>'+(settlementCards||'<p>No provider settlements recorded yet.</p>')+'<h3>Verified business funding</h3>'+(fundsHtml||'<p>No verified KSh funds recorded yet.</p>')+'<form id="awDirectBusinessFund" style="padding:14px;border:1px solid #dce8df;border-radius:12px;margin:12px 0"><h3>Record new business funding</h3><p class="muted">Use this after the money has actually arrived in WORKHUB\'s business account. Enter the M-Pesa receipt, bank reference or other unique proof.</p><label>Funding source</label><input name="sourceName" value="Owner direct funding" minlength="3" maxlength="100" required><label>Payment / transfer reference</label><input name="externalReference" minlength="4" maxlength="180" required><label>Actual amount received (KES)</label><input name="amountKes" type="number" min="1" step="1" required><label>Evidence note</label><textarea name="evidenceNote" minlength="10" required></textarea><label style="display:flex;gap:8px;align-items:center"><input name="confirmedReceived" type="checkbox" required> I confirm this money has already been received.</label><button type="submit">Record verified business funding</button><p id="awDirectBusinessFundMsg" class="muted" role="status"></p></form>';
  const directFundForm=$("#awDirectBusinessFund");
  if(directFundForm)directFundForm.onsubmit=async e=>{
   e.preventDefault();
   const raw=Object.fromEntries(new FormData(directFundForm));
   const payload={sourceName:String(raw.sourceName||"").trim(),externalReference:String(raw.externalReference||"").trim(),amountKes:Number(raw.amountKes),evidenceNote:String(raw.evidenceNote||"").trim(),confirmedReceived:!!raw.confirmedReceived};
   if(!Number.isSafeInteger(payload.amountKes)||payload.amountKes<1||payload.externalReference.length<4||payload.evidenceNote.length<10||!payload.confirmedReceived){$("#awDirectBusinessFundMsg").textContent="Enter the received amount, unique reference and evidence, then confirm receipt.";return;}
   if(!confirm("Record KSh "+payload.amountKes.toLocaleString("en-KE")+" as received business funding? This will make it available for task and Academy reward reserves."))return;
   const button=directFundForm.querySelector("button[type=submit]");button.disabled=true;
   try{const x=await post("/api/admin/business-funds",payload);$("#awDirectBusinessFundMsg").textContent=x.message;loadFinanceOps();loadAcademyRewards();}
   catch(error){$("#awDirectBusinessFundMsg").textContent=error.message;button.disabled=false;}
  };
  $("#awFinanceRows").querySelectorAll(".awConvertSettlement").forEach(form=>form.onsubmit=async e=>{
   e.preventDefault();
   const raw=Object.fromEntries(new FormData(form));
   const payload={kesAmount:Number(raw.kesAmount),kesPerCryptoUnit:Number(raw.kesPerCryptoUnit),conversionReference:String(raw.conversionReference||"").trim(),evidenceNote:String(raw.evidenceNote||"").trim()};
   if(!Number.isSafeInteger(payload.kesAmount)||payload.kesAmount<1||!Number.isFinite(payload.kesPerCryptoUnit)||payload.kesPerCryptoUnit<=0||payload.conversionReference.length<4||payload.evidenceNote.length<10){alert("Enter valid actual conversion details and evidence.");return;}
   if(!confirm("Confirm that this KSh amount was actually received and add it to WORKHUB's verified owner payout funds?"))return;
   const button=form.querySelector("button[type=submit]");button.disabled=true;
   try{const x=await post("/api/admin/provider-settlements/"+form.dataset.settlementId+"/convert",payload);alert(x.message);loadFinanceOps();}
   catch(error){alert(error.message);button.disabled=false;}
  });
  $("#awProviderRewardSettings").onsubmit=async e=>{
   e.preventDefault();
   const payload={kesPerUsd:Number($("#awProviderKesRate").value),memberSharePercent:Number($("#awProviderMemberShare").value),ownerSharePercent:Number($("#awProviderOwnerShare").value)};
   try{const x=await put("/api/admin/finance/provider-reward-settings",payload);$("#awProviderRewardMsg").textContent=x.message;loadProviderLeads();}
   catch(error){$("#awProviderRewardMsg").textContent=error.message;}
  };
  loadProviderLeads();
  loadCashRewards();
  loadAcademyRewards();
 }catch(error){$("#awFinanceRows").textContent=error.message;}
}

async function loadPalplussReadiness(){
  const status=$("#awPalplussStatus"),details=$("#awPalplussDetails"),button=$("#awPalplussRefresh");
  if(!status||!details)return;
  if(button)button.disabled=true;
  status.textContent="Checking PalPluss…";
  details.textContent="Contacting PalPluss using a read-only account check.";
  try{
   const d=await get("/api/admin/finance/palpluss-readiness");
   const rows=[
    ["API key configured",d.configured===true?"Yes":"No"],
    ["Key mode",String(d.keyMode||"unknown")],
    ["Live mode verified",d.liveMode===true?"Yes":"No"],
    ["Signed webhook setup",d.webhookConfigured===true?"Configured":"Missing or invalid"],
    ["PalPluss business KYC approval flag",d.businessKycApproved===true?"Confirmed in WORKHUB configuration":"Not confirmed"],
    ["Existing collection-channel approval flag",d.collectionChannelApproved===true?"Confirmed in WORKHUB configuration":"Not confirmed"],
    ["PalPluss webhook signing-domain confirmation",d.signingDomainConfirmed===true?"Confirmed in WORKHUB configuration":"Not confirmed"],
    ["Written advertiser-collection approval flag",d.advertiserCollectionsApproved===true?"Confirmed in WORKHUB configuration":"Not confirmed"],
    ["Advertiser collection production switch",d.advertiserCollectionsEnabled===true?"Enabled":"Locked"],
    ["Service-wallet check",d.serviceWalletChecked===true?"Verified":"Not verified"],
    ["Available service-wallet balance",d.serviceWalletBalanceKes===null||d.serviceWalletBalanceKes===undefined?"Not available":kes(d.serviceWalletBalanceKes)]
   ];
   details.innerHTML="<ul>"+rows.map(x=>"<li><b>"+esc(x[0])+":</b> "+esc(x[1])+"</li>").join("")+"</ul><p>"+esc(d.message||"")+"</p><p class='muted'>Approval flags are manual configuration confirmations, not independent PalPluss verification. Keep collections locked until PalPluss confirms KYC, the existing collection channel, webhook signing domain and written permission for advertiser collections.</p>";
   status.textContent="Result: "+String(d.collectionReadiness||"unknown").replace(/_/g," ");
  }catch(error){
   status.textContent="Check failed";
   details.textContent=error.message+" No payment was initiated.";
  }finally{if(button)button.disabled=false;}
}
async function loadAcademyRewards(){
 const courses=[
  {key:"digital-skills",title:"Digital Skills & Online Work"},
  {key:"data-entry",title:"Data Entry & Spreadsheet Skills"},
  {key:"online-research",title:"Online Research & Verification"}
 ];
 try{
  const d=await get("/api/admin/academy/rewards"),pools=d.pools||[],funds=d.funds||[],host=$("#awAcademyRewards");
  const cards=courses.map(course=>{
   const p=pools.find(x=>x.courseKey===course.key);
   return '<article style="padding:12px;border:1px solid #dce8df;border-radius:10px;margin:10px 0"><b>'+esc(course.title)+'</b><p>'+(p?kes(p.rewardAmount)+' per graduate · '+Number(p.awardedCount)+' awarded · '+Number(p.remainingAwards)+' funded rewards remaining':'No cash reward pool funded')+'</p>'+(p?'<p>Reserved: '+kes(p.reservedRemaining)+' · Fund: '+esc(p.fundName)+' · '+esc(p.fundReference)+' · '+(p.active?'Active':'Inactive / fully allocated')+'</p>':'<p class="muted">Configured target: KSh 50 per successful graduate. Every eligible member can earn once per course; rewards remain available while the allocated business-fund reserve lasts.</p>')+'</article>';
  }).join("");
  host.innerHTML=cards+courses.map(course=>'<form class="awAcademyRewardForm" data-course="'+course.key+'" style="padding:13px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><h4>Fund '+esc(course.title)+'</h4><label>Cash reward per successful graduate (KES)</label><input name="rewardAmount" type="number" min="1" step="1" value="50" required><label>Business-fund budget to allocate (KES)</label><input name="budgetAmount" type="number" min="50" step="1" value="5000" required><label>Verified business-revenue fund</label><select name="fundingId" required><option value="">Select available fund</option>'+funds.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.source_name)+' · '+kes(f.available_amount)+' available · '+esc(f.external_reference)+'</option>').join("")+'</select><p class="muted">WORKHUB calculates how many KSh 50 rewards this budget can fund. There is no fixed member limit; the available reserve controls how many rewards can be paid. Replacing a pool releases its unused reserve to its original fund.</p><button type="submit" '+(funds.length?'':'disabled')+'>Reserve and activate this course reward</button><p class="muted" role="status"></p></form>').join("");
  host.querySelectorAll(".awAcademyRewardForm").forEach(form=>form.onsubmit=async e=>{
   e.preventDefault();
   const raw=Object.fromEntries(new FormData(form)),rewardAmount=Number(raw.rewardAmount),budgetAmount=Number(raw.budgetAmount),fundedAwards=Math.floor(budgetAmount/rewardAmount),total=rewardAmount*fundedAwards;
   if(!Number.isSafeInteger(rewardAmount)||rewardAmount<1||!Number.isSafeInteger(budgetAmount)||budgetAmount<rewardAmount||fundedAwards<1||!Number.isSafeInteger(total)){form.querySelector("[role=status]").textContent="Enter a valid whole-KSh reward and budget sufficient for at least one graduate.";return;}
   if(!confirm("Reserve KSh "+total.toLocaleString("en-KE")+" from this verified business-revenue fund. This funds "+fundedAwards.toLocaleString("en-KE")+" successful course rewards at KSh "+rewardAmount+" each. There is no separate member limit. Continue?"))return;
   const button=form.querySelector("button[type=submit]");button.disabled=true;
   try{const x=await post("/api/admin/academy/rewards",{courseKey:form.dataset.course,rewardAmount,budgetAmount,fundingId:raw.fundingId});form.querySelector("[role=status]").textContent=x.message+" Reserved: "+kes(x.reservedTotal)+" · Funded rewards: "+Number(x.fundedAwards).toLocaleString("en-KE");loadAcademyRewards();loadFinanceOps();}
   catch(error){form.querySelector("[role=status]").textContent=error.message;button.disabled=false;}
  });
 }catch(error){$("#awAcademyRewards").textContent=error.message;}
}
async function loadCashRewards(){
 try{
  const d=await get("/api/admin/cash-rewards"),t=d.totals||{},rows=d.rewards||[];
  const body=rows.map(r=>'<tr><td>'+esc(r.reward_date)+'</td><td>'+esc(r.full_name)+'<br><small>'+esc(r.email||r.username||"")+'</small></td><td>'+esc(r.reward_type.replaceAll("_"," "))+'</td><td>'+kes(r.amount_kes)+'</td><td>'+esc(r.reference)+'</td></tr>').join("");
  $("#awCheckinCashRewards").innerHTML='<div class="aw-kpis"><div><small>Total credited</small><strong>'+kes(t.total_awarded)+'</strong></div><div><small>Paid check-ins</small><strong>'+Number(t.paid_rewards||0)+'</strong></div><div><small>Members rewarded</small><strong>'+Number(t.members_rewarded||0)+'</strong></div></div><div class="aw-table-wrap"><table><thead><tr><th>Date</th><th>Member</th><th>Reward type</th><th>Amount</th><th>Reference</th></tr></thead><tbody>'+body+'</tbody></table></div>'+(rows.length?"":"<p class=muted>No cash check-in rewards recorded yet.</p>");
 }catch(error){$("#awCheckinCashRewards").textContent=error.message;}
}
async function loadProviderLeads(){
 try{
  const d=await get("/api/admin/provider-leads");
  const rows=d.leads||[],funds=d.funds||[],settlements=d.settlements||[];
  const html=rows.map(l=>{
   const pending=l.status==="provider_confirmed";
   const reward=Number(l.calculatedRewardKes||0);
   const hubstarContribution=Math.floor(Math.max(0,Number(l.calculatedGrossKes||0)-reward)*0.10);
   const eligible=funds.filter(f=>Number(f.available_amount)>=reward+hubstarContribution);
   const eligibleSettlements=settlements.filter(x=>Number(x.unallocatedKes)>=Number(l.calculatedGrossKes||0));
   let controls="";
   if(pending){
    controls='<label>Converted provider settlement</label><select id="awProviderSettlement-'+esc(l.id)+'"><option value="">Select settlement</option>'+eligibleSettlements.map(x=>'<option value="'+esc(x.id)+'" data-fund="'+esc(x.business_fund_id)+'">'+esc(x.provider_name)+' · '+esc(x.provider_reference)+' · unallocated '+kes(x.unallocatedKes)+'</option>').join("")+'</select><label>Verified KES fund (must match settlement)</label><select id="awProviderFund-'+esc(l.id)+'">'+eligible.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.source_name)+' · available '+kes(f.available_amount)+'</option>').join("")+'</select>';
    controls+=eligible.length&&eligibleSettlements.length?'<button type="button" data-approve-provider="'+esc(l.id)+'">Approve, pay & fund HUBSTAR</button>':'<p class="muted">A converted settlement and matching KES fund are required.</p>';
    controls+=' <button type="button" data-reject-provider="'+esc(l.id)+'">Reject lead</button>';
   }else if(l.status==="paid"){
    controls='<p class="muted">Credited to member: '+kes(l.reward_kes)+' · Owner share recorded: '+kes(l.owner_share_kes)+'</p>';
   }else if(l.status==="reversal_after_payment"){
    controls='<p style="color:#9a4b18;font-weight:700">REVIEW REQUIRED: provider reversal arrived after member payment. No automatic wallet deduction has been made.</p><p class="muted">Check the member reward and any matured HUBSTAR allocation before deciding on a separately authorised recovery.</p>';
   }else if(l.status==="provider_reversed"){
    controls='<p class="muted">Provider reversed before member payment. No member reward was issued.</p>';
   }else{
    controls='<p class="muted">No member payment issued · '+esc(l.status)+'</p>';
   }
   const gross=Number(l.calculatedGrossKes||0);
   const owner=gross-reward;
   const hubstarState=!l.hubstar_contribution_id?"No contribution recorded":l.hubstar_reversed_at?"Returned to original business fund":l.hubstar_released_at?"Matured and released to HUBSTAR":"Reserved; awaiting 30-day maturity";
   const hubstarReview=l.status==="reversal_after_payment"&&l.hubstar_released_at?" · MATURED CONTRIBUTION NEEDS REVIEW": "";
   const hubstarHtml='<section style="margin-top:10px;padding:10px;border:1px solid #dce8df;border-radius:10px;background:#f7faf8"><b>HUBSTAR reconciliation</b><p>Contribution: '+(l.hubstar_contribution_id?kes(l.hubstar_contribution_kes):"—")+' · '+esc(hubstarState)+esc(hubstarReview)+'</p>'+(l.hubstar_fund_name?'<p>Original business fund: '+esc(l.hubstar_fund_name)+'</p>':"")+(l.hubstar_reversal_kes?'<p>Returned: '+kes(l.hubstar_reversal_kes)+' · '+esc(l.hubstar_reversal_at||"")+'</p>':"")+'</section>';
   return '<article style="padding:13px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><b>'+esc(l.provider)+' · '+esc(l.task_name)+'</b><p>'+esc(l.member_name)+' · '+esc(l.status)+'</p><p>Provider payout: $'+Number(l.provider_payout_usd||0).toFixed(2)+' · Gross: '+kes(gross)+'</p><p><b>Member reward: '+kes(reward)+'</b> · Owner share: '+kes(owner)+'</p>'+controls+hubstarHtml+'</article>';
  }).join("");
  $("#awProviderLeadRows").innerHTML='<section style="padding:12px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><b>HUBSTAR reward pool</b><p>Available: '+kes(d.hubstar?.balanceKes||0)+' · Funding: 10% of owner commission · Referral reward: KSh 20</p></section>'+(html||'<p class="muted">No provider leads recorded yet.</p>');
  $("#awProviderLeadRows").querySelectorAll("[data-approve-provider]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.approveProvider,fundingId=$("#awProviderFund-"+id)?.value,settlementId=$("#awProviderSettlement-"+id)?.value,selected=$("#awProviderSettlement-"+id)?.selectedOptions[0];
   if(!fundingId||!settlementId){alert("Select the converted settlement and its verified KES fund.");return;}
   if(selected?.dataset.fund!==fundingId){alert("The selected KES fund must match the settlement.");return;}
   if(!confirm("Approve this task, pay the member and allocate 10% of owner commission to HUBSTAR?"))return;
   try{const x=await post("/api/admin/provider-leads/"+id+"/approve",{fundingId,settlementId});alert(x.message+" Member: "+kes(x.rewardKes)+" · HUBSTAR: "+kes(x.hubstarContributionKes));loadProviderLeads();loadFinanceOps();}
   catch(error){alert(error.message);}
  });
  $("#awProviderLeadRows").querySelectorAll("[data-reject-provider]").forEach(button=>button.onclick=async()=>{
   const note=prompt("Reason for rejecting this provider lead (at least 10 characters):");
   if(note===null)return;
   if(note.trim().length<10){alert("Enter a clear reason of at least 10 characters.");return;}
   try{const x=await post("/api/admin/provider-leads/"+button.dataset.rejectProvider+"/reject",{note});alert(x.message);loadProviderLeads();}
   catch(error){alert(error.message);}
  });
 }catch(error){$("#awProviderLeadRows").textContent=error.message;}
}
async function loadSocial(){
 try{
  const d=await get("/api/admin/social-campaigns");
  $("#awSocialCampaigns").innerHTML=(d.campaigns||[]).map(c=>{
   const media=c.media_upload_id?'<p><button type="button" data-preview-social="'+esc(c.id)+'">Preview uploaded campaign media</button></p>':"";
   const actions=c.status==="draft"?'<label>Verified business-revenue fund</label><select id="awSocialFund-'+c.id+'">'+(d.funds||[]).map(f=>'<option value="'+esc(f.id)+'">'+esc(f.source_name)+' · available '+kes(f.available_amount)+'</option>').join("")+'</select><button type="button" data-publish-social="'+esc(c.id)+'">Reserve budget & publish</button>':c.status==="published"?'<button type="button" data-social-status="'+esc(c.id)+'" data-status="paused">Pause campaign</button> <button type="button" data-social-status="'+esc(c.id)+'" data-status="completed">Close campaign</button>':c.status==="paused"?'<button type="button" data-social-status="'+esc(c.id)+'" data-status="published">Resume campaign</button> <button type="button" data-social-status="'+esc(c.id)+'" data-status="completed">Close campaign</button>':"";
   return '<article style="padding:13px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><b>'+esc(c.title)+'</b><p class="muted">'+esc(c.platform)+' · '+Number(c.required_views).toLocaleString()+' views · '+kes(c.reward_kes)+' per approved post · '+c.claimed_count+'/'+c.capacity+' claimed · '+esc(c.status)+'</p><p class="muted">Reserved: '+kes(c.reserved_total)+' · Fund: '+esc(c.source_name||"Not assigned")+'</p>'+(c.caption?'<p>Caption: '+esc(c.caption)+'</p>':"")+(c.hashtags?'<p>Hashtags: '+esc(c.hashtags)+'</p>':"")+media+actions+'</article>';
  }).join("")||'<p class="muted">No campaigns created yet.</p>';
  $("#awSocialQueue").innerHTML=(d.submissions||[]).map(x=>{
   const ready=x.review_after&&new Date(x.review_after).getTime()<=Date.now(),after=x.review_after?new Date(x.review_after).toLocaleString("en-KE"):"24 hours after submission",deadline=x.review_by?new Date(x.review_by).toLocaleString("en-KE"):"48 hours after submission";
   return '<article style="padding:13px;border:1px solid #dce8df;border-radius:12px;margin:10px 0"><b>'+esc(x.title)+' · '+esc(x.platform)+'</b><p class="muted">Member: '+esc(x.member_name)+' · Views: '+Number(x.reported_views).toLocaleString()+' / '+Number(x.required_views).toLocaleString()+' · Reward: '+kes(x.reward_kes)+'</p><p>Verification window: opens '+esc(after)+' · target completion by '+esc(deadline)+'</p><p><a href="'+esc(x.post_url)+'" target="_blank" rel="noopener">Open public social post</a> · <button type="button" data-view-social="'+esc(x.id)+'">View private screenshot</button></p><p class="muted">'+(ready?"Ready: open the post now and confirm it is still public, unchanged and meets the rules.":"Waiting for the 24-hour public-post check; approval is locked.")+'</p><button type="button" data-review-social="'+esc(x.id)+'" data-decision="approved" '+(ready?"":"disabled")+'>'+ (ready?"Confirm public post & approve / credit":"Approval locked until 24 hours")+'</button> <button type="button" data-review-social="'+esc(x.id)+'" data-decision="rejected">Reject</button></article>';
  }).join("")||'<p class="muted">No pending social submissions.</p>';
  $("#awSocialCampaigns").querySelectorAll("[data-publish-social]").forEach(b=>b.onclick=async()=>{const id=b.dataset.publishSocial,fundingId=$("#awSocialFund-"+id)?.value;if(!fundingId){alert("Select a verified business-revenue fund.");return;}try{const x=await post("/api/admin/social-campaigns/"+id+"/publish",{fundingId});alert(x.message);loadSocial();}catch(e){alert(e.message);}});
  $("#awSocialCampaigns").querySelectorAll("[data-social-status]").forEach(b=>b.onclick=async()=>{if(b.dataset.status==="completed"&&!confirm("Close this campaign? Unused reserved funds will be returned. Pending submissions must be reviewed first."))return;try{const x=await post("/api/admin/social-campaigns/"+b.dataset.socialStatus+"/status",{status:b.dataset.status});alert(x.message);loadSocial();}catch(e){alert(e.message);}});
  $("#awSocialCampaigns").querySelectorAll("[data-preview-social]").forEach(b=>b.onclick=async()=>{try{const r=await fetch("/api/admin/social-campaigns/"+b.dataset.previewSocial+"/media",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error("Could not open campaign media.");const blob=await r.blob(),url=URL.createObjectURL(blob);window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){alert(e.message);}});
  $("#awSocialQueue").querySelectorAll("[data-review-social]").forEach(b=>b.onclick=async()=>{const decision=b.dataset.decision,note=decision==="rejected"?prompt("Enter a clear rejection reason (at least 15 characters):"):(prompt("Confirm you opened the public post after the 24-hour wait, verified it is still public and checked the campaign rules. Optional note:")||"");if(note===null)return;if(decision==="rejected"&&note.trim().length<15){alert("A clear rejection reason is required.");return;}if(decision==="approved"&&!confirm("Have you confirmed that the post is still public, unchanged and compliant after the waiting period?"))return;try{const x=await post("/api/admin/social-submissions/"+b.dataset.reviewSocial+"/review",{decision,note,postStillPublic:decision==="approved"});alert(x.message);loadSocial();}catch(e){alert(e.message);}});
  $("#awSocialQueue").querySelectorAll("[data-view-social]").forEach(b=>b.onclick=async()=>{try{const r=await fetch("/api/admin/social-submissions/"+b.dataset.viewSocial+"/evidence",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error("Could not open screenshot evidence.");const url=URL.createObjectURL(await r.blob());window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){alert(e.message);}});
 }catch(e){$("#awSocialCampaigns").textContent=e.message;}
}
async function loadPublisherApplications(){
 const host=$("#awPublisherQueue"),status=$("#awPublisherStatus");if(!host)return;
 try{
  const [data,accessData,integrationData]=await Promise.all([get("/api/admin/publisher/applications"),get("/api/admin/publisher/workspace-access"),get("/api/admin/publisher/integration-requests")]);const items=data.applications||[],accessItems=accessData.applications||[],integrationItems=integrationData.requests||[];
  if(status)status.textContent=items.length+" applications · refreshed "+new Date().toLocaleTimeString("en-KE");
  host.innerHTML=items.length?items.map(x=>{
   const id=esc(x.id);
   return '<article style="padding:15px;border:1px solid #e1e7ed;border-radius:14px;margin:12px 0;background:#f8fbf9"><b>'+esc(x.publisher_name)+' · '+esc(x.application_reference)+'</b><p>'+esc(x.contact_name)+' · <a href="mailto:'+encodeURIComponent(String(x.contact_email||""))+'">'+esc(x.contact_email)+'</a></p><p><b>Property:</b> '+esc(x.property_type)+' · '+(x.website_url?'<a href="'+esc(x.website_url)+'" target="_blank" rel="noopener noreferrer">Product / demo URL</a>':"")+' '+(x.app_store_url?'<a href="'+esc(x.app_store_url)+'" target="_blank" rel="noopener noreferrer">Store listing</a>':"")+'</p><p><b>Platform details:</b> '+esc(x.platform_details||"Not supplied")+' · <b>Integration preference:</b> '+esc(x.integration_method||"Not specified")+'</p><p><b>Traffic:</b> '+esc(x.traffic_sources)+'</p><p><b>Countries:</b> '+esc(x.target_countries)+' · <b>Monthly reach:</b> '+esc(x.monthly_visits_range)+'</p><p><b>Audience:</b> '+esc(x.audience_description)+'</p><p><b>Placement:</b> '+esc(x.placement_description)+'</p><p><b>Incentivized:</b> '+esc(x.incentive_traffic)+' · <b>Ownership confirmed:</b> '+(x.ownership_confirmed?"Yes":"No")+'</p>'+(x.privacy_policy_url?'<p><a href="'+esc(x.privacy_policy_url)+'" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>':"")+'<label for="awPublisherState-'+id+'">Review status</label><select id="awPublisherState-'+id+'">'+["received","reviewing","approved","declined"].map(v=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+v+'</option>').join("")+'</select><label for="awPublisherNotes-'+id+'">Internal review notes</label><textarea id="awPublisherNotes-'+id+'" maxlength="3000">'+esc(x.admin_notes||"")+'</textarea><button type="button" data-save-publisher="'+id+'">Save review</button></article>';
  }).join(""):'<p class="muted">No publisher applications have been submitted yet.</p>';
  host.querySelectorAll("[data-save-publisher]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.savePublisher,reviewStatus=$("#awPublisherState-"+id).value,adminNotes=$("#awPublisherNotes-"+id).value;
   button.disabled=true;
   try{
    const response=await fetch("/api/admin/publisher/applications/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status:reviewStatus,adminNotes})});
    const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||"Could not save review.");
    await loadPublisherApplications();
   }catch(error){alert(error.message);}finally{button.disabled=false;}
  });
  const accessHost=$("#awPublisherAccessQueue");
  if(accessHost){
   accessHost.innerHTML=accessItems.length?accessItems.map(x=>{
    const canEnable=x.application_status==="approved"&&Number(x.approved_property_count)>0;
    const active=x.access_status==="active";
    const action=active?'<button type="button" data-publisher-access="suspended" data-app="'+esc(x.application_id)+'">Suspend access</button>':(canEnable?'<button type="button" data-publisher-access="active" data-app="'+esc(x.application_id)+'">Enable Publisher workspace</button>':'<span class="muted">Not eligible for activation</span>');
    return '<article style="padding:13px;border:1px solid #e1e7ed;border-radius:12px;margin:9px 0;background:#fff"><b>'+esc(x.publisher_name)+' · '+esc(x.application_reference)+'</b><p>'+esc(x.contact_email)+' · Application: '+esc(x.application_status)+' · Workspace: <strong>'+esc(x.access_status)+'</strong></p><p>Properties: '+Number(x.property_count)+' · Approved and DNS-verified: '+Number(x.approved_property_count)+'</p>'+action+'</article>';
   }).join(""):'<p class="muted">No linked publisher applications are ready for workspace access review.</p>';
   accessHost.querySelectorAll("[data-publisher-access]").forEach(button=>button.onclick=async()=>{
    const appId=button.dataset.app,newStatus=button.dataset.publisherAccess;
    if(!confirm((newStatus==="active"?"Enable":"Suspend")+" Publisher workspace access? Campaigns and integrations remain separately gated."))return;
    button.disabled=true;
    try{await patch("/api/admin/publisher/workspace-access/"+encodeURIComponent(appId),{status:newStatus,adminNotes:"Reviewed in WORKHUB admin workspace."});await loadPublisherApplications();}
    catch(error){alert(error.message);}
    finally{button.disabled=false;}
   });
  }
  const integrationHost=$("#awPublisherIntegrationQueue");
  if(integrationHost){
   integrationHost.innerHTML=integrationItems.length?integrationItems.map(x=>{
    const id=esc(x.id);
    return '<article style="padding:14px;border:1px solid #e1e7ed;border-radius:12px;margin:10px 0;background:#fff"><b>'+esc(x.publisher_name)+' · '+esc(x.application_reference)+'</b><p>'+esc(x.contact_email)+' · '+esc(x.property_name)+' · <a href="'+esc(x.property_url)+'" target="_blank" rel="noopener noreferrer">Open property</a></p><p><b>Approach:</b> '+esc(x.integration_method)+' · <b>Categories:</b> '+esc((x.categories||[]).join(", "))+'</p><p><b>Traffic / audience:</b> '+esc(x.traffic_details)+'</p><p><b>Technical requirements:</b> '+esc(x.technical_notes)+'</p><p><b>Current status:</b> '+esc(x.status)+'</p><label for="awPublisherIntegrationState-'+id+'">Review decision</label><select id="awPublisherIntegrationState-'+id+'">'+["requested","reviewing","approved","rejected","suspended"].filter(v=>v!=="requested").map(v=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+v+'</option>').join("")+'</select><label for="awPublisherIntegrationNotes-'+id+'">Internal review notes</label><textarea id="awPublisherIntegrationNotes-'+id+'" maxlength="3000">'+esc(x.admin_notes||"")+'</textarea><button type="button" data-save-publisher-integration="'+id+'">Save integration review</button></article>';
   }).join(""):'<p class="muted">No integration requests are awaiting review.</p>';
   integrationHost.querySelectorAll("[data-save-publisher-integration]").forEach(button=>button.onclick=async()=>{
    const id=button.dataset.savePublisherIntegration,newStatus=$("#awPublisherIntegrationState-"+id).value,adminNotes=$("#awPublisherIntegrationNotes-"+id).value;
    button.disabled=true;
    try{await patch("/api/admin/publisher/integration-requests/"+encodeURIComponent(id),{status:newStatus,adminNotes});await loadPublisherApplications();}
    catch(error){alert(error.message);}
    finally{button.disabled=false;}
   });
  }
 }catch(error){host.textContent=error.message;if(status)status.textContent="Could not load publisher applications.";}
}

async function loadAdvertiserCampaigns(){
 const setup=$("#awAdvertiserCampaignSetup"),queue=$("#awAdvertiserCampaignQueue"),status=$("#awAdvertiserCampaignStatus");
 if(!setup||!queue)return;
 try{
  const [requestsData,paymentsData,campaignData]=await Promise.all([
   get("/api/admin/advertiser/campaign-requests"),get("/api/admin/advertiser/payments"),get("/api/admin/advertiser/campaigns")
  ]);
  const requests=requestsData.requests||[],payments=paymentsData.payments||[],campaigns=campaignData.campaigns||[];
  const requestById=new Map(requests.map(x=>[x.id,x]));
  const used=new Set(campaigns.map(x=>x.payment_id));
  const ready=payments.filter(p=>p.status==="funded"&&p.business_fund_id&&!used.has(p.id)&&requestById.get(p.request_id)?.status==="approved");
  if(status)status.textContent=campaigns.length+" campaigns · "+ready.length+" funded invoices ready · refreshed "+new Date().toLocaleTimeString("en-KE");
  setup.innerHTML=ready.length?ready.map(p=>{
   const r=requestById.get(p.request_id),id=esc(p.id);
   return '<article style="padding:14px;border:1px solid #e1e7ed;border-radius:12px;margin:10px 0;background:#f8fbf9"><b>'+esc(r.business_name)+' · '+esc(p.external_reference)+'</b><p>Funded reward budget: <b>'+kes(p.reward_budget_kes)+'</b> · Provider paid: '+esc(p.paid_at||"Confirmed")+'</p><p><b>Original brief:</b> '+esc(r.campaign_brief)+'</p><form data-advertiser-campaign-create="'+id+'"><label>Campaign name</label><input name="campaignName" minlength="4" maxlength="140" required value="'+esc(r.business_name+" campaign")+'"><label>Pricing model</label><select name="campaignModel"><option value="CPA">CPA · action</option><option value="CPL">CPL · lead</option><option value="CPI">CPI · install</option><option value="CPE">CPE · engagement</option><option value="survey">Survey</option><option value="other">Other</option></select><label>Exact conversion event</label><textarea name="conversionEvent" minlength="10" maxlength="500" required placeholder="Define the single event that earns a conversion."></textarea><label>Target countries (two-letter codes, comma-separated)</label><input name="targetCountries" required placeholder="KE, UG, TZ"><label>Audience and eligibility rules</label><textarea name="audienceRules" minlength="10" maxlength="1500" required>'+esc(r.target_audience||"")+'</textarea><label>Distribution scope</label><select name="placementScope"><option value="members">WORKHUB members only</option><option value="publishers">Approved external publishers only</option><option value="both">Members and approved publishers</option></select><label>Permitted traffic model</label><select name="trafficPolicy"><option value="non_incentivized">Non-incentivized only</option><option value="incentivized">Incentivized/rewarded traffic (requires written permission)</option><option value="both">Both (requires written permission for incentivized traffic)</option></select><label>Written permission reference (required for incentivized traffic)</label><input name="trafficPermissionReference" maxlength="300" placeholder="Agreement / email reference"><div class="grid"><div><label>Reward per approved conversion (KSh)</label><input name="rewardPerConversionKes" type="number" min="1" step="1" required></div><div><label>Maximum conversions</label><input name="maxConversions" type="number" min="1" max="1000000" step="1" required></div></div><div class="grid"><div><label>Start date (optional)</label><input name="startDate" type="date"></div><div><label>End date (optional)</label><input name="endDate" type="date"></div></div><label>Campaign terms and participant instructions</label><textarea name="campaignTerms" minlength="80" maxlength="5000" required placeholder="Include steps, eligibility, exclusions, evidence, privacy disclosures, approval rules, prohibited actions and reversal conditions."></textarea><button type="submit">Create campaign draft</button><p class="muted" role="status"></p></form></article>';
  }).join(""):'<p class="muted">No unused funded invoices are currently eligible. A request must be approved and its invoice confirmed funded first.</p>';
  setup.querySelectorAll("form[data-advertiser-campaign-create]").forEach(form=>form.onsubmit=async e=>{
   e.preventDefault();const button=form.querySelector("button"),msg=form.querySelector("[role=status]"),raw=Object.fromEntries(new FormData(form));
   raw.paymentId=form.dataset.advertiserCampaignCreate;raw.rewardPerConversionKes=Number(raw.rewardPerConversionKes);raw.maxConversions=Number(raw.maxConversions);
   button.disabled=true;button.textContent="Creating draft…";
   try{
    const d=await post("/api/admin/advertiser/campaigns",raw);msg.textContent=d.message;await loadAdvertiserCampaigns();
   }catch(error){msg.textContent=error.message;button.disabled=false;button.textContent="Create campaign draft";}
  });
  queue.innerHTML=campaigns.length?campaigns.map(x=>{
   const id=esc(x.id),statusOptions=["draft","reviewing","approved","rejected"];
   return '<article style="padding:14px;border:1px solid #e1e7ed;border-radius:12px;margin:10px 0;background:#fff"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>'+esc(x.campaign_name)+' · '+esc(x.campaign_reference)+'</b><span>'+esc(x.status)+'</span></div><p>'+esc(x.business_name)+' · '+esc(x.campaign_model)+' · '+esc(x.placement_scope)+' · '+esc(x.traffic_policy)+'</p><p>Reward budget '+kes(x.budget_kes)+' · Reward/conversion '+kes(x.reward_per_conversion_kes)+' · Cap '+esc(x.max_conversions)+' · Invoice '+esc(x.external_reference)+'</p><p>Target countries: '+esc((x.target_countries||[]).join(", "))+' · Funding available: '+kes(x.available_amount)+' · reserved: '+kes(x.reserved_amount)+'</p><p><b>Conversion:</b> '+esc(x.conversion_event)+'</p><p><b>Audience:</b> '+esc(x.audience_rules)+'</p><p><b>Terms:</b> '+esc(x.campaign_terms)+'</p>'+(x.traffic_permission_reference?'<p>Permission reference: '+esc(x.traffic_permission_reference)+'</p>':"")+'<label for="awAdvertiserCampaignState-'+id+'">Review status</label><select id="awAdvertiserCampaignState-'+id+'">'+statusOptions.map(v=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+v+'</option>').join("")+'</select><label for="awAdvertiserCampaignNotes-'+id+'">Internal review notes</label><textarea id="awAdvertiserCampaignNotes-'+id+'" maxlength="3000">'+esc(x.admin_notes||"")+'</textarea><button type="button" data-save-advertiser-campaign="'+id+'">Save campaign review</button></article>';
  }).join(""):'<p class="muted">No campaign drafts have been created yet.</p>';
  queue.querySelectorAll("[data-save-advertiser-campaign]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.saveAdvertiserCampaign,reviewStatus=$("#awAdvertiserCampaignState-"+id).value,adminNotes=$("#awAdvertiserCampaignNotes-"+id).value;
   button.disabled=true;
   try{await fetch("/api/admin/advertiser/campaigns/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status:reviewStatus,adminNotes})}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Could not save campaign review.");return d;});await loadAdvertiserCampaigns();}
   catch(error){alert(error.message);}finally{button.disabled=false;}
  });
 }catch(error){setup.textContent=error.message;queue.textContent=error.message;if(status)status.textContent="Could not load advertiser campaigns.";}
}
async function loadAdvertiserRequests(){
 const host=$("#awAdvertiserQueue"),status=$("#awAdvertiserStatus");if(!host)return;
 try{
  const [d,p]=await Promise.all([get("/api/admin/advertiser/campaign-requests"),get("/api/admin/advertiser/payments")]);
  const items=d.requests||[],payments=p.payments||[];
  if(status)status.textContent=items.length+" enquiries · "+(p.collectionsEnabled?"PalPluss collections enabled":"PalPluss collections locked pending approval")+" · refreshed "+new Date().toLocaleTimeString("en-KE");
  host.innerHTML=items.length?items.map(x=>{
   const id=esc(x.id),ref=esc(x.request_reference),related=payments.filter(v=>v.request_id===x.id);
   const active=related.find(v=>["creating","awaiting_payment","funded"].includes(v.status));
   const paymentRows=related.map(v=>'<div style="padding:10px;margin:8px 0;border:1px solid #d8e3e8;border-radius:10px"><b>Invoice '+esc(v.external_reference)+'</b> · '+esc(v.status)+'<p>Total '+kes(v.total_amount_kes)+' · Member reward budget '+kes(v.reward_budget_kes)+' · WORKHUB fee '+kes(v.workhub_fee_kes)+'</p>'+(v.provider_link_url?'<p><a href="'+esc(v.provider_link_url)+'" target="_blank" rel="noopener noreferrer">Open PalPluss payment link</a></p>':"")+(v.business_fund_id?'<p>Reward fund recorded: '+esc(v.business_fund_id)+'</p>':"")+(v.reconciliation_note?'<p class="muted">'+esc(v.reconciliation_note)+'</p>':"")+'</div>').join("");
   const quote=x.status==="approved"&&!active?'<form data-advertiser-payment="'+id+'" style="margin-top:14px;padding:12px;border:1px solid #dce8df;border-radius:12px"><b>Create payment link on existing PalPluss account</b><p class="muted">Enter the agreed invoice total and the amount reserved for member rewards. The difference is recorded as WORKHUB’s fee. No new wallet or payment channel is created.</p><label>Agreed total (KES)</label><input name="totalAmountKes" type="number" min="1" max="10000000" step="1" required><label>Member reward budget (KES)</label><input name="rewardBudgetKes" type="number" min="1" step="1" required><label>WORKHUB fee (KES)</label><input name="workhubFeeKes" type="number" min="0" step="1" required><button type="submit">Create PalPluss payment link</button><p class="muted" role="status"></p></form>':(x.status==="approved"&&active?'<p class="muted">An active or funded invoice already exists for this enquiry.</p>':"");
   return '<article style="padding:15px;border:1px solid #e1e7ed;border-radius:14px;margin:12px 0;background:#f8fbf9"><div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap"><b>'+esc(x.business_name)+' · '+ref+'</b><span class="muted">'+esc(x.status)+' · '+esc(x.created_at||"")+'</span></div><p><b>Contact:</b> '+esc(x.contact_name)+' · <a href="mailto:'+encodeURIComponent(String(x.contact_email||""))+'">'+esc(x.contact_email)+'</a>'+(x.contact_phone?' · '+esc(x.contact_phone):"")+'</p>'+(x.business_website?'<p><b>Website:</b> <a href="'+esc(x.business_website)+'" target="_blank" rel="noopener noreferrer">'+esc(x.business_website)+'</a></p>':"")+'<p><b>Type:</b> '+esc(String(x.campaign_type||"").replaceAll("_"," "))+' · <b>Proposed budget:</b> '+kes(x.proposed_budget_kes)+' · <b>Preferred start:</b> '+esc(x.target_start_date||"Not specified")+'</p><p><b>Objective:</b> '+esc(x.campaign_objective)+'</p><p><b>Audience:</b> '+esc(x.target_audience)+'</p><p><b>Brief:</b><br>'+esc(x.campaign_brief)+'</p><label for="awAdvertiserState-'+id+'">Review status</label><select id="awAdvertiserState-'+id+'">'+["received","reviewing","quoted","approved","declined"].map(v=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+v.replaceAll("_"," ")+'</option>').join("")+'</select><label for="awAdvertiserNotes-'+id+'">Internal review notes</label><textarea id="awAdvertiserNotes-'+id+'" maxlength="3000" placeholder="Record feasibility, agreed price, scope and policy checks.">'+esc(x.admin_notes||"")+'</textarea><button type="button" data-save-advertiser="'+id+'">Save review</button>'+quote+ (paymentRows?'<h4>Payment history</h4>'+paymentRows:"")+'</article>';
  }).join(""):'<p class="muted">No advertiser enquiries have been submitted yet.</p>';
  host.querySelectorAll("[data-save-advertiser]").forEach(button=>button.onclick=async()=>{
   const id=button.dataset.saveAdvertiser,reviewStatus=$("#awAdvertiserState-"+id).value,adminNotes=$("#awAdvertiserNotes-"+id).value;
   button.disabled=true;
   try{
    const response=await fetch("/api/admin/advertiser/campaign-requests/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status:reviewStatus,adminNotes})});
    const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||"Could not save review.");
    if(status)status.textContent="Saved "+result.request.request_reference+" · "+result.request.status;await loadAdvertiserRequests();
   }catch(error){alert(error.message);}finally{button.disabled=false;}
  });
  host.querySelectorAll("form[data-advertiser-payment]").forEach(form=>form.onsubmit=async e=>{
   e.preventDefault();const button=form.querySelector("button"),msg=form.querySelector("[role=status]"),values=Object.fromEntries(new FormData(form));
   const totalAmountKes=Number(values.totalAmountKes),rewardBudgetKes=Number(values.rewardBudgetKes),workhubFeeKes=Number(values.workhubFeeKes);
   if(totalAmountKes!==rewardBudgetKes+workhubFeeKes){msg.textContent="Total must equal member reward budget plus WORKHUB fee.";return;}
   button.disabled=true;button.textContent="Creating payment link…";
   try{
    const response=await fetch("/api/admin/advertiser/campaign-requests/"+encodeURIComponent(form.dataset.advertiserPayment)+"/payment-link",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({totalAmountKes,rewardBudgetKes,workhubFeeKes})});
    const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||"Could not create payment link.");
    msg.textContent=result.message||"Payment link created.";await loadAdvertiserRequests();
   }catch(error){msg.textContent=error.message;button.disabled=false;button.textContent="Create PalPluss payment link";}
  });
 }catch(error){host.textContent=error.message;if(status)status.textContent="Could not load enquiries.";}
}
async function loadOverview(){try{const [d,e]=await Promise.all([get("/api/admin/overview"),get("/api/admin/engagement")]),c=d.counts;$("#awRefreshStatus").textContent="Last updated "+new Date().toLocaleTimeString("en-KE")+" · automatic refresh every 30 seconds";$("#awKpis").innerHTML=[["Members",c.members],["Draft tasks",c.draft_tasks],["Published tasks",c.published_tasks],["Pending reviews",c.pending_submissions],["Pending withdrawals",c.pending_withdrawals]].map(x=>'<div class="aw-kpi"><small>'+x[0]+'</small><strong>'+Number(x[1]||0).toLocaleString()+'</strong></div>').join("");$("#awEngagementKpis").innerHTML=[["Active today",e.activeToday],["Total check-ins",e.totals.checkins],["Members with points",e.totals.members],["Points awarded",e.totals.points_awarded]].map(x=>'<div class="aw-kpi"><small>'+x[0]+'</small><strong>'+Number(x[1]||0).toLocaleString()+'</strong></div>').join("");$("#awEngagementLeaders").innerHTML="<h4>Achievement points leaders</h4>"+(e.leaders.length?'<table class="aw-table"><thead><tr><th>Member</th><th>Points</th></tr></thead><tbody>'+e.leaders.map(x=>'<tr><td>'+esc(x.member_name)+'</td><td>'+Number(x.points).toLocaleString()+'</td></tr>').join("")+"</tbody></table>":'<p class="muted">No engagement points awarded yet.</p>');}catch(e){$("#awKpis").textContent=e.message;$("#awEngagementKpis").textContent="Engagement reporting is temporarily unavailable.";}}
async function loadMembers(){try{const d=await get("/api/admin/members?q="+encodeURIComponent($("#awMemberSearch").value));$("#awMemberRows").innerHTML=d.members.length?'<table class="aw-table"><thead><tr><th>Member</th><th>Contact</th><th>Joined</th><th>Lifetime earned</th><th>Approved earnings</th><th>Submissions</th><th>Status</th></tr></thead><tbody>'+d.members.map(m=>'<tr><td>'+esc(m.full_name)+'</td><td>'+esc(m.email)+'<br>'+esc(m.phone)+'</td><td>'+esc(m.created_at)+'</td><td>'+kes(m.lifetime_earned)+'</td><td>'+kes(m.earnings_balance)+'</td><td>'+m.submissions+'</td><td>'+esc(m.account_status)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No members found.</p>';}catch(e){$("#awMemberRows").textContent=e.message;}}
async function loadPayments(){try{const d=await get("/api/admin/payments");$("#awPaymentRows").innerHTML=d.payments.length?'<table class="aw-table"><thead><tr><th>Member</th><th>Type</th><th>Amount</th><th>Phone</th><th>Status</th><th>Reference</th><th>Date</th></tr></thead><tbody>'+d.payments.map(p=>'<tr><td>'+esc(p.member_name)+'</td><td>'+esc(p.kind)+'</td><td>'+kes(p.amount)+'</td><td>'+esc(p.phone)+'</td><td>'+esc(p.status)+'</td><td>'+esc(p.reference)+'</td><td>'+esc(p.created_at)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No payment records.</p>';}catch(e){$("#awPaymentRows").textContent=e.message;}}
function renderAdminChart(rows){const el=$("#awReportChart");if(!el)return;if(!rows.length){el.innerHTML="<p class=muted>Charts will appear when weekly transactions are recorded.</p>";return;}const data=rows.slice().reverse(),w=760,h=220,left=48,right=18,top=18,bottom=42,ph=h-top-bottom,pw=w-left-right,max=Math.max(1,...data.flatMap(x=>[Number(x.rewards_paid||0),Number(x.access_fees||0)]));const points=key=>data.map((x,i)=>{const px=left+(data.length===1?pw/2:i*pw/(data.length-1)),py=top+ph-(Number(x[key]||0)/max)*ph;return px+","+py;}).join(" ");const labels=data.map((x,i)=>"<text x=\""+(left+(data.length===1?pw/2:i*pw/(data.length-1)))+"\" y=\""+(h-12)+"\" text-anchor=\"middle\" fill=\"#91a6bd\" font-size=\"10\">"+esc(new Date(x.week).toLocaleDateString("en-KE",{day:"2-digit",month:"short"}))+"</text>").join("");el.innerHTML="<svg viewBox=\"0 0 "+w+" "+h+"\" role=\"img\" aria-label=\"Weekly cash rewards and historical task-fee entries chart\"><line x1=\""+left+"\" y1=\""+(top+ph)+"\" x2=\""+(w-right)+"\" y2=\""+(top+ph)+"\" stroke=\"#344a63\"/><line x1=\""+left+"\" y1=\""+(top+ph/2)+"\" x2=\""+(w-right)+"\" y2=\""+(top+ph/2)+"\" stroke=\"#26384d\" stroke-dasharray=\"4 5\"/><polyline points=\""+points("rewards_paid")+"\" fill=\"none\" stroke=\"#d7ad68\" stroke-width=\"3\"/><polyline points=\""+points("access_fees")+"\" fill=\"none\" stroke=\"#68a7d8\" stroke-width=\"3\"/>"+labels+"</svg><div class=aw-legend><span><i class=rewards></i>Cash rewards paid</span><span><i class=fees></i>Historical task-fee entries</span></div>";}async function loadReports(){try{const d=await get("/api/admin/reports"),t=d.totals;$("#awReportTotals").innerHTML=[["Members",t.members],["Tasks",t.tasks],["Submissions",t.submissions],["Cash rewards paid",kes(t.rewards_paid)],["Available business funds",kes(t.available_business_funds)],["Reserved rewards",kes(t.reserved_rewards)]].map(x=>'<div class="aw-kpi"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");$("#awDownloadReport").onclick=()=>{const rows=[["Week","Transactions","Cash rewards paid KES","Historical task-fee entries KES"],...d.daily.map(x=>[x.week,x.transactions,x.rewards_paid,x.access_fees])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})),a=document.createElement("a");a.href=url;a.download="workhub-weekly-report.csv";a.click();URL.revokeObjectURL(url);};renderAdminChart(d.daily||[]);$("#awDailyRows").innerHTML=d.daily.length?'<table class="aw-table"><thead><tr><th>Week starting</th><th>Transactions</th><th>Cash rewards paid</th><th>Historical task-fee entries</th></tr></thead><tbody>'+d.daily.map(x=>'<tr><td>'+esc(x.week)+'</td><td>'+x.transactions+'</td><td>'+kes(x.rewards_paid)+'</td><td>'+kes(x.access_fees)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No transactions in the last 12 weeks.</p>';}catch(e){$("#awReportTotals").textContent=e.message;}}
async function loadTickets(){try{const d=await get("/api/admin/tickets");$("#awTickets").innerHTML=d.tickets.length?d.tickets.map(t=>'<article style="padding:12px;border:1px solid #e1e7ed;border-radius:12px;margin:10px 0"><b>'+esc(t.subject)+'</b><p class="muted">'+esc(t.member_name)+' · '+esc(t.category)+' · '+esc(t.status)+' · Priority: '+esc(t.priority)+'</p>'+(t.linked_submission_id?'<p class="muted">Linked task: '+esc(t.task_title||"Task submission")+' · '+esc(t.submission_status||"")+'</p>':'')+'<label>Priority</label><select id="awPriority-'+t.id+'"><option value="low" '+(t.priority==="low"?"selected":"")+'>Low</option><option value="normal" '+(t.priority==="normal"?"selected":"")+'>Normal</option><option value="high" '+(t.priority==="high"?"selected":"")+'>High</option><option value="urgent" '+(t.priority==="urgent"?"selected":"")+'>Urgent</option></select><textarea id="awReply-'+t.id+'" placeholder="Reply to member"></textarea><label>Case status</label><select id="awStatus-'+t.id+'"><option value="in_progress">In progress</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button onclick="window.awReplyTicket(\''+t.id+'\')">Send reply &amp; update case</button></article>').join(""):'<p class="muted">No support tickets.</p>';}catch(e){$("#awTickets").textContent=e.message;}}
async function loadFeedbackSummary(){
 const host=$("#awFeedbackPulse");if(!host)return;
 host.textContent="Loading aggregate feedback trends…";
 try{
  const d=await get("/api/admin/feedback-summary"),t=d.totals||{};
  const metric=(label,value)=>'<div class="aw-kpi"><small>'+esc(label)+'</small><strong>'+Number(value||0).toLocaleString("en-KE")+'</strong></div>';
  const categories=d.categories||[],weekly=d.weekly||[];
  host.innerHTML='<div class="aw-kpis">'+metric("Tickets opened · 30 days",t.opened_last_30_days)+metric("Currently open",t.currently_open)+metric("Urgent open",t.urgent_open)+metric("Closed · 30 days",t.closed_last_30_days)+'</div><h4>Most common categories · 90 days</h4>'+(categories.length?'<table class="aw-table"><thead><tr><th>Category</th><th>Total</th><th>Still open</th></tr></thead><tbody>'+categories.map(x=>'<tr><td>'+esc(x.category||"General")+'</td><td>'+Number(x.total||0)+'</td><td>'+Number(x.open||0)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No categorized support tickets in this period.</p>')+'<h4>Weekly ticket volume</h4>'+(weekly.length?'<table class="aw-table"><thead><tr><th>Week starting</th><th>Tickets</th></tr></thead><tbody>'+weekly.map(x=>'<tr><td>'+esc(x.week_start)+'</td><td>'+Number(x.tickets||0)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No ticket activity in the last eight weeks.</p>')+'<p class="muted">All-time tickets: '+Number(t.all_time_total||0)+' · Category window: '+Number(d.windowDays||90)+' days. Counts are operational signals, not a representative survey of all members.</p>';
 }catch(e){host.textContent=e.message;}
}
window.awReplyTicket=async id=>{try{const message=$("#awReply-"+id).value,status=$("#awStatus-"+id).value,priority=$("#awPriority-"+id).value;const d=await post("/api/admin/tickets/"+id+"/reply",{message,status,priority});alert(d.message);loadTickets();}catch(e){alert(e.message);}};
async function loadRiskQueue(){try{const d=await get("/api/admin/risk-review");$("#awRiskCounts").innerHTML='<div class="aw-kpi"><small>Pending submissions</small><strong>'+Number(d.counts.pending||0)+'</strong></div><div class="aw-kpi"><small>Under manual review</small><strong>'+Number(d.counts.under_review||0)+'</strong></div><div class="aw-kpi"><small>Potential duplicate signals</small><strong>'+d.signals.length+'</strong></div><div class="aw-kpi"><small>Automatic penalties</small><strong>0</strong></div>';$("#awRiskRows").innerHTML=d.signals.length?d.signals.map(x=>'<article style="padding:13px;border:1px solid #e1e7ed;border-radius:12px;margin:10px 0"><b>'+esc(x.task_title)+'</b><p class="muted">'+esc(x.member_name)+' · '+esc(x.status)+' · '+esc(x.signal.replaceAll("_"," "))+'</p><p>'+esc(x.content_preview||"No text content")+'</p>'+(x.evidence_url?'<p class="muted">Evidence URL: '+esc(x.evidence_url)+'</p>':'')+'<p class="muted">Similar submissions from '+Number(x.matched_members)+' distinct members · '+esc(new Date(x.submitted_at).toLocaleString("en-KE"))+'</p>'+(x.status==="pending"?'<button type="button" data-risk-hold="'+esc(x.id)+'">Move to manual review</button>':'<span class="muted">Already under manual review</span>')+'</article>').join(""):'<p class="muted">No duplicate-content or evidence matches among pending submissions.</p>';$("#awRiskRows").querySelectorAll("[data-risk-hold]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Move this submission to manual review? This does not reject the work or change any account or wallet."))return;try{const result=await post("/api/admin/risk-review/"+encodeURIComponent(b.dataset.riskHold)+"/hold",{});alert(result.message);loadRiskQueue();}catch(e){alert(e.message);}}));}catch(e){$("#awRiskRows").textContent=e.message;}}
async function loadHealth(){try{const r=await fetch("/api/health");const d=await r.json();$("#awHealth").textContent=(d.databaseConnected?"Database connected":"Database unavailable")+" · "+(d.ok?"Service healthy":"Service issue")+" · "+esc(d.time||"");}catch(e){$("#awHealth").textContent="Health check unavailable: "+e.message;}}
async function loadAudit(){try{const d=await get("/api/admin/audit");$("#awAudit").innerHTML=d.events.length?'<table class="aw-table"><thead><tr><th>Time</th><th>Administrator</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>'+d.events.map(x=>'<tr><td>'+esc(x.created_at)+'</td><td>'+esc(x.admin_name||"System")+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.target_type)+'</td><td>'+esc(JSON.stringify(x.details))+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No audit events.</p>';}catch(e){$("#awAudit").textContent=e.message;}}
async function refreshActiveView(){const a=$("#admin");if(awRefreshBusy||document.visibilityState==="hidden"||!a||a.hidden)return;awRefreshBusy=true;try{if(activeAwView===0)await loadOverview();else if(activeAwView===3)await loadMembers();else if(activeAwView===5)await loadPayments();else if(activeAwView===6)await loadReports();else if(activeAwView===7){await Promise.all([loadTickets(),loadAudit(),loadHealth()]);}else if(activeAwView===8)await loadSocial();else if(activeAwView===9)await loadFinanceOps();else if(activeAwView===10)await loadRiskQueue();else if(activeAwView===11)await loadAdvertiserRequests();else if(activeAwView===12)await loadPublisherApplications();else if(activeAwView===13)await loadAdvertiserCampaigns();else if(activeAwView===14)await loadNetworkOps();const status=$("#awRefreshStatus");if(status)status.textContent="Last checked "+new Date().toLocaleTimeString("en-KE")+" · automatic refresh every 30 seconds";}finally{awRefreshBusy=false;}}
setInterval(refreshActiveView,30000);
const observe=()=>{const a=$("#admin");if(!a)return;const ob=new MutationObserver(()=>{if(!a.hidden){mount();ob.disconnect();}});ob.observe(a,{attributes:true,attributeFilter:["hidden"]});if(!a.hidden)mount();};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",observe);else observe();
})();

(function(){
 const responsive=document.createElement("style");
 responsive.textContent=`
 #admin{min-width:0;max-width:100%;overflow-x:clip}
 #admin .aw-nav{max-width:100%;overflow-x:auto;overflow-y:hidden;flex-wrap:nowrap;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scroll-snap-type:x proximity}
 #admin .aw-nav button{flex:0 0 auto;min-height:40px;white-space:nowrap;scroll-snap-align:start}
 #admin .aw-nav button:focus-visible,#admin :where(button,input,select,textarea,a):focus-visible{outline:3px solid #d48a42;outline-offset:2px}
 #admin .aw-panel{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
 #admin .aw-panel .aw-table{min-width:620px}
 #admin .aw-panel :where(input,select,textarea){box-sizing:border-box;max-width:100%;min-width:0}
 #admin .aw-tools{align-items:center}
 #admin .aw-tools input,#admin .aw-tools select{min-width:0}
 #admin .aw-kpi{min-width:0;overflow-wrap:anywhere}
 #admin .aw-kpi strong{font-size:clamp(18px,3vw,23px);overflow-wrap:anywhere}
 #admin .aw-chart{max-width:100%}
 @media(max-width:700px){
  #admin .aw-nav{gap:6px;padding:10px}
  #admin .aw-nav button{padding:9px 10px;font-size:12px}
  #admin .aw-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  #admin .aw-panel{padding-left:0;padding-right:0}
  #admin .aw-tools{display:grid;grid-template-columns:minmax(0,1fr)}
  #admin .aw-tools input,#admin .aw-tools select{width:100%;max-width:none}
 }
 @media(max-width:380px){#admin .aw-kpis{grid-template-columns:1fr}}
 `;
 document.head.appendChild(responsive);
})();
