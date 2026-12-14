(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cash=n=>"KSh "+Number(n||0).toLocaleString("en-KE");
let current="overview";
const css=`
.wh-shell{margin:24px 0 0;border:1px solid #26384d;border-radius:22px;background:#0b1523;overflow:hidden;color:#f5f7fb}
.wh-head{padding:22px 22px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.wh-head h2{margin:0;font-size:23px}.wh-head p{margin:4px 0 0;color:#9aabc0;font-size:13px}
.wh-nav{display:flex;gap:7px;overflow:auto;padding:0 16px 14px;border-bottom:1px solid #26384d}
.wh-nav button{white-space:nowrap;background:#142338;color:#b9c8d9;border:1px solid #2b4058;border-radius:12px;padding:10px 14px;font-weight:700}
.wh-nav button.active{background:#d7ad68;color:#101722;border-color:#d7ad68}
.wh-content{padding:18px}.wh-page{display:none}.wh-page.active{display:block}
.wh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.wh-stat,.wh-card{background:#111f30;border:1px solid #293d53;border-radius:15px;padding:16px;min-width:0}
.wh-stat small,.wh-muted{color:#9aabc0}.wh-stat strong{display:block;font-size:24px;margin-top:6px;overflow-wrap:anywhere}
.wh-card{margin:12px 0}.wh-card h3{margin:0 0 8px;font-size:16px}.wh-card p{color:#b5c3d3;margin:6px 0}
.wh-row{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}
.wh-form{display:grid;gap:10px;max-width:650px}.wh-form label{font-size:13px;color:#c4d0df;font-weight:700}
.wh-form input,.wh-form textarea,.wh-form select{width:100%;padding:12px;border:1px solid #344860;border-radius:10px;background:#081321;color:#fff;font:inherit}
.wh-form textarea{min-height:90px}.wh-form button,.wh-action{background:#d7ad68;color:#111722;border:0;border-radius:10px;padding:11px 15px;font-weight:800;cursor:pointer}
.wh-secondary{background:#1b2b40!important;color:#e5edf6!important;border:1px solid #344860!important}
.wh-table{width:100%;border-collapse:collapse;font-size:13px}.wh-table th,.wh-table td{text-align:left;padding:10px;border-bottom:1px solid #293d53;vertical-align:top}
.wh-pill{font-size:11px;padding:4px 8px;border-radius:20px;background:#1c3046;color:#b8cce0}
.wh-empty{padding:22px;border:1px dashed #3a5068;border-radius:14px;color:#9aabc0;text-align:center}
@media(max-width:700px){.wh-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.wh-content{padding:13px}.wh-head{padding:18px}.wh-stat strong{font-size:19px}.wh-table{font-size:12px}}
`;
function mount(){
 const area=$("#memberArea");if(!area||$("#whShell"))return;
 const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
 const theme=document.createElement("link");theme.rel="stylesheet";theme.href="/workspace-theme.css";document.head.appendChild(theme);
 const shell=document.createElement("section");shell.id="whShell";shell.className="wh-shell";
 shell.innerHTML=`<div class="wh-head"><div><h2>Member workspace</h2><p>Track your tasks, earnings, updates and account.</p></div><span class="wh-pill">WORKHUB · KENYA</span></div>
 <nav class="wh-nav" aria-label="Member navigation">
 <button data-wh="overview" class="active">Home</button><button data-wh="tasks">Tasks</button><button data-wh="wallet">Wallet</button><button data-wh="work">My work</button><button data-wh="updates">Updates</button><button data-wh="profile">Profile</button><button data-wh="support">Help & support</button>
 </nav><div class="wh-content">
 <section class="wh-page active" id="wh-overview"><div class="wh-grid" id="whStats"></div><div class="wh-card"><h3>Recent account activity</h3><div id="whActivity"></div></div><div class="wh-card"><h3>Your daily participation limit</h3><p>Up to 10 task participations per Kenya calendar day. Rewards are credited only after a submission is approved.</p><div id="whLimit" class="wh-muted"></div></div></section>
 <section class="wh-page" id="wh-tasks"><div class="wh-card"><h3>Task marketplace</h3><p>Browse the live tasks already available in the task list below. Check the fee, resources, deliverable and acceptance criteria before joining.</p><input id="whTaskSearch" placeholder="Search tasks by title, department or skill" style="width:100%;padding:12px;border-radius:10px;background:#081321;color:white;border:1px solid #344860"><div style="margin-top:12px" id="whTaskCount"></div></div></section>
 <section class="wh-page" id="wh-wallet"><div class="wh-card"><h3>Wallet and transaction records</h3><p>Service credits and approved task earnings are tracked separately. Deposits and withdrawals remain subject to WORKHUB payment activation.</p><button class="wh-action" id="whStatement">Download account statement (CSV)</button></div></section>
 <section class="wh-page" id="wh-work"><div class="wh-card"><h3>My work and submission history</h3><p>See active assignments, submissions, review outcomes and feedback in the task workspace below.</p></div></section>
 <section class="wh-page" id="wh-updates"><div class="wh-card"><h3>Notifications</h3><div id="whNotifications"></div></div><div class="wh-card"><h3>WORKHUB announcements</h3><div id="whAnnouncements"></div></div></section>
 <section class="wh-page" id="wh-profile"><div class="wh-card"><h3>Personal profile</h3><div id="whProfile"></div></div><div class="wh-card"><h3>Security</h3><form id="whPassword" class="wh-form"><label>Current password<input name="currentPassword" type="password" required></label><label>New password<input name="newPassword" type="password" minlength="10" required></label><button>Change password</button><p id="whPasswordMsg" class="wh-muted"></p></form></div><div class="wh-card"><h3>Refer a friend</h3><div id="whReferral"></div></div></section>
 <section class="wh-page" id="wh-support"><div class="wh-card"><h3>Contact support</h3><form id="whTicket" class="wh-form"><label>Subject<input name="subject" minlength="5" maxlength="120" required></label><label>Category<select name="category"><option value="account">Account</option><option value="tasks">Tasks and submissions</option><option value="wallet">Wallet and payments</option><option value="technical">Technical issue</option><option value="general">General</option></select></label><label>Describe the issue<textarea name="message" minlength="15" maxlength="4000" required></textarea></label><button>Create support ticket</button><p id="whTicketMsg" class="wh-muted"></p></form></div><div class="wh-card"><h3>Your support tickets</h3><div id="whTickets"></div></div></section>
 </div>`;
 area.appendChild(shell);
 const legacy=area.querySelector(".panel");
 if(legacy){
  legacy.querySelector(".tabs")?.remove();
  const taskPane=area.querySelector("#tabTasks"),walletPane=area.querySelector("#tabWallet"),historyPane=area.querySelector("#tabHistory");
  const activeList=area.querySelector("#activeTaskList"),activeHeading=activeList?.previousElementSibling;
  if(activeHeading&&activeList){$("#wh-work").append(activeHeading,activeList);}
  if(taskPane)$("#wh-tasks").append(taskPane);
  if(walletPane)$("#wh-wallet").append(walletPane);
  if(historyPane)$("#wh-work").append(historyPane);
  legacy.remove();
  const oldStats=area.querySelector(":scope > .grid");if(oldStats)oldStats.style.display="none";
 }
 shell.querySelectorAll("[data-wh]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.wh)));
 $("#whTaskSearch").addEventListener("input",filterTasks);
 $("#whStatement").addEventListener("click",downloadStatement);
 $("#whPassword").addEventListener("submit",changePassword);
 $("#whTicket").addEventListener("submit",createTicket);
}
function show(name){current=name;document.querySelectorAll("[data-wh]").forEach(b=>b.classList.toggle("active",b.dataset.wh===name));document.querySelectorAll(".wh-page").forEach(p=>p.classList.toggle("active",p.id==="wh-"+name));if(name==="overview")loadOverview();if(name==="updates")loadUpdates();if(name==="profile")loadProfile();if(name==="support")loadTickets();if(name==="wallet")window.loadWallet?.();if(name==="work")window.loadHistory?.();}
async function loadOverview(){if(!token)return;try{const [d,m]=await Promise.all([api("/api/my/overview"),api("/api/me")]);const x=d.stats||{};$("#whStats").innerHTML=[["Service balance",cash(m.user.service_balance)],["Available earnings",cash(m.user.earnings_balance)],["Pending earnings",cash(m.user.pending_earnings)],["Lifetime approved rewards",cash(x.lifetime_earned)],["Tasks joined",x.joined||0],["Approved submissions",x.approved||0]].map(([a,b])=>'<div class="wh-stat"><small>'+a+'</small><strong>'+b+'</strong></div>').join("");$("#whActivity").innerHTML=d.activity.length?d.activity.map(a=>'<p>'+esc(a.created_at)+' · '+esc(a.description||a.transaction_type)+' · '+cash((a.direction==="debit"?-1:1)*Number(a.amount))+' · '+esc(a.status)+'</p>').join(""):'<div class="wh-empty">Your account activity will appear here.</div>';$("#whLimit").textContent=m.limits.completedOrJoinedToday+" of 10 participations used today."; }catch(e){$("#whStats").textContent=e.message;}}
function filterTasks(){const q=$("#whTaskSearch").value.toLowerCase();let n=0;document.querySelectorAll("#taskList .task").forEach(el=>{const yes=el.textContent.toLowerCase().includes(q);el.style.display=yes?"":"none";if(yes)n++;});$("#whTaskCount").textContent=n+" task card(s) match your search."; }
async function loadUpdates(){try{const [n,a]=await Promise.all([api("/api/my/notifications"),api("/api/my/announcements")]);$("#whNotifications").innerHTML=n.notifications.length?n.notifications.map(x=>'<article class="wh-card"><div class="wh-row"><b>'+esc(x.title)+'</b><span class="wh-pill">'+(x.read_at?"Read":"New")+'</span></div><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small>'+(x.read_at?"":' <button class="wh-action wh-secondary" data-read="'+x.id+'">Mark read</button>')+'</article>').join(""):'<div class="wh-empty">No notifications yet.</div>';$("#whNotifications").querySelectorAll("[data-read]").forEach(b=>b.onclick=async()=>{await api("/api/my/notifications/"+b.dataset.read+"/read",{method:"POST",body:"{}"});loadUpdates();});$("#whAnnouncements").innerHTML=a.announcements.length?a.announcements.map(x=>'<article class="wh-card"><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small></article>').join(""):'<div class="wh-empty">There are no announcements at the moment.</div>';}catch(e){$("#whNotifications").textContent=e.message;}}
async function loadProfile(){try{const [p,r]=await Promise.all([api("/api/my/profile"),api("/api/my/referrals")]);const x=p.profile;$("#whProfile").innerHTML='<form id="whProfileForm" class="wh-form"><label>Full name<input name="name" value="'+esc(x.full_name)+'" required minlength="2" maxlength="80"></label><label>Email<input value="'+esc(x.email||"")+'" disabled></label><label>Phone<input value="'+esc(x.phone||"")+'" disabled></label><label>Member since<input value="'+esc(new Date(x.created_at).toLocaleDateString())+'" disabled></label><p class="wh-muted">Contact details are read-only until verification and secure change flows are available.</p><button>Save profile</button><p id="whProfileMsg" class="wh-muted"></p></form>';$("#whProfileForm").onsubmit=async e=>{e.preventDefault();try{const d=await api("/api/my/profile",{method:"PATCH",body:JSON.stringify({name:new FormData(e.target).get("name")})});$("#whProfileMsg").textContent=d.message;}catch(err){$("#whProfileMsg").textContent=err.message;}};$("#whReferral").innerHTML='<p>Your referral code</p><strong style="font-size:22px">'+esc(r.code||"Not available")+'</strong><p class="wh-muted">'+esc(r.notice)+'</p><button class="wh-action wh-secondary" id="whCopyRef">Copy referral code</button><div id="whRefList"></div>';$("#whCopyRef").onclick=()=>navigator.clipboard?.writeText(r.code||"");$("#whRefList").innerHTML=r.referrals.length?r.referrals.map(x=>'<p>'+esc(x.member_name)+' · '+esc(x.status)+'</p>').join(""):'<p class="wh-muted">No referred members recorded yet.</p>';}catch(e){$("#whProfile").textContent=e.message;}}
async function changePassword(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/my/password",{method:"POST",body:JSON.stringify(f)});$("#whPasswordMsg").textContent=d.message;e.target.reset();}catch(err){$("#whPasswordMsg").textContent=err.message;}}
async function createTicket(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/my/tickets",{method:"POST",body:JSON.stringify(f)});$("#whTicketMsg").textContent=d.message;e.target.reset();loadTickets();}catch(err){$("#whTicketMsg").textContent=err.message;}}
async function loadTickets(){try{const d=await api("/api/my/tickets");$("#whTickets").innerHTML=d.tickets.length?d.tickets.map(t=>'<article class="wh-card"><b>'+esc(t.subject)+'</b><span class="wh-pill">'+esc(t.status)+'</span><p class="wh-muted">'+esc(t.category)+' · '+esc(t.created_at)+'</p></article>').join(""):'<div class="wh-empty">You have not opened a support ticket.</div>';}catch(e){$("#whTickets").textContent=e.message;}}
async function downloadStatement(){try{const d=await api("/api/my/statements");const rows=[["Date","Type","Direction","Amount KES","Bucket","Status","Reference","Description","Balance after"],...d.transactions.map(x=>[x.created_at,x.transaction_type,x.direction,x.amount,x.bucket,x.status,x.reference,x.description,x.balance_after])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");const blob=new Blob([csv],{type:"text/csv"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="workhub-account-statement.csv";a.click();URL.revokeObjectURL(url);}catch(e){alert(e.message);}}
const old=window.loadWorkspace;
if(typeof old==="function"){window.loadWorkspace=async()=>{await old();mount();await loadOverview();};}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{mount();if(token)loadOverview();});else{mount();if(token)loadOverview();}
})();