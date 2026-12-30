(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cash=n=>"KSh "+Number(n||0).toLocaleString("en-KE");
let current="overview";
let focusDailyLoginOnLoad=false;
let activeNavigationTarget=null;
const workspacePages=new Set(["overview","wallet","tasks","work","membership","academy","updates","profile","settings","support","hub-iq","growth","social","providers","cv-builder","partner-opportunities","tracker","portfolio","interview-practice","cover-letter"]);
const publicAcademyCourseMap={ "digital-marketing":"digital-marketing",freelancing:"freelancing","graphic-design":"graphic-design","ai-tools":"ai-tools",communication:"communication-skills","online-business":"online-business","cv-writing":"cv-writing","social-media":"social-media-management" };
function workspaceRouteFromUrl(){const params=new URLSearchParams(window.location.search),route=params.get("workspace");if(route==="academy"){const requested=publicAcademyCourseMap[params.get("course")];if(requested)selectedAcademyCourseKey=requested;}return workspacePages.has(route)?route:"overview";}
function saveWorkspaceRoute(name,replace=false){if(!workspacePages.has(name))return;const url=new URL(window.location.href);if(url.searchParams.get("workspace")===name)return;url.searchParams.set("workspace",name);const method=replace?"replaceState":"pushState";history[method]({...history.state,workhubWorkspace:name},"",url.pathname+url.search+url.hash);}
const css=`
/* Academy practical-project checklist. */
.wh-academy-project-checklist{display:grid;gap:9px;margin:12px 0}.wh-academy-project-checklist label{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid #dce5ed;border-radius:10px;background:#fff;cursor:pointer}.wh-academy-project-checklist input{margin-top:3px;accent-color:#1d668c;flex:0 0 auto}.wh-academy-project-checklist input:checked+span{text-decoration:line-through;color:#64748b}.wh-academy-project-progress{height:8px;overflow:hidden;margin:14px 0 7px;border-radius:99px;background:#e7edf3}.wh-academy-project-progress span{display:block;width:0;height:100%;border-radius:inherit;background:#1d668c;transition:width .2s ease}.wh-academy-project-notes-label{display:block;margin:14px 0 6px;font-weight:700;color:#29445d}.wh-academy-project-checklist~textarea[data-project-notes]{box-sizing:border-box;width:100%;max-width:100%;padding:11px;border:1px solid #cbd7e4;border-radius:9px;font:inherit;resize:vertical}
/* Academy course progress indicator. */
.wh-academy-progress-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;font-size:14px}.wh-academy-progress-track{height:9px;overflow:hidden;border-radius:99px;background:#e7edf3}.wh-academy-progress-track span{display:block;height:100%;border-radius:inherit;background:#1d668c;transition:width .2s ease}
/* Academy assessment review: make answer feedback easy to scan. */
.wh-academy-assessment-review{margin-top:14px;padding:14px;border:1px solid #d5e0e9;border-radius:12px;background:#f7fafc}.wh-academy-review-item{padding:10px 0;border-top:1px solid #e0e8ef}.wh-academy-review-item p{margin:5px 0;font-size:13px}.wh-academy-review-item p:first-of-type{font-weight:750;color:#315d77}


/* Digital portfolio builder: clear editor and preview hierarchy across devices. */
.wh-portfolio-form{display:grid;gap:12px}.wh-portfolio-form>label,.wh-portfolio-project label{display:grid;gap:6px;color:#36516b;font-weight:700;font-size:13px}.wh-portfolio-form input,.wh-portfolio-form textarea,.wh-portfolio-project input,.wh-portfolio-project textarea{box-sizing:border-box;width:100%;min-width:0;padding:10px 12px;border:1px solid #cbd7e4;border-radius:9px;background:#fff;color:#1d334b;font:inherit}.wh-portfolio-projects{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.wh-portfolio-project{display:grid;gap:9px;padding:14px;border:1px solid #dce5ed;border-radius:12px;background:#f8fafc;min-width:0}.wh-portfolio-actions{display:flex;gap:9px;flex-wrap:wrap}.wh-portfolio-preview{min-width:0}.wh-portfolio-public{max-width:850px;margin:auto;padding:22px;border:1px solid #dce5ed;border-radius:14px;background:#fff;color:#20364d;overflow-wrap:anywhere}.wh-portfolio-public h2{margin:4px 0;color:#123b5a}.wh-portfolio-public h3{color:#315b78}.wh-portfolio-public article{padding:12px 0;border-top:1px solid #e3eaf0}.wh-portfolio-public a{color:#145f8a;font-weight:700}.wh-portfolio-tags{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}.wh-portfolio-tags span{padding:5px 10px;border-radius:99px;background:#edf4f8;color:#28536f;font-size:12px;font-weight:700}@media(max-width:640px){.wh-portfolio-projects{grid-template-columns:1fr}.wh-portfolio-public{padding:15px}}
/* Private opportunity tracker: responsive, readable application cards. */
.wh-tracker-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.wh-tracker-form label{display:grid;gap:6px;min-width:0;font-weight:700;color:#36516b}.wh-tracker-form label:nth-child(3),.wh-tracker-form label:nth-child(4),.wh-tracker-form label:nth-child(6){grid-column:1/-1}.wh-tracker-form input,.wh-tracker-form textarea,.wh-tracker-item select,.wh-tracker-item textarea{box-sizing:border-box;width:100%;min-width:0;border:1px solid #ccd8e4;border-radius:9px;padding:10px 12px;background:#fff;color:#20364d;font:inherit}.wh-tracker-item{margin:12px 0;padding:16px;border:1px solid #dce5ed;border-radius:13px;background:#fff;color:#23384e}.wh-tracker-item-main{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.wh-tracker-item h3{margin:0 0 4px;font-size:17px}.wh-tracker-item p{margin:0;color:#60748a}.wh-tracker-deadline{font-size:12px;font-weight:750;color:#365b7c}.wh-tracker-links{display:flex;gap:14px;flex-wrap:wrap;margin:12px 0}.wh-tracker-links a{color:#155b86;font-weight:700;font-size:13px}.wh-tracker-item label{display:block;margin:10px 0;color:#52677d;font-size:12px;font-weight:750}.wh-tracker-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}.wh-tracker-actions [role=status]{font-size:12px}.wh-tracker-status{max-width:260px}@media(max-width:640px){.wh-tracker-form{grid-template-columns:1fr}.wh-tracker-form label{grid-column:1/-1}.wh-tracker-item-main{display:block}.wh-tracker-deadline{display:inline-block;margin-top:8px}.wh-tracker-item{padding:13px}}
/* Member CV builder: responsive editor and print-friendly preview. */
.wh-cv-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}.wh-cv-layout>.wh-card{min-width:0}.wh-cv-layout .wh-form{display:grid;gap:11px}.wh-cv-layout .wh-form label{display:grid;gap:5px;color:#52667d;font-size:12px;font-weight:750}.wh-cv-layout .wh-form input,.wh-cv-layout .wh-form textarea{width:100%;min-width:0;box-sizing:border-box;padding:10px 11px;border:1px solid #cbd7e4;border-radius:9px;background:#fbfcfe;color:#172d46;font:inherit;font-size:14px}.wh-cv-layout .wh-form textarea{resize:vertical;min-height:76px}.wh-cv-actions{display:flex;gap:8px;flex-wrap:wrap}.wh-cv-actions button{min-height:40px}.wh-cv-preview-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.wh-cv-document{min-height:360px;padding:22px;border:1px solid #e0e7ef;border-radius:10px;background:#fff;color:#26394e;overflow-wrap:anywhere}.wh-cv-document h2{margin:0 0 5px;font-size:23px;color:#183653}.wh-cv-document .wh-cv-contact{margin:0 0 18px;color:#60748b;font-size:12px}.wh-cv-document section{margin-top:17px}.wh-cv-document section h3{margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #e0e7ef;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#365b7c}.wh-cv-document section p{margin:5px 0;font-size:13px;white-space:pre-wrap}@media(max-width:760px){.wh-cv-layout{grid-template-columns:minmax(0,1fr)}.wh-cv-document{min-height:240px}}
/* Keep the member workspace fixed to the device width: vertical scrolling only, no pinch zoom or sideways page drift. */
html,body{width:100%;max-width:100%;overflow-x:hidden!important;overscroll-behavior-x:none!important;touch-action:pan-y!important}
body.wh-authenticated,body.wh-authenticated #memberArea,body.wh-authenticated #whShell{max-width:100vw!important;overflow-x:hidden!important;}
body.wh-authenticated #whShell{box-sizing:border-box!important;}
/* Organized member menu with icon tiles and section labels. */
/* Force every member-navigation section and item into one vertical column. */
body.wh-authenticated #whShell nav#whNavigation.wh-nav-organized{
 display:flex!important;
 flex-direction:column!important;
 flex-wrap:nowrap!important;
 align-items:stretch!important;
 justify-content:flex-start!important;
 width:100%!important;
 max-width:100%!important;
 overflow-x:hidden!important;
 overflow-y:auto!important;
 white-space:normal!important;
}
body.wh-authenticated #whShell nav#whNavigation.wh-nav-organized>.wh-nav-group{
 display:flex!important;
 flex:0 0 auto!important;
 flex-direction:column!important;
 flex-wrap:nowrap!important;
 align-items:stretch!important;
 width:100%!important;
 min-width:0!important;
}
body.wh-authenticated #whShell nav#whNavigation.wh-nav-organized>.wh-nav-group>.wh-nav-heading{
 display:block!important;
 width:100%!important;
}
body.wh-authenticated #whShell nav#whNavigation.wh-nav-organized>.wh-nav-group>button,
body.wh-authenticated #whShell nav#whNavigation.wh-nav-organized>button{
 display:flex!important;
 flex:0 0 auto!important;
 flex-direction:row!important;
 flex-wrap:nowrap!important;
 justify-content:flex-start!important;
 width:100%!important;
 max-width:100%!important;
 box-sizing:border-box!important;
 white-space:normal!important;
}

body.wh-authenticated #whShell .wh-nav-organized{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:14px!important}
body.wh-authenticated #whShell .wh-nav-group{display:grid!important;gap:5px!important;padding:0 0 10px!important;border-bottom:1px solid #263b52!important}
body.wh-authenticated #whShell .wh-nav-group:last-of-type{border-bottom:0!important}
body.wh-authenticated #whShell .wh-nav-heading{padding:3px 11px 5px!important;color:#91a8c1!important;font-size:10px!important;font-weight:900!important;letter-spacing:1.25px!important}
body.wh-authenticated #whShell .wh-nav-group button{display:flex!important;gap:11px!important;align-items:center!important;min-height:42px!important;padding:7px 10px!important;border:1px solid transparent!important;border-radius:10px!important;background:transparent!important;color:#d9e4ef!important;font-size:13px!important;font-weight:750!important;text-align:left!important}
body.wh-authenticated #whShell .wh-nav-group button:hover{background:#172b42!important;border-color:#304b67!important}
body.wh-authenticated #whShell .wh-nav-group button.active{background:#e8f0fb!important;color:#1e4d8d!important;border-color:#c7d8ef!important}
body.wh-authenticated #whShell .wh-nav-icon{display:inline-grid!important;place-items:center!important;flex:0 0 28px!important;width:28px!important;height:28px!important;border-radius:9px!important;background:#1a3048!important;color:#f0c982!important;font-size:15px!important}
body.wh-authenticated #whShell .wh-nav-group button.active .wh-nav-icon{background:#dce9f8!important;color:#2457a6!important}

.wh-form fieldset{border:1px solid #dce6df;border-radius:12px;padding:12px;margin:8px 0}.wh-form legend{padding:0 5px}.wh-form fieldset label{display:flex;gap:8px;align-items:flex-start;font-weight:500}.wh-form fieldset input{width:auto;margin:3px 0 0}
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
.wh-header-membership{margin-left:auto;display:flex;align-items:center;gap:10px;min-width:0;padding:7px 11px;border:1px solid #354b64;border-radius:14px;background:linear-gradient(135deg,#172a40,#101d2e)}.wh-header-membership-main{display:grid;gap:3px;min-width:0}.wh-header-membership-meta{display:flex;gap:8px;align-items:center;flex-wrap:wrap;color:#aebed0;font-size:10px}.wh-header-membership .wh-level-badge{font-size:11px;padding:5px 9px}.wh-header-progress{width:96px;height:6px;border-radius:99px;background:#304158;overflow:hidden}.wh-header-progress span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#b58b4d,#f0cf91)}.wh-header-loading{font-size:11px;color:#aebed0}@media(max-width:600px){.wh-head{gap:8px!important}.wh-header-membership{order:3;width:100%;margin:0 0 0 50px;justify-content:space-between;padding:6px 9px}.wh-header-progress{width:72px}.wh-header-membership-meta{font-size:9px}}.wh-level-badge{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border:1px solid;border-radius:999px;font-size:12px;font-weight:850;white-space:nowrap}.wh-level-badge.starter{background:#243244;border-color:#60748c;color:#e4edf7}.wh-level-badge.bronze{background:#3b2a20;border-color:#a66b45;color:#f0c09a}.wh-level-badge.silver{background:#303943;border-color:#aeb9c5;color:#f0f4f8}.wh-level-badge.gold{background:#3c321d;border-color:#d7ad68;color:#ffe0a0}.wh-level-badge.elite{background:#252044;border-color:#a997ed;color:#ded5ff}.wh-rules-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.wh-rule-tier{padding:15px;border:1px solid #30445b;border-radius:15px;background:#101f31;display:grid;gap:9px;align-content:start}.wh-rule-tier.current{border-color:#d7ad68;box-shadow:inset 0 0 0 1px #d7ad68}.wh-rule-tier strong{font-size:18px}.wh-rule-tier small{color:#aab9ca}.wh-dashboard-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(220px,.8fr);gap:12px;margin-bottom:12px}.wh-dashboard-panel{padding:16px;border:1px solid #30445b;border-radius:15px;background:linear-gradient(145deg,#14263b,#0e1b2b)}.wh-dashboard-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.wh-dashboard-actions button{border-radius:10px;padding:9px 12px;font-weight:800}.wh-progress-track{height:9px;border-radius:99px;background:#29394d;overflow:hidden;margin:10px 0}.wh-progress-track span{display:block;height:100%;background:linear-gradient(90deg,#b58b4d,#f0cf91);border-radius:99px}
.wh-member-learning-tracker{margin:16px 0}.wh-learning-overall{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px}.wh-learning-overall strong{font-size:20px;color:var(--wh-blue-deep,#2457a6)}.wh-learning-overall>b{font-size:20px;color:var(--wh-blue-deep,#2457a6)}.wh-learning-course-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}.wh-learning-course-progress{border:1px solid #e2eaf3;background:#fbfcfe;border-radius:12px;padding:14px;min-width:0}.wh-learning-course-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.wh-learning-course-footer .wh-action{padding:7px 10px;font-size:12px}@media(max-width:680px){.wh-learning-course-list{grid-template-columns:1fr}.wh-learning-course-footer{align-items:flex-start}.wh-learning-course-footer .wh-action{margin-left:auto}}@media(max-width:700px){.wh-dashboard-top{grid-template-columns:1fr}.wh-rules-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}

.wh-opportunities{margin:18px 0 24px}
.wh-opportunities-head{display:flex;justify-content:space-between;align-items:end;gap:12px;margin:0 0 12px}
.wh-opportunities-head h3{margin:0;font-size:18px;letter-spacing:-.025em}
.wh-opportunities-head p{margin:4px 0 0;color:#91a6bd;font-size:12px}
.wh-opportunity-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.wh-opportunity{position:relative;display:flex;align-items:center;gap:12px;min-width:0;padding:14px;border:1px solid #2a4059;border-radius:15px;background:linear-gradient(145deg,#14243a,#101c2b)}
.wh-opportunity-icon{width:42px;height:42px;flex:0 0 42px;display:grid;place-items:center;border:1px solid #42546a;border-radius:12px;background:#1b2d43;color:#e5bd7e;font-size:19px}
.wh-opportunity-copy{min-width:0;flex:1}
.wh-opportunity-copy b{display:block;font-size:13px;color:#edf3fb}
.wh-opportunity-copy small{display:block;margin-top:3px;color:#91a6bd;font-size:11px;line-height:1.35}
.wh-opportunity-status{display:inline-flex;margin-top:7px;padding:3px 7px;border-radius:99px;border:1px solid #66543b;background:#342b20;color:#e5c58f;font-size:9px;font-weight:800;letter-spacing:.035em}
.wh-opportunity-status.live{border-color:#28634e;background:#183b36;color:#8de0bc}
@media(max-width:700px){.wh-opportunity-grid{gap:9px}.wh-opportunity{padding:11px;gap:9px}.wh-opportunity-icon{width:36px;height:36px;flex-basis:36px;font-size:16px}.wh-opportunity-copy b{font-size:12px}.wh-opportunity-copy small{font-size:10px}}

@media(max-width:700px){.wh-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.wh-content{padding:13px}.wh-head{padding:18px}.wh-stat strong{font-size:19px}.wh-table{font-size:12px}}


/* Home dashboard: bright, compact member-first layout */
/* Earth-led member promise hero: cinematic image, readable glass overlays, responsive layout. */
.wh-member-earth{position:relative;isolation:isolate;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;min-height:250px;margin:0 0 18px;padding:28px 26px;border:1px solid rgba(255,255,255,.22);border-radius:22px;overflow:hidden;color:#fff;background-image:linear-gradient(90deg,rgba(3,17,31,.88) 0%,rgba(5,24,41,.65) 52%,rgba(5,24,41,.18) 100%),linear-gradient(0deg,rgba(2,12,24,.42),transparent 65%),url('https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?auto=format&fit=crop&w=2200&q=90');background-size:cover;background-position:50% 43%;box-shadow:0 18px 44px rgba(8,25,44,.22);animation:whEarthDrift 34s ease-in-out infinite alternate}
.wh-member-earth:after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 78% 42%,rgba(94,190,213,.18),transparent 38%),linear-gradient(115deg,transparent 38%,rgba(255,255,255,.08) 58%,transparent 76%)}
.wh-member-earth-copy{max-width:640px;min-width:0}.wh-member-earth-kicker{display:inline-flex;align-items:center;gap:8px;color:#b8eadb;font-size:10px;font-weight:900;letter-spacing:.17em;text-transform:uppercase}.wh-member-earth-kicker:before{content:"";width:20px;height:1px;background:#8bd8c0}.wh-member-earth h2{margin:12px 0 8px;color:#fff!important;font-size:clamp(27px,4vw,42px);line-height:1.02;font-weight:950;letter-spacing:-.045em;text-shadow:0 3px 24px rgba(0,0,0,.35)}.wh-member-earth p{max-width:560px;margin:0;color:rgba(255,255,255,.88)!important;font-size:13px;line-height:1.65}.wh-member-earth-promise{flex:0 0 220px;padding:0;border:0;border-radius:0;background:transparent!important;backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:none;text-shadow:0 2px 18px rgba(0,0,0,.8)}.wh-member-earth-promise b{display:block;color:#fff;font-size:17px;letter-spacing:-.02em}.wh-member-earth-promise span{display:block;margin-top:6px;color:rgba(255,255,255,.8);font-size:11px;line-height:1.5}.wh-member-earth-pills{display:flex;gap:7px;flex-wrap:wrap;margin-top:15px}.wh-member-earth-pills span{padding:6px 9px;border:1px solid rgba(255,255,255,.24);border-radius:99px;background:rgba(255,255,255,.1);color:#f4fffb;font-size:10px;font-weight:800;backdrop-filter:blur(8px)}
@keyframes whEarthDrift{from{background-position:48% 42%}to{background-position:53% 47%}}
@media(max-width:650px){.wh-member-earth{display:block;min-height:260px;padding:22px 18px;background-position:58% center;border-radius:17px}.wh-member-earth h2{font-size:31px}.wh-member-earth-promise{margin-top:17px;max-width:290px;padding:0;background:transparent!important;border:0;box-shadow:none}.wh-member-earth-promise b{font-size:15px}.wh-member-earth-pills{gap:6px}.wh-member-earth-pills span{font-size:9px;padding:5px 8px}}
@media(prefers-reduced-motion:reduce){.wh-member-earth{animation:none}}
.wh-home-welcome{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:4px 2px 17px;flex-wrap:wrap}.wh-home-welcome h2{margin:5px 0 4px;color:#172b45;font-size:clamp(20px,3vw,27px);font-weight:900;letter-spacing:-.035em}.wh-home-welcome p{margin:0;color:#53677f;font-size:13px;font-weight:600}.wh-home-status{display:inline-flex;align-items:center;gap:7px;padding:7px 10px;border:1px solid #cce9dc;border-radius:99px;background:#effaf4;color:#24734d;font-size:11px;font-weight:850}.wh-home-status i{width:7px;height:7px;border-radius:50%;background:#22a568}.wh-home-balances{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:20px}.wh-home-balance{display:grid;gap:6px;min-width:0;padding:16px;border:1px solid #dce5ef;border-radius:15px;background:#fff;box-shadow:0 7px 22px rgba(24,48,78,.05)}.wh-home-balance.available{border-top:3px solid #2457a6}.wh-home-balance.pending{border-top:3px solid #0b8588}.wh-home-balance span{font-size:12px;color:#53677f;font-weight:850}.wh-home-balance strong{font-size:clamp(20px,3vw,27px);color:#172b45;font-weight:900;overflow-wrap:anywhere}.wh-home-balance small{font-size:11px;color:#718198;font-weight:600}.wh-home-section-head{display:flex;align-items:end;justify-content:space-between;gap:10px;margin:0 0 10px}.wh-home-section-head h3{margin:3px 0 0;color:#172b45;font-size:17px;font-weight:900}.wh-home-link{background:transparent!important;border:0!important;box-shadow:none!important;color:#2457a6!important;padding:5px 0!important;min-height:30px!important;font-size:11px;font-weight:850}.wh-home-stats{grid-template-columns:repeat(3,minmax(0,1fr))!important;margin-bottom:16px}.wh-home-stats .wh-stat{padding:13px 15px}.wh-home-stats .wh-stat strong{font-size:clamp(18px,2.5vw,23px)}.wh-home-opportunity{display:flex;justify-content:space-between;align-items:center;gap:15px;padding:19px;margin:0 0 17px;border:1px solid #d5e2f1;border-radius:17px;background:linear-gradient(115deg,#edf4ff,#f1fbf9)}.wh-home-opportunity-copy{min-width:0}.wh-home-opportunity h3{margin:5px 0;color:#173b70;font-size:19px;font-weight:900}.wh-home-opportunity p{max-width:610px;margin:0;color:#53677f;font-size:12px;line-height:1.55;font-weight:600}.wh-home-opportunity-mark{display:grid;place-items:center;flex:0 0 58px;width:58px;height:58px;border-radius:17px;background:#2457a6;color:#fff;font-size:31px;font-weight:900}.wh-home-lower{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(230px,.8fr);gap:12px}.wh-home-lower .wh-card{margin:0 0 14px}.wh-home-membership-line{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}.wh-home-membership-line p{margin:8px 0 0;font-size:11px;color:#53677f}.wh-home-membership-line>strong{font-size:14px;color:#172b45;text-align:right}.wh-home-membership-line>strong small{display:block;color:#718198;font-size:10px;font-weight:600}.wh-home-next{color:#53677f;font-size:11px;font-weight:700}.wh-home-quick{display:grid;align-content:start;gap:7px}.wh-home-quick h3{margin:0 0 5px}.wh-home-quick button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:38px;padding:8px 10px;border:1px solid #e0e8f1;border-radius:9px;background:#f8faff!important;color:#314a67!important;box-shadow:none!important;text-align:left;font-size:12px;font-weight:800}.wh-home-quick button b{color:#2457a6;font-size:16px}.wh-home-membership .wh-level-badge{color:#23466f!important}.wh-home-membership .wh-progress-track{margin:13px 0 7px;background:#e5edf5}.wh-home-membership .wh-progress-track span{background:linear-gradient(90deg,#0b8588,#2457a6)}
@media(max-width:700px){.wh-home-balances{gap:8px}.wh-home-balance{padding:12px}.wh-home-balance span{font-size:10px}.wh-home-balance small{font-size:9px}.wh-home-stats{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:7px}.wh-home-stats .wh-stat{padding:10px 8px}.wh-home-stats .wh-stat small{font-size:10px}.wh-home-stats .wh-stat strong{font-size:16px}.wh-home-lower{grid-template-columns:1fr}.wh-home-opportunity{padding:14px}.wh-home-opportunity-mark{flex-basis:43px;width:43px;height:43px;font-size:23px}.wh-home-opportunity h3{font-size:17px}.wh-home-status{font-size:10px}}
/* Paid membership packages */
.wh-membership-current{padding:14px;border:1px solid #dce5ef;border-radius:13px;background:#f8faff}
.wh-membership-active{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;color:#314a67;font-size:12px}
.wh-membership-active b{color:#087f83;font-size:16px}
.wh-membership-plans{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:14px}
.wh-membership-plan{display:flex;flex-direction:column;gap:9px;min-width:0;padding:14px;border:1px solid #dce5ef;border-radius:14px;background:#fff}
.wh-membership-plan.recommended{border:2px solid #0b8588;background:linear-gradient(160deg,#f0fbfa,#fff)}
.wh-membership-plan h3{margin:0;font-size:15px}
.wh-membership-price{color:#172b45;font-size:22px;font-weight:900}
.wh-membership-price small{font-size:10px;color:#718198;font-weight:700}
.wh-membership-plan p{font-size:11px;line-height:1.45}
.wh-membership-plan ul{padding-left:17px;margin:0;color:#53677f;font-size:11px;line-height:1.7}
.wh-membership-plan button{margin-top:auto;opacity:.65;cursor:not-allowed}
@media(max-width:900px){.wh-membership-plans{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){.wh-membership-plans{grid-template-columns:1fr}.wh-membership-active{align-items:flex-start;flex-direction:column}}
/* Bright professional member workspace and compact wallet */
.wh-shell{background:#f4f7fb!important;color:#172b45!important;border:1px solid #dce5ef!important;box-shadow:0 12px 34px rgba(24,48,78,.08)!important}
.wh-head{background:linear-gradient(110deg,#ffffff,#f0f5fb)!important;border-bottom:1px solid #dce5ef!important}
.wh-head h2{color:#172b45!important;font-weight:850!important}
.wh-head p{color:#53677f!important;font-weight:600!important}
.wh-head .wh-menu-toggle{background:#eef3fa!important;color:#2457a6!important;border-color:#d3dfed!important}
.wh-nav{background:#fff!important;border-color:#dce5ef!important}
.wh-nav button{background:#f1f5fa!important;color:#314a67!important;border:1px solid #dce5ef!important;font-weight:800!important}
.wh-nav button.active{background:#2457a6!important;color:#fff!important;border-color:#2457a6!important}
.wh-content{background:#f4f7fb!important}
.wh-stat,.wh-card,.wh-opportunity,.wh-chart,.wh-wallet-panel{background:#fff!important;color:#172b45!important;border:1px solid #dce5ef!important;box-shadow:0 7px 22px rgba(24,48,78,.06)!important}
.wh-card h3,.wh-wallet-panel h3,.wh-opportunities-head h3,.wh-opportunity-copy b{color:#172b45!important;font-weight:850!important}
.wh-card p,.wh-stat small,.wh-muted,.wh-opportunities-head p,.wh-opportunity-copy small{color:#53677f!important;font-weight:600!important}
.wh-stat strong,.wh-wallet-panel .stat b{color:#172b45!important;font-weight:850!important}
.wh-pill,.wh-opportunity-status{background:#edf3fb!important;border:1px solid #d4e0ef!important;color:#31557d!important;font-weight:800!important}
.wh-form label,.wh-wallet-panel form.task label{color:#314a67!important;font-weight:800!important}
.wh-form input,.wh-form textarea,.wh-form select,.wh-wallet-panel form.task input,#whTaskSearch{background:#fff!important;color:#172b45!important;border:1px solid #cbd8e7!important}
.wh-form button,.wh-action,.wh-opportunity-status.live{background:#2457a6!important;color:#fff!important;border:1px solid #2457a6!important;font-weight:850!important}
.wh-secondary{background:#eef3fa!important;color:#23466f!important;border:1px solid #d3dfed!important}
.wh-table th,.wh-table td{color:#314a67!important;border-color:#e0e7f0!important;font-weight:650!important}
.wh-empty{background:#f8faff!important;border-color:#d3dfed!important;color:#53677f!important}
.wh-wallet-panel{padding:14px!important}
.wh-wallet-panel>h2{display:none!important}
.wh-wallet-panel .wallet-balance-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;margin:0 0 14px!important}
.wh-wallet-panel .wallet-balance-grid>.stat{display:flex!important;flex-direction:column!important;justify-content:center!important;min-width:0!important;min-height:88px!important;padding:13px 15px!important;background:#f8faff!important;border:1px solid #dce5ef!important;border-radius:14px!important;box-shadow:none!important}
.wh-wallet-panel .wallet-balance-grid>.stat:first-child{border-top:3px solid #0b8588!important}
.wh-wallet-panel .wallet-balance-grid>.stat:last-child{border-top:3px solid #2457a6!important}
.wh-wallet-panel .wallet-balance-grid .stat small{color:#53677f!important;font-size:12px!important;font-weight:800!important}
.wh-wallet-panel .wallet-balance-grid .stat b{color:#172b45!important;font-size:clamp(17px,3vw,22px)!important;font-weight:900!important;line-height:1.25!important}
.wh-wallet-panel #withdrawForm{background:#fff!important;border:1px solid #dce5ef!important;border-radius:14px!important;box-shadow:none!important;padding:16px!important}
.wh-wallet-panel #withdrawForm h3{font-size:16px!important;color:#172b45!important;font-weight:850!important}
.wh-wallet-panel #withdrawMinimumText{display:none!important}
.wh-wallet-panel #ledger,.wh-wallet-panel #paymentHistory{color:#53677f!important;font-weight:600!important}
.wh-wallet-panel #ledger p,.wh-wallet-panel #paymentHistory p{background:#f8faff!important;border:1px solid #e1e8f1!important;border-radius:10px!important;padding:10px 12px!important;color:#314a67!important}
.wh-wallet-membership{background:#edf3fb!important;border:1px solid #d6e2f0!important;border-radius:14px!important;padding:12px 14px!important;color:#172b45!important}
.wh-wallet-membership .wh-level-badge{font-weight:850!important}
.wh-wallet-membership .wh-header-membership-meta{color:#53677f!important;font-weight:700!important}
.wh-header-progress{background:#d8e3ef!important}
.wh-header-progress span{background:linear-gradient(90deg,#07868a,#2457a6)!important}
.wh-level-badge.starter,.wh-level-badge.bronze,.wh-level-badge.silver,.wh-level-badge.gold,.wh-level-badge.elite{background:#fff!important;border-color:#cbd8e7!important;color:#23466f!important}
.wh-rule-tier,.wh-dashboard-panel{background:#fff!important;border:1px solid #dce5ef!important;color:#172b45!important}
.wh-rule-tier.current{border-color:#2457a6!important;box-shadow:inset 0 0 0 1px #2457a6!important}
.wh-rule-tier strong{color:#172b45!important;font-weight:850!important}
.wh-rule-tier small{color:#53677f!important;font-weight:700!important}
.wh-dashboard-panel .wh-kicker,.wh-kicker{color:#087f83!important;font-weight:850!important}
.wh-opportunity{background:#fff!important}
.wh-opportunity-icon{background:#edf3fb!important;color:#2457a6!important;border-color:#d4e0ef!important}
.wh-opportunity-copy b{color:#172b45!important}
.wh-chart-head,.wh-chart-legend{color:#53677f!important}
.wh-chart svg text{fill:#53677f!important}
.wh-chart svg line{stroke:#dce5ef!important}
@media(max-width:600px){
 .wh-wallet-panel .wallet-balance-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
 .wh-wallet-panel .wallet-balance-grid>.stat{min-height:82px!important;padding:10px!important}
 .wh-wallet-panel .wallet-balance-grid .stat small{font-size:10px!important}
 .wh-wallet-panel .wallet-balance-grid .stat b{font-size:16px!important}
}


/* Profile is a full-width destination, not a split side panel. */
body.wh-authenticated main.wrap>#memberArea>#whShell #wh-profile{
 display:grid!important;
 grid-template-columns:minmax(0,1fr)!important;
 width:100%!important;
 max-width:none!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell #wh-profile>.wh-card{
 grid-column:1/-1!important;
 width:100%!important;
 max-width:none!important;
 min-width:0!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell #wh-profile>.wh-card:first-child{
 grid-row:auto!important;
}


/* Natural document scrolling: header, page title and page content move together. */
body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
 display:grid!important;
 grid-template-columns:minmax(190px,220px) minmax(0,1fr)!important;
 grid-template-rows:auto auto!important;
 grid-template-areas:"head head" "nav content"!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
 grid-area:head!important;
 display:flex!important;
 position:relative!important;
 top:auto!important;
 min-height:64px!important;
 height:auto!important;
 padding:8px 16px!important;
 margin:0!important;
 overflow:visible!important;
 align-items:center!important;
 justify-content:space-between!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head .wh-brand-block{
 display:flex!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
 grid-area:content!important;
 min-height:0!important;
 height:auto!important;
 overflow:visible!important;
 padding-top:16px!important;
}
@media(max-width:760px){
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
  grid-template-columns:minmax(0,1fr)!important;
  grid-template-rows:auto auto!important;
  grid-template-areas:"head" "content"!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
  display:flex!important;
  position:relative!important;
  top:auto!important;
  min-height:60px!important;
  height:auto!important;
  padding:7px 10px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head .wh-brand-block{
  display:flex!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
  grid-area:content!important;
  height:auto!important;
  overflow:visible!important;
  padding:11px 10px max(16px,env(safe-area-inset-bottom))!important;
 }
}


/* Professional withdrawal centre */
.wh-wallet-page-intro{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin:0 0 16px;padding:19px;border:1px solid #d8e4f1;border-radius:17px;background:linear-gradient(120deg,#edf4ff,#f5fbff)}
.wh-wallet-page-intro h2{margin:4px 0 6px;color:#173452;font-size:22px;font-weight:900;letter-spacing:-.03em}
.wh-wallet-page-intro p{margin:0;color:#5b7088;font-size:12px;line-height:1.55}
.wh-wallet-page-tag{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border:1px solid #cfe0f1;border-radius:99px;background:#fff;color:#2457a6;font-size:10px;font-weight:900}
.wh-wallet-page-tag:before{content:"";width:7px;height:7px;border-radius:50%;background:#168a69}
.wh-wallet-guide{grid-template-columns:repeat(3,minmax(0,1fr))!important}
.wh-wallet-panel{display:grid!important;gap:14px!important;padding:0!important;background:transparent!important}
.wh-wallet-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 14px}
.wh-wallet-actions button{min-height:48px;border-radius:12px;font-weight:900}
.wh-wallet-actions button[aria-expanded=true]{outline:2px solid #2457a6;outline-offset:2px}
@media(max-width:520px){.wh-wallet-actions{grid-template-columns:minmax(0,1fr)}}
.wh-wallet-panel .wallet-balance-grid{grid-template-columns:minmax(0,1fr)!important;margin:0!important}
.wh-wallet-panel .wallet-balance-grid>.stat:first-child{display:none!important}
.wh-wallet-panel .wallet-balance-grid>.stat:last-child{min-height:112px!important;padding:18px!important;background:linear-gradient(125deg,#173d70,#2457a6)!important;border:0!important;border-radius:17px!important;box-shadow:0 12px 25px rgba(36,87,166,.15)!important}
.wh-wallet-panel .wallet-balance-grid>.stat:last-child small,.wh-wallet-panel .wallet-balance-grid>.stat:last-child b{color:#fff!important}
.wh-wallet-panel .wallet-balance-grid>.stat:last-child small{font-size:12px!important;opacity:.86}
.wh-wallet-panel .wallet-balance-grid>.stat:last-child b{font-size:clamp(27px,5vw,34px)!important;margin-top:8px}
.wh-payout-methods,.wh-wallet-panel #withdrawForm,.wh-wallet-history-card{display:block!important;width:100%!important;max-width:none!important;margin:0!important;padding:17px!important;border:1px solid #dce5ef!important;border-radius:16px!important;background:#fff!important;box-shadow:0 7px 22px rgba(24,48,78,.045)!important;box-sizing:border-box!important}
.wh-payout-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.wh-payout-heading h3,.wh-wallet-panel #withdrawForm h3{margin:0 0 5px!important;color:#173452!important;font-size:17px!important;font-weight:900!important}
.wh-payout-heading p{margin:0;color:#60748a;font-size:12px;line-height:1.5}
.wh-payout-status{display:inline-flex;align-items:center;gap:5px;padding:6px 9px;border-radius:99px;background:#eaf7f1;color:#17724f;font-size:10px;font-weight:900}
.wh-payout-list{display:grid;gap:9px;margin:12px 0}
.wh-payout-item{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:13px;border:1px solid #e0e8f1;border-radius:13px;background:#fbfcfe}
.wh-payout-item-main{display:flex;align-items:center;gap:11px;min-width:0}
.wh-payout-icon{display:grid;place-items:center;flex:0 0 39px;width:39px;height:39px;border-radius:12px;background:#edf3fb;color:#2457a6;font-size:17px;font-weight:900}
.wh-payout-item-copy{min-width:0}
.wh-payout-item-copy b{display:block;color:#203b59;font-size:13px;font-weight:900}
.wh-payout-item-copy small{display:block;margin-top:3px;color:#687d93;font-size:11px;overflow-wrap:anywhere}
.wh-payout-item-actions{display:flex;gap:6px;flex-wrap:wrap}
.wh-payout-item-actions button{padding:7px 9px!important;font-size:10px!important}
.wh-payout-default{display:inline-flex;margin-top:5px;padding:3px 7px;border-radius:99px;background:#eaf7f1;color:#17724f;font-size:9px;font-weight:900}
.wh-payout-coming{display:inline-flex;margin-top:5px;padding:3px 7px;border-radius:99px;background:#f1f4f8;color:#64758a;font-size:9px;font-weight:900}
.wh-payout-editor{margin-top:14px;padding:15px;border:1px solid #e0e8f1;border-radius:14px;background:#f7f9fc}
.wh-payout-editor h4{margin:0 0 12px;color:#203b59;font-size:14px;font-weight:900}
.wh-payout-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
.wh-payout-fields label{display:grid;gap:6px;color:#425a74;font-size:11px;font-weight:850}
.wh-payout-fields input,.wh-payout-fields select{width:100%;min-width:0;padding:11px 12px;border:1px solid #cfdbe8;border-radius:10px;background:#fff;color:#173452;font:inherit;box-sizing:border-box}
.wh-payout-help{margin:10px 0 0;color:#64778d;font-size:11px;line-height:1.5}
.wh-payout-empty{padding:16px;border:1px dashed #ccd9e7;border-radius:12px;color:#687d93;text-align:center;font-size:12px}

.wh-wallet-panel #withdrawForm{display:grid!important;gap:14px!important;padding:20px!important;border:1px solid #d9e6f7!important;border-radius:20px!important;background:linear-gradient(135deg,#f0f7ff 0%,#fff4f8 36%,#f3fbf7 68%,#fff9e9 100%)!important;box-shadow:0 10px 28px rgba(63,99,155,.10)!important;color:#20364d!important}
.wh-withdraw-summary{display:grid;gap:13px;margin:0 0 3px;padding:17px;border:1px solid #d7e7fb;border-radius:15px;background:linear-gradient(115deg,#e5f2ff 0%,#f0eaff 48%,#e6fbf3 100%)}
.wh-withdraw-balance-label{display:block;color:#526783;font-size:11px;font-weight:850;letter-spacing:.045em;text-transform:uppercase}
.wh-withdraw-balance{display:block;margin-top:5px;color:#254d83;font-size:clamp(27px,4vw,34px);font-weight:900;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
.wh-withdraw-limits{display:flex;flex-wrap:wrap;gap:8px}
.wh-withdraw-limit{display:inline-flex;align-items:center;gap:5px;padding:7px 9px;border:1px solid #d8e5f4;border-radius:9px;background:linear-gradient(120deg,#fff,#f1f7ff);color:#52657a;font-size:10px;font-weight:750}
.wh-withdraw-limit strong{color:#203b59;font-weight:900}
.wh-wallet-panel #withdrawForm h3{margin:0!important;color:#172b45!important;font-size:18px!important}
.wh-wallet-panel #withdrawForm>p.muted{margin:0!important;color:#64748b!important;font-size:12px!important;line-height:1.55!important}
.wh-wallet-panel #withdrawForm label{display:grid!important;gap:7px!important;color:#34465d!important;font-size:11px!important;font-weight:850!important}
.wh-wallet-panel #withdrawForm input,.wh-wallet-panel #withdrawForm select{min-height:46px!important;padding:12px 13px!important;border:1px solid #cfd8e3!important;border-radius:10px!important;background:#fff!important;color:#172b45!important;font-size:14px!important;box-shadow:none!important}
.wh-wallet-panel #withdrawForm input:focus,.wh-wallet-panel #withdrawForm select:focus{outline:3px solid rgba(37,99,235,.12)!important;border-color:#5683c7!important}
.wh-wallet-panel #withdrawForm button[type=submit]{min-height:48px!important;border:0!important;border-radius:12px!important;background:linear-gradient(100deg,#3678d8 0%,#7959d6 52%,#159b83 100%)!important;color:#fff!important;font-size:13px!important;font-weight:900!important;box-shadow:0 7px 16px rgba(82,103,193,.22)!important}
.wh-wallet-panel #withdrawForm button[type=submit]:disabled{opacity:.45!important;box-shadow:none!important}
@media(max-width:520px){.wh-wallet-panel #withdrawForm{padding:15px!important}.wh-withdraw-summary{padding:14px!important}}

.wh-wallet-panel #withdrawForm h3{margin-bottom:0!important}
.wh-wallet-panel #withdrawForm label{display:grid!important;gap:6px!important;color:#425a74!important;font-size:11px!important;font-weight:850!important}
.wh-wallet-panel #withdrawForm input{min-height:44px!important;padding:11px 12px!important;border-radius:10px!important}
.wh-wallet-panel #withdrawForm #whPayToDefault{margin:0!important;padding:11px 12px!important;border:1px solid #cfe0f1!important;border-radius:11px!important;background:#f1f6fc!important;color:#2457a6!important;font-size:12px!important;font-weight:850!important}
.wh-wallet-panel #withdrawForm button[type=submit]{min-height:46px!important;border-radius:11px!important;font-size:13px!important}
.wh-wallet-panel #withdrawStatus{display:block!important;margin:0!important;padding:9px 0!important;font-size:12px!important}
.wh-wallet-history-card h3{margin:0 0 10px;color:#173452;font-size:15px;font-weight:900}
.wh-wallet-history-card #ledger p,.wh-wallet-history-card #paymentHistory p{margin:7px 0!important}
.wh-wallet-security-note{margin:0;padding:12px 14px;border:1px solid #dce7f1;border-radius:13px;background:#f7faff;color:#5c7188;font-size:11px;line-height:1.55}
@media(max-width:700px){.wh-wallet-guide{grid-template-columns:minmax(0,1fr)!important}.wh-payout-fields{grid-template-columns:minmax(0,1fr)}.wh-payout-item{align-items:flex-start}.wh-payout-item-actions{width:100%}.wh-payout-item-actions button{flex:1}.wh-wallet-page-intro{padding:15px}.wh-payout-methods,.wh-wallet-panel #withdrawForm,.wh-wallet-history-card{padding:14px!important}}

 /* Overview alone uses the default workspace state. Make the shell itself
    scroll so its account header and Overview content move together. */
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open){
  grid-template-rows:auto auto!important;
  height:100%!important;
  max-height:100%!important;
  overflow-x:hidden!important;
  overflow-y:auto!important;
  overscroll-behavior-y:contain!important;
  -webkit-overflow-scrolling:touch!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open)>.wh-head{
  position:relative!important;
  top:auto!important;
  align-self:stretch!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open)>.wh-content{
  height:auto!important;
  max-height:none!important;
  min-height:0!important;
  overflow:visible!important;
  overscroll-behavior:initial!important;
  -webkit-overflow-scrolling:auto!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open){
   grid-template-rows:auto auto auto!important;
   overflow-y:auto!important;
  }
 }

/* Remove vertical gaps between each navigation page heading and its content. */
body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{padding-top:0!important;}
body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page{margin:0!important;padding-top:0!important;}
body.wh-authenticated main.wrap>#memberArea>#whShell .wh-page-context{
 margin:0!important;padding:0!important;border:0!important;
}
body.wh-authenticated main.wrap>#memberArea>#whShell .wh-page-context+*{margin-top:0!important;}
@media(max-width:760px){
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{padding-top:0!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{padding-top:0!important;}
}




/* WORKHUB bright theme restoration: remove the previously added dark workspace surfaces. */
html,body,body.wh-authenticated,body.wh-authenticated #memberArea{background:#F3F6FA!important;color:#203247!important;color-scheme:light!important}
body.wh-authenticated #whShell,body.wh-authenticated .wh-shell{background:#fff!important;color:#203247!important;border:1px solid #dce5ec!important;box-shadow:0 14px 42px rgba(16,43,80,.08)!important}
body.wh-authenticated .wh-head{background:#fff!important;border-bottom:1px solid #e1e8ed!important}
body.wh-authenticated .wh-head h2,body.wh-authenticated .wh-card h3,body.wh-authenticated .wh-opportunity-copy b{color:#203247!important}
body.wh-authenticated .wh-head p,body.wh-authenticated .wh-card p,body.wh-authenticated .wh-muted,body.wh-authenticated .wh-stat small,body.wh-authenticated .wh-opportunity-copy small{color:#647789!important}
body.wh-authenticated .wh-nav{background:#f7f9fb!important;border-color:#e1e8ed!important}
body.wh-authenticated .wh-nav button,body.wh-authenticated .wh-nav-group button{background:#edf2f6!important;color:#40576b!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-nav button.active,body.wh-authenticated .wh-nav-group button.active{background:#102B50!important;color:#fff!important;border-color:#102B50!important}
body.wh-authenticated .wh-nav-group{border-color:#e1e8ed!important}
body.wh-authenticated .wh-nav-heading{color:#647789!important}
body.wh-authenticated .wh-nav-icon{background:#e8eff4!important;color:#102B50!important}
body.wh-authenticated .wh-nav-group button:hover{background:#eaf0f5!important;color:#102B50!important;border-color:#d6e2ea!important}
body.wh-authenticated .wh-content{background:#F3F6FA!important}
body.wh-authenticated .wh-stat,body.wh-authenticated .wh-card,body.wh-authenticated .wh-opportunity,body.wh-authenticated .wh-chart,body.wh-authenticated .wh-wallet-panel,body.wh-authenticated .wh-dashboard-panel,body.wh-authenticated .wh-rule-tier{background:#fff!important;color:#203247!important;border:1px solid #dce5ec!important;box-shadow:0 7px 22px rgba(16,43,80,.05)!important}
body.wh-authenticated .wh-stat strong,body.wh-authenticated .wh-kicker,body.wh-authenticated .wh-wallet-rules b{color:#102B50!important}
body.wh-authenticated .wh-form label,body.wh-authenticated label{color:#40576b!important}
body.wh-authenticated .wh-form input,body.wh-authenticated .wh-form textarea,body.wh-authenticated .wh-form select,body.wh-authenticated #whTaskSearch,body.wh-authenticated input,body.wh-authenticated textarea,body.wh-authenticated select{background:#fff!important;color:#203247!important;border-color:#cfdae3!important}
body.wh-authenticated .wh-form button,body.wh-authenticated .wh-action,body.wh-authenticated .wh-dashboard-actions button:not(.wh-secondary){background:#102B50!important;color:#fff!important;border-color:#102B50!important}
body.wh-authenticated .wh-secondary{background:#edf3f7!important;color:#315775!important;border-color:#d6e2ea!important}
body.wh-authenticated .wh-pill,body.wh-authenticated .wh-opportunity-status{background:#edf3f7!important;color:#526a7b!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-opportunity-status.live{background:#edf5f3!important;color:#28704f!important;border-color:#d6e7e2!important}
body.wh-authenticated .wh-empty{background:#fff!important;color:#647789!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-table th{background:#edf3f7!important;color:#40576b!important}
body.wh-authenticated .wh-table td{background:#fff!important;color:#526875!important;border-color:#e2e9ed!important}
body.wh-authenticated .wh-wallet-intro,body.wh-authenticated #withdrawForm,body.wh-authenticated .wh-wallet-note{background:#fff!important;color:#40576b!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-progress-track,body.wh-authenticated .wh-header-progress{background:#e5ecef!important}
body.wh-authenticated .wh-progress-track span,body.wh-authenticated .wh-header-progress span{background:#F47735!important}
body.wh-authenticated .wh-header-membership{background:#fff!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-opportunity{background:#fff!important}
body.wh-authenticated .wh-opportunity-icon{background:#edf3f7!important;color:#102B50!important;border-color:#dce5ec!important}
body.wh-authenticated .wh-dashboard-panel{background:#fff!important}
body.wh-authenticated .wh-rule-tier.current{border-color:#F47735!important;box-shadow:inset 0 0 0 1px #F47735!important}
@media(max-width:760px){body.wh-authenticated .wh-nav{background:#fff!important;box-shadow:18px 0 50px rgba(14,25,37,.12)!important}body.wh-authenticated .wh-shell:after{background:rgba(16,43,80,.22)!important}}

`;
function mount(){
 const area=$("#memberArea");if(!area||$("#whShell"))return;
 const theme=document.createElement("link");theme.rel="stylesheet";theme.href="/workspace-theme.css?v=20261219-section-spacing-final";document.head.appendChild(theme);
 const brand=document.createElement("link");brand.rel="stylesheet";brand.href="/brand-system.css?v=20261219-section-spacing-final";document.head.appendChild(brand);
 // Keep the member-app layout rules after both shared stylesheets so older
 // mobile-menu and viewport rules cannot hide or collapse the active page.
 const st=document.createElement("style");
 st.textContent=css+`
 body.wh-authenticated{width:100%!important;height:100dvh!important;min-height:100dvh!important;max-height:100dvh!important;margin:0!important;overflow:hidden!important}
 body.wh-authenticated>header,body.wh-authenticated main.wrap>.hero,body.wh-authenticated main.wrap>.grid,body.wh-authenticated main.wrap>#authPanel,body.wh-authenticated main.wrap>.section:not(#memberArea),body.wh-authenticated main.wrap>.notice,body.wh-authenticated main.wrap>footer{display:none!important}
 body.wh-authenticated main.wrap{display:flex!important;position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;min-height:0!important;max-height:100dvh!important;max-width:none!important;margin:0!important;padding:0!important;overflow:hidden!important}
 body.wh-authenticated main.wrap>#memberArea{display:flex!important;flex:1 1 0!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important}
 /* The legacy task-first workspace remains in the DOM for shared task and wallet functions, but must not render beside the new member dashboard. */
 body.wh-authenticated main.wrap>#memberArea>:not(#whShell){display:none!important}
 body.wh-authenticated #whShell{display:grid!important;grid-template-columns:minmax(190px,220px) minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"head head" "nav content"!important;position:relative!important;flex:1 1 0!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;overflow:hidden!important}
 body.wh-authenticated #whShell>.wh-head{grid-area:head!important;display:flex!important;min-width:0!important;min-height:64px!important;padding:10px 18px!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important}
 body.wh-authenticated #whShell>.wh-nav{grid-area:nav!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;min-width:0!important;min-height:0!important;padding:12px 10px!important;overflow-x:hidden!important;overflow-y:auto!important}
 body.wh-authenticated #whShell>.wh-nav button{display:flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-height:42px!important;padding:9px 11px!important;text-align:left!important;white-space:normal!important}
 body.wh-authenticated #whShell>.wh-content{grid-area:content!important;display:block!important;position:relative!important;width:100%!important;height:auto!important;min-width:0!important;min-height:0!important;max-height:none!important;padding:16px!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;visibility:visible!important}
 body.wh-authenticated #whShell>.wh-content>.wh-page{display:none!important;position:relative!important;width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;visibility:hidden!important}
 body.wh-authenticated #whShell>.wh-content>.wh-page.active{display:block!important;visibility:visible!important;opacity:1!important}
 body.wh-authenticated #whShell .wh-menu-toggle{display:none!important}
 @media(max-width:760px){
  body.wh-authenticated #whShell{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto minmax(0,1fr)!important;grid-template-areas:"head" "nav" "content"!important}
  body.wh-authenticated #whShell>.wh-head{min-height:58px!important;padding:9px 12px!important}
  body.wh-authenticated #whShell>.wh-nav{flex-direction:row!important;align-items:center!important;gap:5px!important;padding:7px 9px!important;overflow-x:auto!important;overflow-y:hidden!important;border-right:0!important;border-bottom:1px solid #293d55!important;scrollbar-width:none!important}
  body.wh-authenticated #whShell>.wh-nav:before{display:none!important}
  body.wh-authenticated #whShell>.wh-nav button{flex:0 0 auto!important;width:auto!important;min-width:0!important;min-height:36px!important;padding:7px 10px!important;font-size:11px!important;white-space:nowrap!important}
  body.wh-authenticated #whShell>.wh-content{padding:11px 10px max(16px,env(safe-area-inset-bottom))!important}
  body.wh-authenticated #whShell .wh-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
 }
 @media(max-width:360px){body.wh-authenticated #whShell>.wh-nav button{padding-inline:8px!important;font-size:10px!important}}
 /* Final high-specificity member layout overrides. The old theme contained
    height:0 and off-canvas drawer rules that otherwise beat earlier rules. */
 body.wh-authenticated main.wrap>#memberArea>#whShell{display:grid!important;grid-template-columns:minmax(190px,220px) minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"head head" "nav content"!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-height:100%!important;overflow:hidden!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{grid-area:head!important;position:relative!important;display:flex!important;min-width:0!important;min-height:60px!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{grid-area:nav!important;display:flex!important;position:relative!important;inset:auto!important;transform:none!important;width:auto!important;height:auto!important;max-height:none!important;min-width:0!important;min-height:0!important;flex-direction:column!important;align-items:stretch!important;overflow-x:hidden!important;overflow-y:auto!important;z-index:auto!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{grid-area:content!important;display:block!important;position:relative!important;flex:none!important;width:100%!important;height:100%!important;max-height:none!important;min-width:0!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;visibility:visible!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page{display:none!important;position:relative!important;width:100%!important;height:auto!important;min-height:0!important;visibility:hidden!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page.active{display:block!important;height:auto!important;min-height:0!important;visibility:visible!important;opacity:1!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle{display:none!important}
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto minmax(0,1fr)!important;grid-template-areas:"head" "nav" "content"!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{min-height:56px!important;padding:9px 12px!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{display:flex!important;position:relative!important;inset:auto!important;transform:none!important;width:100%!important;height:auto!important;max-height:none!important;flex-direction:row!important;align-items:center!important;gap:5px!important;padding:7px 8px!important;overflow-x:auto!important;overflow-y:hidden!important;border-right:0!important;border-bottom:1px solid #293d55!important;scrollbar-width:none!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav:before{display:none!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button{display:flex!important;flex:0 0 auto!important;width:auto!important;min-width:0!important;min-height:36px!important;padding:7px 9px!important;font-size:11px!important;white-space:nowrap!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{padding:11px 10px max(16px,env(safe-area-inset-bottom))!important}
 }
 /* One consistent hamburger navigation on desktop and mobile. */
 body.wh-authenticated main.wrap>#memberArea>#whShell{position:relative!important;isolation:isolate!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{position:sticky!important;top:0!important;align-self:start!important;z-index:2010!important;pointer-events:auto!important;margin:0!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle{position:relative!important;z-index:2007!important;pointer-events:auto!important;touch-action:manipulation!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 42px!important;width:42px!important;height:42px!important;padding:0!important;border:1px solid #3a5068!important;border-radius:11px!important;background:#142338!important;color:#f5f7fb!important;font-size:22px!important;cursor:pointer!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{display:flex!important;position:fixed!important;top:calc(env(safe-area-inset-top) + 60px)!important;left:0!important;bottom:env(safe-area-inset-bottom)!important;z-index:1005!important;width:min(300px,86vw)!important;height:auto!important;max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;min-height:0!important;box-sizing:border-box!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:7px!important;padding:14px 12px 18px!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;background:#0d1a2a!important;border:1px solid #2b4058!important;border-left:0!important;border-radius:0 16px 16px 0!important;box-shadow:16px 0 40px rgba(0,0,0,.38)!important;transform:translateX(-110%)!important;visibility:hidden!important;pointer-events:none!important;transition:transform .22s ease,visibility .22s ease!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav{transform:translateX(0)!important;visibility:visible!important;pointer-events:auto!important}
 /* Clear wallet balance education cards. */
 .wh-wallet-guide{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:12px!important;margin:0 0 16px!important}
 .wh-wallet-guide>article{display:flex!important;align-items:flex-start!important;gap:11px!important;min-width:0!important;padding:15px!important;border:1px solid #dce5ef!important;border-radius:14px!important;background:#fff!important;box-shadow:0 5px 18px rgba(18,42,68,.045)!important;color:#243b55!important}
 .wh-wallet-guide-icon{display:grid!important;place-items:center!important;flex:0 0 34px!important;width:34px!important;height:34px!important;border-radius:10px!important;background:#eaf1fa!important;color:#2457a6!important;font-size:18px!important;font-weight:900!important}
 .wh-wallet-guide b{display:block!important;margin:1px 0 5px!important;color:#173452!important;font-size:13px!important;font-weight:850!important}
 .wh-wallet-guide p{margin:0!important;color:#5a6d82!important;font-size:12px!important;line-height:1.55!important}
 .wh-wallet-withdrawal-rule{border-left:4px solid #2457a6!important}
 @media(max-width:760px){.wh-wallet-guide{grid-template-columns:minmax(0,1fr)!important;gap:9px!important}.wh-wallet-guide>article{padding:12px!important}}
 /* Professional member profile and account settings layout. */
 body.wh-authenticated #whShell #wh-profile{display:grid!important;grid-template-columns:minmax(0,1.5fr) minmax(260px,1fr)!important;align-items:start!important;gap:16px!important}
 body.wh-authenticated #whShell #wh-profile>.wh-card{min-width:0!important;margin:0!important;padding:clamp(16px,2.5vw,22px)!important;border:1px solid #dce5ef!important;border-radius:16px!important;background:#fff!important;box-shadow:0 5px 18px rgba(18,42,68,.055)!important;color:#1b2d43!important}
 body.wh-authenticated #whShell #wh-profile>.wh-card:first-child{grid-row:span 2}
 body.wh-authenticated #whShell #wh-profile>.wh-card h3{margin:0 0 14px!important;color:#173452!important;font-size:17px!important;font-weight:850!important}
 body.wh-authenticated #whShell #whProfileForm{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important}
 body.wh-authenticated #whShell #whProfileForm label{display:flex!important;flex-direction:column!important;gap:6px!important;min-width:0!important;color:#52667d!important;font-size:12px!important;font-weight:750!important}
 body.wh-authenticated #whShell #whProfileForm input,body.wh-authenticated #whShell #whProfileForm select,body.wh-authenticated #whShell #whProfileForm textarea,body.wh-authenticated #whShell #whPassword input{width:100%!important;min-width:0!important;box-sizing:border-box!important;min-height:42px!important;padding:10px 11px!important;border:1px solid #cbd7e4!important;border-radius:9px!important;background:#f9fbfd!important;color:#172d46!important;font:inherit!important;font-size:14px!important}
 body.wh-authenticated #whShell #whProfileForm input:disabled{background:#eef2f6!important;color:#718197!important;opacity:1!important}
 body.wh-authenticated #whShell #whProfileForm textarea{min-height:82px!important;resize:vertical!important}
 body.wh-authenticated #whShell #whProfileForm label:has(textarea){grid-column:1/-1!important}
 body.wh-authenticated #whShell #whProfileForm>p,body.wh-authenticated #whShell #whProfileForm>button{grid-column:1/-1!important}
 body.wh-authenticated #whShell #whProfileForm>button,body.wh-authenticated #whShell #whPassword button{min-height:44px!important;border-radius:10px!important;font-weight:800!important}
 body.wh-authenticated #whShell #whPassword{display:grid!important;gap:12px!important}
 body.wh-authenticated #whShell #whPassword label{display:grid!important;gap:6px!important;color:#52667d!important;font-size:12px!important;font-weight:750!important}
 body.wh-authenticated #whShell #whReferral{padding:14px!important;border-radius:12px!important;background:#f2f6fb!important;color:#29415d!important}
 body.wh-authenticated #whShell #whReferral strong{display:inline-block!important;margin:5px 0 10px!important;padding:8px 12px!important;border:1px dashed #9db2c9!important;border-radius:9px!important;background:#fff!important;color:#173e68!important;letter-spacing:1px!important}
 body.wh-authenticated #whShell #whRefList{margin-top:12px!important}
 @media(max-width:760px){body.wh-authenticated #whShell #wh-profile{grid-template-columns:minmax(0,1fr)!important}body.wh-authenticated #whShell #wh-profile>.wh-card:first-child{grid-row:auto}}
 @media(max-width:480px){body.wh-authenticated #whShell #whProfileForm{grid-template-columns:minmax(0,1fr)!important}body.wh-authenticated #whShell #whProfileForm label:has(textarea){grid-column:auto!important}}
 /* Consistent destination heading and breadcrumb for member pages. */
 body.wh-authenticated #whShell .wh-page-context{display:block;margin:0 0 18px;padding:3px 2px 15px;border-bottom:1px solid #dce5ef}
 body.wh-authenticated #whShell .wh-page-context-crumb{display:flex;gap:8px;align-items:center;color:#71849a;font-size:10px;font-weight:900;letter-spacing:1.35px}
 body.wh-authenticated #whShell .wh-page-context-crumb span:first-child{color:#b1bdca}
 body.wh-authenticated #whShell .wh-page-context h1{margin:7px 0 3px;color:#172d46;font-size:clamp(22px,4vw,29px);line-height:1.2;font-weight:850;letter-spacing:-.5px}
 body.wh-authenticated #whShell .wh-page-context p{margin:0;color:#718197;font-size:13px;line-height:1.5}
 @media(max-width:600px){body.wh-authenticated #whShell .wh-page-context{margin-bottom:14px;padding-bottom:12px}body.wh-authenticated #whShell .wh-page-context h1{font-size:23px}}
 /* Polished drawer hierarchy, clear tap targets and accessible focus states. */
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{width:min(340px,88vw)!important;padding:18px 14px 24px!important;gap:12px!important;background:linear-gradient(180deg,#10243a 0%,#0b1727 100%)!important;border-color:#344b64!important;box-shadow:20px 0 55px rgba(0,0,0,.46)!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav:before{content:"WORKHUB  /  MENU";display:block;flex:0 0 auto;padding:2px 10px 14px;color:#d7ad68;font-size:11px;font-weight:900;letter-spacing:1.6px;border-bottom:1px solid #2b4058}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-group{gap:5px!important;padding:0 0 12px!important;border-bottom:1px solid rgba(143,166,192,.18)!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-heading{padding:5px 10px 7px!important;color:#8fa8c2!important;font-size:10px!important;letter-spacing:1.35px!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button{min-height:46px!important;padding:8px 10px!important;border-radius:11px!important;border:1px solid transparent!important;color:#dce7f3!important;font-size:14px!important;font-weight:700!important;transition:background .16s ease,border-color .16s ease,transform .16s ease!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button:hover{background:#1a3048!important;border-color:#344d68!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button:focus-visible,body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle:focus-visible{outline:3px solid #e5bd76!important;outline-offset:2px!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active{background:#e7effa!important;color:#17477e!important;border-color:#c5d8ee!important;box-shadow:inset 3px 0 #d7ad68!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active .wh-nav-icon{background:#d5e4f5!important;color:#17477e!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-icon{width:30px!important;height:30px!important;flex-basis:30px!important;border-radius:9px!important;background:#1b344e!important;color:#e8c17d!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-signout{margin-top:4px!important;border:1px solid rgba(232,145,145,.28)!important;color:#ffc2c2!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{pointer-events:none!important;cursor:default!important}
 body.wh-authenticated.wh-nav-open{overflow:hidden!important;overscroll-behavior:none!important}
 @media(max-width:760px){body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{width:min(340px,88vw)!important;padding-bottom:calc(24px + env(safe-area-inset-bottom))!important}}

 /* Keep the current page available beside the drawer; navigation must not disable workspace content. */
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-content{display:block!important;visibility:visible!important;pointer-events:auto!important;opacity:1!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-content>.wh-page.active{display:block!important;visibility:visible!important;pointer-events:auto!important;opacity:1!important}
  /* When the drawer is open, keep the close button but hide member identity details. */\n  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head .wh-brand-block{display:none!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{content:"";position:fixed;inset:calc(env(safe-area-inset-top) + 60px) 0 env(safe-area-inset-bottom);background:rgba(2,8,16,.58);z-index:1000!important;pointer-events:none!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button{display:flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-height:44px!important;padding:11px 13px!important;text-align:left!important;white-space:normal!important;font-size:14px!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active{background:#d7ad68!important;color:#101722!important;border-color:#d7ad68!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{grid-column:1/-1!important;grid-area:content!important}
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{top:calc(env(safe-area-inset-top) + 56px)!important;width:min(320px,88vw)!important;max-height:calc(100dvh - 56px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{inset:calc(env(safe-area-inset-top) + 56px) 0 env(safe-area-inset-bottom)!important}
 }
 /* Section pages use their own in-flow heading; retain only the compact menu control. */
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{min-height:54px!important;padding:6px 12px!important;background:#f4f7fb!important;border-bottom:1px solid #dce5ef!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head .wh-brand-block{display:none!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head .wh-menu-toggle{flex:0 0 40px!important;width:40px!important;height:40px!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{min-height:0!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open .wh-page-context{position:static!important;top:auto!important;}
 /* Section view: remove the empty global header row completely so page content starts at the top. */
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{grid-template-rows:minmax(0,1fr)!important;grid-template-areas:"nav content"!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{display:none!important;min-height:0!important;height:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{padding-top:0!important;margin-top:0!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open .wh-page-context{margin-top:0!important;padding-top:0!important;}
 /* Member account header: identity and registration location left; alerts and profile right. */
 body.wh-authenticated #whShell>.wh-head{display:flex!important;grid-area:head!important;min-height:64px!important;height:auto!important;padding:8px 16px!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;background:#fff!important;border-bottom:1px solid #dce5ef!important;}
 body.wh-authenticated #whShell>.wh-head .wh-account-identity{display:flex!important;flex-direction:column!important;gap:3px!important;min-width:0!important;margin:0!important;}
 body.wh-authenticated #whShell>.wh-head .wh-account-identity h2{font-size:16px!important;line-height:1.2!important;font-weight:850!important;color:#172d46!important;overflow-wrap:anywhere;}
 body.wh-authenticated #whShell>.wh-head .wh-account-identity p{margin:0!important;font-size:11px!important;color:#647890!important;}
 body.wh-authenticated #whShell>.wh-head .wh-header-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;margin-left:auto!important;}
 body.wh-authenticated #whShell .wh-header-action{position:relative!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;min-height:40px!important;padding:7px 11px!important;border:1px solid #dce5ef!important;border-radius:12px!important;background:#f5f8fc!important;color:#183653!important;font-size:12px!important;font-weight:800!important;white-space:nowrap!important;}
 body.wh-authenticated #whShell .wh-header-avatar{display:grid!important;place-items:center!important;width:25px!important;height:25px!important;border-radius:50%!important;background:#e5edf7!important;}
 body.wh-authenticated #whShell #whHeaderNotificationCount:not([hidden]){position:absolute!important;top:-5px!important;right:-5px!important;min-width:17px!important;height:17px!important;padding:0 4px!important;border-radius:99px!important;background:#d83c4b!important;color:white!important;font-size:10px!important;line-height:17px!important;text-align:center!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{grid-template-rows:64px minmax(0,1fr)!important;grid-template-areas:"head head" "nav content"!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{display:flex!important;min-height:64px!important;height:auto!important;padding:8px 16px!important;}
 @media(max-width:760px){
  body.wh-authenticated #whShell>.wh-head{min-height:60px!important;padding:7px 10px!important;}
  body.wh-authenticated #whShell>.wh-head .wh-menu-toggle{display:inline-flex!important;flex:0 0 36px!important;width:36px!important;height:36px!important;}
  body.wh-authenticated #whShell>.wh-head .wh-account-identity h2{font-size:14px!important;}
  body.wh-authenticated #whShell>.wh-head .wh-account-identity p{font-size:10px!important;max-width:34vw!important;}
  body.wh-authenticated #whShell>.wh-head .wh-header-actions{gap:5px!important;}
  body.wh-authenticated #whShell .wh-header-action{min-height:36px!important;padding:6px 8px!important;font-size:11px!important;}
  body.wh-authenticated #whShell .wh-header-notifications>span:nth-child(2){display:none!important;}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:60px minmax(0,1fr)!important;grid-template-areas:"head" "content"!important;}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{display:flex!important;}
 }
 /* Pin the workspace brand row to the very top edge; remove inherited top spacing. */
 body.wh-authenticated main.wrap>#memberArea,
 body.wh-authenticated main.wrap>#memberArea>#whShell{margin-top:0!important;padding-top:0!important;top:0!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open){position:absolute!important;inset:0!important;width:100%!important;height:100%!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open)>.wh-head{margin:0!important;padding-top:0!important;min-height:54px!important;align-items:flex-start!important;}
 body.wh-authenticated main.wrap>#memberArea>#whShell:not(.wh-section-open)>.wh-head .wh-brand-block{margin-top:0!important;padding-top:0!important;}
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"nav" "content"!important;}

 /* Final destination layout: navigation is an overlay drawer; content always owns the full remaining width. */
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
  display:grid!important;grid-template-columns:minmax(0,1fr)!important;
  grid-template-rows:64px minmax(0,1fr)!important;grid-template-areas:"head" "content"!important;
  width:100%!important;min-width:0!important;overflow:hidden!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
  grid-area:head!important;display:flex!important;width:100%!important;min-width:0!important;
  min-height:64px!important;height:auto!important;visibility:visible!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
  grid-area:content!important;display:block!important;width:100%!important;max-width:none!important;
  min-width:0!important;min-height:0!important;height:100%!important;visibility:visible!important;
  overflow-x:hidden!important;overflow-y:auto!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-nav{
  position:fixed!important;grid-area:auto!important;left:0!important;
  top:calc(env(safe-area-inset-top) + 64px)!important;bottom:env(safe-area-inset-bottom)!important;
  width:min(340px,88vw)!important;
  max-height:calc(100dvh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
  z-index:1005!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
   grid-template-columns:minmax(0,1fr)!important;grid-template-rows:60px minmax(0,1fr)!important;
   grid-template-areas:"head" "content"!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
   min-height:60px!important;padding:7px 10px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head .wh-brand-block{display:flex!important;}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
   padding:11px 10px max(16px,env(safe-area-inset-bottom))!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-nav{
   top:calc(env(safe-area-inset-top) + 60px)!important;width:min(340px,88vw)!important;
  }
 }

 }

 /* Top-edge normalization for every member destination.
    The shared workspace must fill its parent instead of inheriting section
    margins or a theme wrapper's top offset. The account header remains row 1. */
 body.wh-authenticated main.wrap{
  inset:0!important;margin:0!important;padding:0!important;
 }
 body.wh-authenticated main.wrap>#memberArea{
  position:relative!important;inset:0!important;top:0!important;
  flex:1 1 0!important;width:100%!important;height:100%!important;
  min-height:0!important;margin:0!important;padding:0!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell{
  position:absolute!important;inset:0!important;top:0!important;left:0!important;
  width:100%!important;height:100%!important;min-height:0!important;
  margin:0!important;padding:0!important;transform:none!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  grid-area:head!important;position:relative!important;top:0!important;
  align-self:stretch!important;margin:0!important;
  padding-top:7px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
  grid-template-rows:60px minmax(0,1fr)!important;
  grid-template-areas:"head head" "nav content"!important;
  margin:0!important;padding:0!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
  display:flex!important;visibility:visible!important;height:auto!important;
  min-height:60px!important;margin:0!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
  grid-area:content!important;grid-column:1/-1!important;
  min-height:0!important;margin:0!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
   grid-template-columns:minmax(0,1fr)!important;
   grid-template-rows:60px minmax(0,1fr)!important;
   grid-template-areas:"head" "content"!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
   min-height:60px!important;padding:7px 10px!important;
  }
 }

 /* Withdrawal view: override legacy dark wallet/dashboard surfaces as well as the form itself. */
 body.wh-authenticated #wh-wallet:has(#withdrawForm),
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount,
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount .wh-wallet-panel{
  background:linear-gradient(135deg,#eaf4ff 0%,#fff0f6 34%,#eafaf3 68%,#fff7e6 100%)!important;
  color:#20364d!important;border-color:#d6e5f5!important;
 }
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount .wh-wallet-panel{
  padding:16px!important;border-radius:20px!important;box-shadow:0 10px 28px rgba(63,99,155,.10)!important;
 }
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount .wh-wallet-panel *,
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount #withdrawForm *{
  color:#344b65;
 }
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount #withdrawForm{
  background:linear-gradient(135deg,#ffffff 0%,#f2f7ff 42%,#fff5fa 72%,#f0fbf6 100%)!important;
  border:1px solid #d7e5f4!important;color:#20364d!important;
 }
 body.wh-authenticated #wh-wallet:has(#withdrawForm) #whWalletMount #withdrawForm button[type=submit]{
  background:linear-gradient(100deg,#3678d8 0%,#7959d6 52%,#159b83 100%)!important;color:#fff!important;
 }

/* WORKHUB FINAL MEMBER APP THEME — bright porcelain, blue, teal and violet; no gold */
body.wh-authenticated{background:#f3f7fd!important;color:#172b45!important;font-family:Inter,"Segoe UI",system-ui,-apple-system,sans-serif!important}
body.wh-authenticated #whShell{background:#f3f7fd!important;color:#172b45!important;border:0!important;box-shadow:none!important}
body.wh-authenticated #whShell>.wh-head{background:linear-gradient(110deg,#fff 0%,#f2f7ff 58%,#effaf8 100%)!important;border-bottom:1px solid #dce6f2!important;color:#172b45!important}
body.wh-authenticated #whShell>.wh-head:before{background:linear-gradient(145deg,#2864d8,#0d9c91)!important;color:#fff!important;box-shadow:0 7px 18px rgba(40,100,216,.18)!important}
body.wh-authenticated #whShell .wh-head h2,body.wh-authenticated #whShell .wh-head p{color:#172b45!important}
body.wh-authenticated #whShell .wh-head p{color:#647991!important}
body.wh-authenticated #whShell .wh-nav{background:#fff!important;border-color:#dce6f2!important}
body.wh-authenticated #whShell .wh-nav button{background:transparent!important;color:#526981!important;border:1px solid transparent!important;border-radius:11px!important;font-weight:700!important}
body.wh-authenticated #whShell .wh-nav button:hover{background:#f0f5ff!important;color:#2856a4!important}
body.wh-authenticated #whShell .wh-nav button.active{background:linear-gradient(100deg,#eaf1ff,#eaf8f6)!important;color:#2457a6!important;border-color:#d6e4f7!important;box-shadow:inset 3px 0 #2864d8!important}
body.wh-authenticated #whShell .wh-nav-icon{background:#edf3ff!important;color:#2864d8!important}
body.wh-authenticated #whShell .wh-nav button.active .wh-nav-icon{background:#dce9ff!important;color:#2457a6!important}
body.wh-authenticated #whShell .wh-content{background:linear-gradient(180deg,#f7faff 0%,#f0f5fc 100%)!important;color:#172b45!important}
body.wh-authenticated #whShell .wh-page{color:#172b45!important}
body.wh-authenticated #whShell .wh-page h1,body.wh-authenticated #whShell .wh-page h2,body.wh-authenticated #whShell .wh-page h3,body.wh-authenticated #whShell .wh-page h4{color:#172b45!important;font-family:Inter,"Segoe UI",system-ui,sans-serif!important;letter-spacing:-.03em!important}
body.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,body.wh-authenticated #whShell .wh-dashboard-panel,body.wh-authenticated #whShell .wh-rule-tier,body.wh-authenticated #whShell .wh-opportunity,body.wh-authenticated #whShell .wh-chart,body.wh-authenticated #whShell .wh-wallet-panel,body.wh-authenticated #whShell .wh-wallet-history-card,body.wh-authenticated #whShell .wh-payout-methods,body.wh-authenticated #whShell .wh-wallet-page-intro,body.wh-authenticated #whShell .wh-wallet-guide article{background:#fff!important;color:#172b45!important;border:1px solid #dce6f2!important;border-radius:17px!important;box-shadow:0 9px 26px rgba(35,69,118,.055)!important}
body.wh-authenticated #whShell .wh-card p,body.wh-authenticated #whShell .wh-muted,body.wh-authenticated #whShell .wh-stat small,body.wh-authenticated #whShell .wh-dashboard-panel p,body.wh-authenticated #whShell .wh-rule-tier small,body.wh-authenticated #whShell .wh-opportunity-copy small{color:#5b6f86!important}
body.wh-authenticated #whShell .wh-stat strong,body.wh-authenticated #whShell .wh-dashboard-panel strong,body.wh-authenticated #whShell .wh-wallet-panel .stat b{color:#2457a6!important;font-weight:850!important}
body.wh-authenticated #whShell .wh-kicker,body.wh-authenticated #whShell .wh-wallet-guide-icon{color:#0d9188!important}
body.wh-authenticated #whShell .wh-pill,body.wh-authenticated #whShell .wh-opportunity-status{background:#edf3ff!important;border:1px solid #d7e4fa!important;color:#315b9e!important}
body.wh-authenticated #whShell .wh-opportunity-status.live{background:#e6f8f3!important;border-color:#c4eadf!important;color:#08785f!important}
body.wh-authenticated #whShell .wh-opportunity-icon{background:linear-gradient(145deg,#eaf1ff,#e7f8f5)!important;border-color:#d4e5f2!important;color:#2864d8!important}
body.wh-authenticated #whShell .wh-level-badge.starter{background:#edf3ff!important;border-color:#cbdafd!important;color:#315a9f!important}
body.wh-authenticated #whShell .wh-level-badge.bronze{background:#eaf8f6!important;border-color:#c7e9e2!important;color:#087c70!important}
body.wh-authenticated #whShell .wh-level-badge.silver{background:#eff3f8!important;border-color:#d6e0eb!important;color:#52677e!important}
body.wh-authenticated #whShell .wh-level-badge.gold{background:#f0edff!important;border-color:#d9d0ff!important;color:#6345ad!important}
body.wh-authenticated #whShell .wh-level-badge.elite{background:#fceef4!important;border-color:#f3d5e3!important;color:#a04470!important}
body.wh-authenticated #whShell .wh-header-membership{background:linear-gradient(110deg,#edf3ff,#effaf8)!important;border-color:#d7e5f3!important;box-shadow:0 5px 16px rgba(35,69,118,.06)!important}
body.wh-authenticated #whShell .wh-header-membership-meta{color:#5b6f86!important}
body.wh-authenticated #whShell .wh-header-membership strong{color:#2457a6!important}
body.wh-authenticated #whShell .wh-header-progress,body.wh-authenticated #whShell .wh-progress-track{background:#e4ebf5!important}
body.wh-authenticated #whShell .wh-header-progress span,body.wh-authenticated #whShell .wh-progress-track span{background:linear-gradient(90deg,#2864d8,#0d9c91)!important}
body.wh-authenticated #whShell .wh-rule-tier.current{border-color:#6e91e8!important;box-shadow:inset 0 0 0 1px #6e91e8,0 8px 20px rgba(40,100,216,.08)!important}
body.wh-authenticated #whShell .wh-form label,body.wh-authenticated #whShell label{color:#354e6b!important;font-weight:750!important}
body.wh-authenticated #whShell .wh-form input,body.wh-authenticated #whShell .wh-form textarea,body.wh-authenticated #whShell .wh-form select,body.wh-authenticated #whShell input,body.wh-authenticated #whShell textarea,body.wh-authenticated #whShell select{background:#fff!important;color:#172b45!important;border:1px solid #cbd9eb!important;border-radius:11px!important;box-shadow:none!important}
body.wh-authenticated #whShell input:focus,body.wh-authenticated #whShell textarea:focus,body.wh-authenticated #whShell select:focus{outline:3px solid rgba(40,100,216,.13)!important;border-color:#6291e8!important}
body.wh-authenticated #whShell .wh-form button,body.wh-authenticated #whShell .wh-action,body.wh-authenticated #whShell .wh-dashboard-actions button:not(.wh-secondary),body.wh-authenticated #whShell button[data-primary]{background:linear-gradient(110deg,#2864d8,#397fe8)!important;color:#fff!important;border:1px solid #2864d8!important;border-radius:11px!important;box-shadow:0 6px 16px rgba(40,100,216,.16)!important;font-weight:800!important}
body.wh-authenticated #whShell .wh-secondary{background:#eef4ff!important;color:#2856a4!important;border:1px solid #d5e3fb!important;box-shadow:none!important}
body.wh-authenticated #whShell button:hover{filter:brightness(1.035)}
body.wh-authenticated #whShell .wh-table{border-collapse:separate!important;border-spacing:0!important}
body.wh-authenticated #whShell .wh-table th{background:#edf3ff!important;color:#315078!important}
body.wh-authenticated #whShell .wh-table td{background:#fff!important;color:#40566f!important;border-color:#e2eaf4!important}
body.wh-authenticated #whShell .wh-empty{background:#f8faff!important;border:1px dashed #cbd9eb!important;color:#5b6f86!important}
body.wh-authenticated #whShell .wh-chart svg text{fill:#5b6f86!important}
body.wh-authenticated #whShell .wh-chart svg line{stroke:#dce6f2!important}
body.wh-authenticated #whShell .wh-chart svg rect[fill="#d7ad68"],body.wh-authenticated #whShell .wh-chart svg rect[fill="#e1b65e"]{fill:#2864d8!important}
body.wh-authenticated #whShell .wh-chart svg rect[fill="#6f91b8"]{fill:#0d9c91!important}
body.wh-authenticated #whShell #logout{background:#fff1f3!important;color:#a43d50!important;border:1px solid #f1d0d7!important}
body.wh-authenticated #whShell .wh-wallet-panel .notice{background:#eaf8f6!important;color:#176b69!important;border-color:#bfe8df!important}
body.wh-authenticated #whShell .wh-wallet-page-intro{background:linear-gradient(120deg,#edf4ff,#f2f0ff 55%,#eaf9f5)!important}
body.wh-authenticated #whShell .wh-wallet-guide article{background:linear-gradient(135deg,#fff,#f7faff)!important}
body.wh-authenticated #whShell .wh-wallet-page-tag{background:#e7f7f4!important;color:#087c70!important;border-color:#c6e9e1!important}
@media(max-width:760px){body.wh-authenticated #whShell>.wh-head{background:linear-gradient(110deg,#fff,#f1f6ff)!important}body.wh-authenticated #whShell .wh-nav{background:#fff!important;border-right:1px solid #dce6f2!important;box-shadow:18px 0 50px rgba(35,69,118,.12)!important}body.wh-authenticated #whShell:after{background:rgba(26,48,82,.28)!important}body.wh-authenticated #whShell .wh-nav button.active{box-shadow:inset 3px 0 #2864d8!important}body.wh-authenticated #whShell .wh-grid{gap:10px!important}}


/* WORKHUB COMPLETE MEMBER WORKSPACE BRAND OVERRIDES */
:root{color-scheme:light;--wh-ink:#172b45;--wh-muted:#5b6f86;--wh-line:#dce6f2;--wh-canvas:#f3f7fd;--wh-blue:#2864d8;--wh-teal:#0d9c91;--wh-violet:#7557d5}
body.wh-authenticated,body.wh-authenticated #whShell,body.wh-authenticated #whShell .wh-content{background:#f3f7fd!important;color:#172b45!important;font-family:Inter,"Segoe UI",system-ui,-apple-system,sans-serif!important}
body.wh-authenticated #whShell>.wh-head{background:linear-gradient(110deg,#fff,#f2f7ff 60%,#effaf8)!important;border-bottom:1px solid #dce6f2!important;color:#172b45!important;box-shadow:0 5px 20px rgba(35,69,118,.06)!important}
body.wh-authenticated #whShell>.wh-head *{color:#172b45!important}
body.wh-authenticated #whShell .wh-nav{background:#fff!important;border-color:#dce6f2!important}
body.wh-authenticated #whShell .wh-nav button{background:transparent!important;color:#526981!important;border:1px solid transparent!important;border-radius:11px!important;font-weight:700!important}
body.wh-authenticated #whShell .wh-nav button:hover{background:#f0f5ff!important;color:#2856a4!important}
body.wh-authenticated #whShell .wh-nav button.active{background:linear-gradient(100deg,#eaf1ff,#eaf8f6)!important;color:#2457a6!important;border-color:#d6e4f7!important;box-shadow:inset 3px 0 #2864d8!important}
body.wh-authenticated #whShell .wh-nav-icon{background:#edf3ff!important;color:#2864d8!important}
body.wh-authenticated #whShell .wh-page,body.wh-authenticated #whShell .wh-page *{font-family:Inter,"Segoe UI",system-ui,-apple-system,sans-serif}
body.wh-authenticated #whShell .wh-page{color:#172b45!important}
body.wh-authenticated #whShell .wh-page h1,body.wh-authenticated #whShell .wh-page h2,body.wh-authenticated #whShell .wh-page h3,body.wh-authenticated #whShell .wh-page h4{color:#172b45!important;letter-spacing:-.03em!important}
body.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,body.wh-authenticated #whShell .wh-dashboard-panel,body.wh-authenticated #whShell .wh-rule-tier,body.wh-authenticated #whShell .wh-opportunity,body.wh-authenticated #whShell .wh-chart,body.wh-authenticated #whShell .wh-wallet-panel,body.wh-authenticated #whShell .wh-wallet-history-card,body.wh-authenticated #whShell .wh-payout-methods,body.wh-authenticated #whShell .wh-wallet-page-intro,body.wh-authenticated #whShell .wh-wallet-guide article,body.wh-authenticated #whShell .wh-profile-card,body.wh-authenticated #whShell .wh-settings-card,body.wh-authenticated #whShell .wh-task-card{background:#fff!important;color:#172b45!important;border:1px solid #dce6f2!important;border-radius:17px!important;box-shadow:0 9px 26px rgba(35,69,118,.055)!important}
body.wh-authenticated #whShell .wh-card p,body.wh-authenticated #whShell .wh-muted,body.wh-authenticated #whShell .wh-stat small,body.wh-authenticated #whShell .wh-dashboard-panel p,body.wh-authenticated #whShell .wh-rule-tier small,body.wh-authenticated #whShell .wh-opportunity-copy small{color:#5b6f86!important}
body.wh-authenticated #whShell .wh-stat strong,body.wh-authenticated #whShell .wh-dashboard-panel strong{color:#2457a6!important;font-weight:850!important}
body.wh-authenticated #whShell .wh-kicker,body.wh-authenticated #whShell .wh-wallet-guide-icon{color:#0d9188!important}
body.wh-authenticated #whShell .wh-pill,body.wh-authenticated #whShell .wh-opportunity-status{background:#edf3ff!important;border:1px solid #d7e4fa!important;color:#315b9e!important}
body.wh-authenticated #whShell .wh-opportunity-status.live{background:#e6f8f3!important;border-color:#c4eadf!important;color:#08785f!important}
body.wh-authenticated #whShell .wh-opportunity-icon{background:linear-gradient(145deg,#eaf1ff,#e7f8f5)!important;border-color:#d4e5f2!important;color:#2864d8!important}
body.wh-authenticated #whShell .wh-header-membership{background:linear-gradient(110deg,#edf3ff,#effaf8)!important;border-color:#d7e5f3!important}
body.wh-authenticated #whShell .wh-header-membership-meta{color:#5b6f86!important}
body.wh-authenticated #whShell .wh-header-membership strong{color:#2457a6!important}
body.wh-authenticated #whShell .wh-header-progress,body.wh-authenticated #whShell .wh-progress-track{background:#e4ebf5!important}
body.wh-authenticated #whShell .wh-header-progress span,body.wh-authenticated #whShell .wh-progress-track span{background:linear-gradient(90deg,#2864d8,#0d9c91)!important}
body.wh-authenticated #whShell .wh-rule-tier.current{border-color:#6e91e8!important;box-shadow:inset 0 0 0 1px #6e91e8,0 8px 20px rgba(40,100,216,.08)!important}
body.wh-authenticated #whShell label{color:#354e6b!important;font-weight:750!important}
body.wh-authenticated #whShell input,body.wh-authenticated #whShell textarea,body.wh-authenticated #whShell select{background:#fff!important;color:#172b45!important;border:1px solid #cbd9eb!important;border-radius:11px!important;box-shadow:none!important}
body.wh-authenticated #whShell input:focus,body.wh-authenticated #whShell textarea:focus,body.wh-authenticated #whShell select:focus{outline:3px solid rgba(40,100,216,.13)!important;border-color:#6291e8!important}
body.wh-authenticated #whShell .wh-form button,body.wh-authenticated #whShell .wh-action,body.wh-authenticated #whShell .wh-dashboard-actions button:not(.wh-secondary),body.wh-authenticated #whShell button[data-primary]{background:linear-gradient(110deg,#2864d8,#397fe8)!important;color:#fff!important;border:1px solid #2864d8!important;border-radius:11px!important;box-shadow:0 6px 16px rgba(40,100,216,.16)!important;font-weight:800!important}
body.wh-authenticated #whShell .wh-secondary{background:#eef4ff!important;color:#2856a4!important;border:1px solid #d5e3fb!important;box-shadow:none!important}
body.wh-authenticated #whShell .wh-table th{background:#edf3ff!important;color:#315078!important}
body.wh-authenticated #whShell .wh-table td{background:#fff!important;color:#40566f!important;border-color:#e2eaf4!important}
body.wh-authenticated #whShell .wh-empty{background:#f8faff!important;border:1px dashed #cbd9eb!important;color:#5b6f86!important}
body.wh-authenticated #whShell .wh-chart svg text{fill:#5b6f86!important}
body.wh-authenticated #whShell .wh-chart svg line{stroke:#dce6f2!important}
body.wh-authenticated #whShell #logout{background:#fff1f3!important;color:#a43d50!important;border:1px solid #f1d0d7!important}
body.wh-authenticated #whShell .wh-wallet-panel .notice{background:#eaf8f6!important;color:#176b69!important;border-color:#bfe8df!important}
body.wh-authenticated #whShell .wh-wallet-page-intro{background:linear-gradient(120deg,#edf4ff,#f2f0ff 55%,#eaf9f5)!important}
body.wh-authenticated #whShell .wh-wallet-guide article{background:linear-gradient(135deg,#fff,#f7faff)!important}
body.wh-authenticated #whShell .wh-wallet-page-tag{background:#e7f7f4!important;color:#087c70!important;border-color:#c6e9e1!important}
@media(max-width:760px){body.wh-authenticated #whShell>.wh-head{background:linear-gradient(110deg,#fff,#f1f6ff)!important}body.wh-authenticated #whShell .wh-nav{background:#fff!important;border-right:1px solid #dce6f2!important;box-shadow:18px 0 50px rgba(35,69,118,.12)!important}body.wh-authenticated #whShell:after{background:rgba(26,48,82,.28)!important}body.wh-authenticated #whShell .wh-grid{gap:10px!important}}


 /* Final, authoritative spacing fix: keep the page heading directly against its content. */
 body.wh-authenticated #memberArea #whShell>.wh-content{
  padding-top:0!important;
  row-gap:0!important;
  gap:0!important;
 }
 body.wh-authenticated #memberArea #whShell>.wh-content>.wh-page-context{
  margin:0!important;
  padding:0!important;
  border:0!important;
 }
 body.wh-authenticated #memberArea #whShell>.wh-content>.wh-page{
  margin:0!important;
  padding-top:0!important;
 }
 body.wh-authenticated #memberArea #whShell>.wh-content>.wh-page-context+.wh-page{
  margin-top:0!important;
 }
 body.wh-authenticated #memberArea #whShell>.wh-content>.wh-page>:first-child{
  margin-top:0!important;
 }
 @media(max-width:760px){
  body.wh-authenticated #memberArea #whShell.wh-section-open>.wh-content{
   padding-top:0!important;
  }
 }

 `;
 document.head.appendChild(st);
 // Compact member navigation: show the main destinations together on mobile
 // instead of forcing members to swipe through a long horizontal menu.
 const navStyle=document.createElement("style");
 navStyle.textContent=`
 @media(max-width:760px){
  body.wh-authenticated #whShell>.wh-nav{
   display:grid!important;
   grid-template-columns:repeat(4,minmax(0,1fr))!important;
   grid-auto-flow:row!important;
   align-content:start!important;
   align-items:stretch!important;
   gap:4px!important;
   max-height:204px!important;
   min-height:0!important;
   padding:7px 8px!important;
   overflow-x:hidden!important;
   overflow-y:auto!important;
   border-bottom:1px solid #293d55!important;
  }
  body.wh-authenticated #whShell>.wh-nav>.wh-nav-group{display:contents!important}
  body.wh-authenticated #whShell>.wh-nav .wh-nav-heading{display:none!important}
  body.wh-authenticated #whShell>.wh-nav button{
   display:flex!important;
   flex:0 0 auto!important;
   flex-direction:column!important;
   justify-content:center!important;
   align-items:center!important;
   gap:2px!important;
   width:100%!important;
   min-width:0!important;
   min-height:35px!important;
   height:35px!important;
   padding:3px 2px!important;
   border:1px solid #30445b!important;
   border-radius:8px!important;
   background:#142338!important;
   color:#d9e4ef!important;
   font-size:9px!important;
   line-height:1.1!important;
   text-align:center!important;
   white-space:normal!important;
   overflow:hidden!important;
  }
  body.wh-authenticated #whShell>.wh-nav button.active{
   background:#e8f0fb!important;
   color:#1e4d8d!important;
   border-color:#c7d8ef!important;
  }
  body.wh-authenticated #whShell>.wh-nav .wh-nav-icon{display:none!important}
  body.wh-authenticated #whShell>.wh-nav .wh-nav-count{display:none!important}
 }
 @media(max-width:360px){
  body.wh-authenticated #whShell>.wh-nav{grid-template-columns:repeat(3,minmax(0,1fr))!important;max-height:220px!important}
 }
 `;
 document.head.appendChild(navStyle);
 // WORKHUB logged-in workspace: one consistent bright corporate design system.
 const visualStyle=document.createElement("style");
 visualStyle.textContent="\n:root{--wh-blue:#2864d8;--wh-blue-deep:#1f4fae;--wh-teal:#0d9c91;--wh-ink:#172b45;--wh-muted:#5b6f86;--wh-line:#dce6f2;--wh-canvas:#f2f6fc;--wh-surface:#fff}\nhtml body.wh-authenticated,html body.wh-authenticated main.wrap,html body.wh-authenticated #memberArea{background:var(--wh-canvas)!important;color:var(--wh-ink)!important;font-family:Inter,\"Segoe UI\",system-ui,-apple-system,sans-serif!important}\nbody.wh-authenticated #whShell{background:var(--wh-canvas)!important;color:var(--wh-ink)!important;border:0!important;box-shadow:none!important}\nbody.wh-authenticated #whShell>.wh-head{background:#fff!important;border-bottom:1px solid var(--wh-line)!important;box-shadow:0 4px 18px rgba(35,69,118,.055)!important;padding:10px 18px!important}\nbody.wh-authenticated #whShell .wh-brand-block h2,body.wh-authenticated #whShell #whGreeting{color:var(--wh-ink)!important;font-size:20px!important;font-weight:850!important;letter-spacing:-.035em!important}\nbody.wh-authenticated #whShell .wh-head p{color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-menu-toggle{background:#edf3ff!important;color:var(--wh-blue)!important;border:1px solid #d5e3fb!important;border-radius:11px!important;box-shadow:none!important}\nbody.wh-authenticated #whShell .wh-header-action{background:#f5f8fd!important;color:#34516f!important;border:1px solid #e1e9f3!important;box-shadow:none!important;border-radius:11px!important}\nbody.wh-authenticated #whShell .wh-header-avatar{background:#e8f0ff!important;color:var(--wh-blue)!important;border-radius:10px!important}\nbody.wh-authenticated #whShell>.wh-nav{display:flex!important;position:fixed!important;top:calc(env(safe-area-inset-top) + 60px)!important;left:0!important;bottom:env(safe-area-inset-bottom)!important;z-index:3000!important;width:min(330px,88vw)!important;height:auto!important;max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;min-height:0!important;flex-direction:column!important;align-items:stretch!important;gap:12px!important;padding:18px 14px 24px!important;overflow-x:hidden!important;overflow-y:auto!important;background:#fff!important;color:var(--wh-ink)!important;border:1px solid var(--wh-line)!important;border-left:0!important;border-radius:0 18px 18px 0!important;box-shadow:18px 0 48px rgba(35,69,118,.16)!important;transform:translateX(-110%)!important;visibility:hidden!important;pointer-events:none!important;transition:transform .22s ease,visibility .22s ease!important}\nbody.wh-authenticated #whShell.wh-menu-open>.wh-nav{transform:translateX(0)!important;visibility:visible!important;pointer-events:auto!important}\nbody.wh-authenticated #whShell>.wh-nav:before{content:\"WORKHUB  /  MENU\"!important;display:block!important;flex:0 0 auto!important;padding:2px 10px 14px!important;color:var(--wh-blue)!important;font-size:11px!important;font-weight:900!important;letter-spacing:1.5px!important;border-bottom:1px solid var(--wh-line)!important}\nbody.wh-authenticated #whShell>.wh-nav .wh-nav-group{display:flex!important;flex-direction:column!important;gap:5px!important;padding:0 0 12px!important;border-bottom:1px solid #e8eef5!important}\nbody.wh-authenticated #whShell>.wh-nav .wh-nav-heading{padding:5px 10px 7px!important;color:#8292a5!important;font-size:10px!important;font-weight:900!important;letter-spacing:1.25px!important}\nbody.wh-authenticated #whShell>.wh-nav button{display:flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-height:45px!important;padding:8px 10px!important;border:1px solid transparent!important;border-radius:11px!important;background:transparent!important;color:#405873!important;font-size:13px!important;font-weight:750!important;text-align:left!important;white-space:normal!important}\nbody.wh-authenticated #whShell>.wh-nav button:hover{background:#f2f6fc!important;border-color:#e1eaf5!important}\nbody.wh-authenticated #whShell>.wh-nav button.active{background:#eaf1ff!important;border-color:#d5e3fb!important;color:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell .wh-nav-icon{display:inline-grid!important;place-items:center!important;flex:0 0 30px!important;width:30px!important;height:30px!important;border-radius:9px!important;background:#edf3ff!important;color:var(--wh-blue)!important;font-size:15px!important}\nbody.wh-authenticated #whShell>.wh-nav button.active .wh-nav-icon{background:var(--wh-blue)!important;color:#fff!important}\nbody.wh-authenticated #whShell>.wh-content{background:var(--wh-canvas)!important;color:var(--wh-ink)!important;padding:22px!important}\nbody.wh-authenticated #whShell .wh-page{color:var(--wh-ink)!important}\nbody.wh-authenticated #whShell h1,body.wh-authenticated #whShell h2,body.wh-authenticated #whShell h3,body.wh-authenticated #whShell h4{color:var(--wh-ink)!important;letter-spacing:-.025em!important}\nbody.wh-authenticated #whShell p,body.wh-authenticated #whShell .wh-muted,body.wh-authenticated #whShell small{color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-page-context{border-color:var(--wh-line)!important}\nbody.wh-authenticated #whShell .wh-page-context-crumb{color:#8192a7!important}\nbody.wh-authenticated #whShell .wh-page-context h1{color:var(--wh-ink)!important;font-weight:900!important}\nbody.wh-authenticated #whShell .wh-page-context p{color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,body.wh-authenticated #whShell .wh-opportunity,body.wh-authenticated #whShell .wh-chart,body.wh-authenticated #whShell .wh-wallet-panel,body.wh-authenticated #whShell .wh-dashboard-panel,body.wh-authenticated #whShell .wh-rule-tier,body.wh-authenticated #whShell .wh-membership-plan,body.wh-authenticated #whShell .wh-payout-item,body.wh-authenticated #whShell .wh-notification-item{background:#fff!important;color:var(--wh-ink)!important;border:1px solid var(--wh-line)!important;border-radius:15px!important;box-shadow:0 7px 22px rgba(35,69,118,.055)!important}\nbody.wh-authenticated #whShell .wh-card h3,body.wh-authenticated #whShell .wh-stat strong,body.wh-authenticated #whShell .wh-wallet-panel h3,body.wh-authenticated #whShell .wh-opportunities-head h3,body.wh-authenticated #whShell .wh-opportunity-copy b{color:var(--wh-ink)!important;font-weight:850!important}\nbody.wh-authenticated #whShell .wh-stat small,body.wh-authenticated #whShell .wh-card p,body.wh-authenticated #whShell .wh-opportunity-copy small{color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-stat strong,body.wh-authenticated #whShell .wh-wallet-panel .stat b,body.wh-authenticated #whShell .wh-home-balance strong{color:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell button:not(.wh-secondary):not(.wh-home-link),body.wh-authenticated #whShell .wh-action:not(.wh-secondary){background:var(--wh-blue)!important;color:#fff!important;border:1px solid var(--wh-blue)!important;border-radius:10px!important;box-shadow:0 5px 14px rgba(40,100,216,.15)!important;font-weight:800!important}\nbody.wh-authenticated #whShell button:not(.wh-secondary):not(.wh-home-link):hover,body.wh-authenticated #whShell .wh-action:not(.wh-secondary):hover{background:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell .wh-secondary,body.wh-authenticated #whShell .wh-home-link{background:#edf3ff!important;color:var(--wh-blue-deep)!important;border:1px solid #d5e3fb!important;box-shadow:none!important}\nbody.wh-authenticated #whShell input,body.wh-authenticated #whShell textarea,body.wh-authenticated #whShell select,body.wh-authenticated #whTaskSearch{background:#fff!important;color:var(--wh-ink)!important;border:1px solid #cbd8e8!important;border-radius:10px!important;min-height:44px!important}\nbody.wh-authenticated #whShell input:focus,body.wh-authenticated #whShell textarea:focus,body.wh-authenticated #whShell select:focus{border-color:var(--wh-blue)!important;box-shadow:0 0 0 3px rgba(40,100,216,.12)!important;outline:none!important}\nbody.wh-authenticated #whShell label,body.wh-authenticated #whShell .wh-form label{color:#405873!important;font-weight:750!important}\nbody.wh-authenticated #whShell .wh-pill,body.wh-authenticated #whShell .wh-opportunity-status{background:#edf3ff!important;border:1px solid #d8e5f7!important;color:#315b9e!important;font-weight:800!important}\nbody.wh-authenticated #whShell .wh-opportunity-status.live,body.wh-authenticated #whShell .wh-wallet-page-tag{background:#e8f7f4!important;border-color:#ccebe5!important;color:#087c70!important}\nbody.wh-authenticated #whShell .wh-opportunity-icon{background:#edf3ff!important;border-color:#d8e5f7!important;color:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-empty{background:#fff!important;border:1px dashed #cbd8e8!important;border-radius:14px!important;color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-notice,body.wh-authenticated #whShell .notice{background:#eaf8f6!important;color:#176b69!important;border:1px solid #c9e9e3!important;border-left:4px solid var(--wh-teal)!important;border-radius:11px!important}\nbody.wh-authenticated #whShell .wh-table{border-collapse:separate!important;border-spacing:0!important;overflow:hidden!important;border:1px solid var(--wh-line)!important;border-radius:12px!important;background:#fff!important}\nbody.wh-authenticated #whShell .wh-table th{background:#edf3fb!important;color:#34516f!important;font-weight:850!important}\nbody.wh-authenticated #whShell .wh-table td{background:#fff!important;color:#536b82!important;border-color:#e5ecf4!important}\nbody.wh-authenticated #whShell .wh-header-membership,body.wh-authenticated #whShell .wh-wallet-membership{background:#f5f8fd!important;border:1px solid var(--wh-line)!important;color:var(--wh-ink)!important;box-shadow:none!important}\nbody.wh-authenticated #whShell .wh-header-membership strong{color:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell .wh-header-progress,body.wh-authenticated #whShell .wh-progress-track{background:#e3ebf5!important}\nbody.wh-authenticated #whShell .wh-header-progress span,body.wh-authenticated #whShell .wh-progress-track span{background:linear-gradient(90deg,var(--wh-blue),var(--wh-teal))!important}\nbody.wh-authenticated #whShell .wh-level-badge{background:#f1f6ff!important;border-color:#d6e3f5!important;color:#315b9e!important}\nbody.wh-authenticated #whShell .wh-level-badge.gold{background:#f1f6ff!important;border-color:#d6e3f5!important;color:#315b9e!important}\nbody.wh-authenticated #whShell .wh-wallet-panel .wallet-balance-grid>.stat{background:#f7faff!important;border:1px solid #e0e9f4!important;border-radius:13px!important;box-shadow:none!important}\nbody.wh-authenticated #whShell .wh-wallet-panel .wallet-balance-grid>.stat:first-child{border-top:3px solid var(--wh-teal)!important}\nbody.wh-authenticated #whShell .wh-wallet-panel .wallet-balance-grid>.stat:last-child{border-top:3px solid var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-wallet-panel #withdrawForm{background:#fff!important;border:1px solid var(--wh-line)!important;border-radius:14px!important;box-shadow:none!important}\nbody.wh-authenticated #whShell .wh-wallet-guide>article{background:#fff!important;border-color:var(--wh-line)!important;color:var(--wh-ink)!important}\nbody.wh-authenticated #whShell .wh-wallet-guide-icon{background:#edf3ff!important;color:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-wallet-note{background:#eaf8f6!important;color:#176b69!important;border-color:#c9e9e3!important}\nbody.wh-authenticated #whShell .wh-member-earth{background:linear-gradient(115deg,#2864d8 0%,#3479df 52%,#0d9c91 100%)!important;border:0!important;border-radius:18px!important;box-shadow:0 14px 32px rgba(40,100,216,.17)!important;animation:none!important}\nbody.wh-authenticated #whShell .wh-member-earth:after{background:radial-gradient(circle at 85% 20%,rgba(255,255,255,.2),transparent 34%)!important}\nbody.wh-authenticated #whShell .wh-member-earth-kicker{color:#dceaff!important}\nbody.wh-authenticated #whShell .wh-member-earth h2,body.wh-authenticated #whShell .wh-member-earth-promise b{color:#fff!important}\nbody.wh-authenticated #whShell .wh-member-earth p,body.wh-authenticated #whShell .wh-member-earth-promise span{color:rgba(255,255,255,.9)!important}\nbody.wh-authenticated #whShell .wh-member-earth-pills span{background:rgba(255,255,255,.14)!important;border-color:rgba(255,255,255,.3)!important;color:#fff!important}\nbody.wh-authenticated #whShell .wh-home-welcome h2,body.wh-authenticated #whShell .wh-home-section-head h3{color:var(--wh-ink)!important}\nbody.wh-authenticated #whShell .wh-home-welcome p{color:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-home-balance{background:#fff!important;border-color:var(--wh-line)!important}\nbody.wh-authenticated #whShell .wh-home-balance.available{border-top-color:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-home-balance.pending{border-top-color:var(--wh-teal)!important}\nbody.wh-authenticated #whShell .wh-home-opportunity{background:linear-gradient(115deg,#edf4ff,#effaf9)!important;border-color:#d8e6f3!important}\nbody.wh-authenticated #whShell .wh-home-opportunity h3{color:#244f91!important}\nbody.wh-authenticated #whShell .wh-home-opportunity-mark{background:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-home-status{background:#eaf8f1!important;border-color:#ccebdd!important;color:#23764f!important}\nbody.wh-authenticated #whShell .wh-home-quick button{background:#f4f7fc!important;color:#34516f!important;border-color:#e1e9f3!important}\nbody.wh-authenticated #whShell .wh-home-quick button b{color:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-membership-plan.recommended{background:linear-gradient(160deg,#effaf9,#fff)!important;border-color:var(--wh-teal)!important}\nbody.wh-authenticated #whShell .wh-membership-price{color:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell .wh-chart svg text{fill:var(--wh-muted)!important}\nbody.wh-authenticated #whShell .wh-chart svg line{stroke:#e1e9f2!important}\nbody.wh-authenticated #whShell .wh-chart-legend .credit{background:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-chart-legend .debit{background:var(--wh-teal)!important}\nbody.wh-authenticated #whShell .wh-profile-avatar,body.wh-authenticated #whShell .wh-avatar{background:#edf3ff!important;color:var(--wh-blue)!important}\nbody.wh-authenticated #whShell .wh-profile-form,body.wh-authenticated #whShell .wh-settings-card{background:#fff!important;border-color:var(--wh-line)!important}\nbody.wh-authenticated #whShell .wh-form fieldset{border-color:var(--wh-line)!important}\nbody.wh-authenticated #whShell a{color:var(--wh-blue-deep)!important}\nbody.wh-authenticated #whShell a:hover{color:var(--wh-teal)!important}\nbody.wh-authenticated #whShell .wh-danger,body.wh-authenticated #whShell button.wh-danger{background:#fff1f1!important;color:#a23f4b!important;border-color:#f0d4d7!important;box-shadow:none!important}\n@media(max-width:760px){\n body.wh-authenticated #whShell>.wh-head{padding:9px 12px!important;background:#fff!important}\n body.wh-authenticated #whShell>.wh-nav{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:12px!important;width:min(330px,88vw)!important;max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;background:#fff!important;border-right:1px solid var(--wh-line)!important;box-shadow:18px 0 48px rgba(35,69,118,.16)!important}\n body.wh-authenticated #whShell>.wh-nav button{display:flex!important;width:100%!important;min-height:44px!important;justify-content:flex-start!important;white-space:normal!important;font-size:13px!important}\n body.wh-authenticated #whShell>.wh-nav .wh-nav-icon{display:inline-grid!important}\n body.wh-authenticated #whShell>.wh-content{padding:14px 12px max(18px,env(safe-area-inset-bottom))!important}\n body.wh-authenticated #whShell .wh-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}\n body.wh-authenticated #whShell .wh-home-lower{grid-template-columns:minmax(0,1fr)!important}\n}\n@media(max-width:420px){\n body.wh-authenticated #whShell .wh-grid{grid-template-columns:minmax(0,1fr)!important}\n body.wh-authenticated #whShell .wh-home-balances{grid-template-columns:repeat(2,minmax(0,1fr))!important}\n body.wh-authenticated #whShell .wh-home-stats{grid-template-columns:repeat(2,minmax(0,1fr))!important}\n}\n";
 visualStyle.textContent+=`
/* Compact profile identity: the member's photo is the right-most header control. */
body.wh-authenticated #whShell>.wh-head{display:flex!important;align-items:center!important;gap:12px!important}
body.wh-authenticated #whShell .wh-header-actions{display:flex!important;align-items:center!important;gap:9px!important;margin-left:auto!important;flex:0 0 auto!important}
body.wh-authenticated #whShell .wh-header-profile{display:grid!important;place-items:center!important;width:44px!important;height:44px!important;min-width:44px!important;padding:3px!important;border-radius:50%!important;background:#edf3ff!important;border:1px solid #d7e3f4!important}
body.wh-authenticated #whShell .wh-header-profile>span:not(.wh-header-avatar){display:none!important}
body.wh-authenticated #whShell .wh-header-avatar{display:grid!important;place-items:center!important;position:relative!important;width:36px!important;height:36px!important;flex:0 0 36px!important;overflow:hidden!important;border-radius:50%!important;background:#e7effb!important;color:#2457a6!important;font-size:14px!important;font-weight:900!important}
body.wh-authenticated #whShell .wh-header-avatar img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;border-radius:50%!important}
body.wh-authenticated #whShell .wh-header-avatar img[hidden]{display:none!important}
.wh-profile-hero{display:flex;align-items:center;gap:16px;margin:0 0 18px;padding:16px;border:1px solid #dce6f2;border-radius:15px;background:linear-gradient(110deg,#f7faff,#eff8f8)}
.wh-profile-photo-frame{position:relative;display:grid;place-items:center;flex:0 0 86px;width:86px;height:86px;overflow:hidden;border:3px solid #fff;border-radius:50%;background:#dce9fa;color:#2457a6;font-size:30px;font-weight:900;box-shadow:0 2px 12px rgba(28,67,112,.12)}
.wh-profile-photo-frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
.wh-profile-photo-frame img[hidden]{display:none}
.wh-profile-hero-copy{display:grid;gap:6px;min-width:0}
.wh-profile-hero-copy strong{color:#172b45;font-size:15px;font-weight:850}
.wh-profile-hero-copy small{color:#60748b;font-size:11px;line-height:1.45}
.wh-profile-photo-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:3px}
.wh-profile-file-label{display:inline-flex!important;align-items:center;justify-content:center;min-height:34px;padding:7px 11px;border:1px solid #d2dfed;border-radius:9px;background:#fff;color:#31557d!important;font-size:11px!important;font-weight:800!important;cursor:pointer}
body.wh-authenticated #whShell #whUploadProfilePhoto{min-height:34px!important;padding:7px 12px!important;border-radius:9px!important;font-size:11px!important}
body.wh-authenticated #whShell #whUploadProfilePhoto:disabled{opacity:.48!important;cursor:not-allowed!important}
body.wh-authenticated #whShell #whProfilePhotoMsg{margin:0!important;font-size:11px!important}
body.wh-authenticated #whShell #wh-settings>.wh-card{margin:0 0 11px!important;padding:15px!important;border:1px solid #dce6f2!important;border-radius:14px!important;box-shadow:0 3px 12px rgba(24,48,78,.04)!important}
body.wh-authenticated #whShell #wh-settings>.wh-card h2{margin:4px 0 5px!important;font-size:19px!important;letter-spacing:-.025em!important}
body.wh-authenticated #whShell #wh-settings>.wh-card h3{margin:0 0 6px!important;font-size:14px!important}
body.wh-authenticated #whShell #wh-settings>.wh-card>p{margin:5px 0 10px!important;font-size:11px!important;line-height:1.5!important}
body.wh-authenticated #whShell #wh-settings #whSettingsSummary .wh-stat{padding:10px 12px!important;border-radius:10px!important;box-shadow:none!important}
body.wh-authenticated #whShell #wh-settings #whSettingsSummary .wh-stat small{font-size:10px!important}
body.wh-authenticated #whShell #wh-settings #whSettingsSummary .wh-stat strong{font-size:14px!important}
body.wh-authenticated #whShell #wh-settings #whSettingsPassword{max-width:460px!important;gap:8px!important}
body.wh-authenticated #whShell #wh-settings #whSettingsPassword label{gap:4px!important;font-size:11px!important}
body.wh-authenticated #whShell #wh-settings #whSettingsPassword input{min-height:36px!important;padding:8px 10px!important;font-size:12px!important}
body.wh-authenticated #whShell #wh-settings button{min-height:33px!important;width:auto!important;padding:7px 11px!important;border-radius:8px!important;font-size:11px!important;box-shadow:none!important}
body.wh-authenticated #whShell #wh-settings ul{margin:7px 0 10px!important;padding-left:18px!important;color:#53677f!important;font-size:11px!important;line-height:1.6!important}
@media(max-width:600px){
 body.wh-authenticated #whShell>.wh-head{gap:8px!important;padding:7px 9px!important}
 body.wh-authenticated #whShell .wh-header-actions{gap:6px!important}
 body.wh-authenticated #whShell .wh-header-profile{width:39px!important;height:39px!important;min-width:39px!important}
 body.wh-authenticated #whShell .wh-header-avatar{width:31px!important;height:31px!important;flex-basis:31px!important}
 .wh-profile-hero{gap:11px;padding:12px}
 .wh-profile-photo-frame{width:70px;height:70px;flex-basis:70px}
}
`;
document.head.appendChild(visualStyle);
 const accountIdentityStyle=document.createElement("style");
 accountIdentityStyle.textContent=`
 body.wh-authenticated #whShell .wh-account-identity{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:3px!important;min-width:0!important;margin:0!important;}
 body.wh-authenticated #whShell .wh-account-identity #whGreeting{display:block!important;max-width:min(52vw,420px)!important;margin:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;font-size:17px!important;line-height:1.2!important;font-weight:850!important;letter-spacing:-.025em!important;color:#172b45!important;}
 body.wh-authenticated #whShell .wh-verification-status{display:inline-flex!important;align-items:center!important;gap:4px!important;min-height:17px!important;font-size:10px!important;line-height:1.2!important;font-weight:750!important;letter-spacing:.01em!important;}
 body.wh-authenticated #whShell .wh-verification-status.is-verified{color:#16815b!important;}
 body.wh-authenticated #whShell .wh-verification-status.is-unverified{color:#b66a16!important;}
 @media(max-width:480px){body.wh-authenticated #whShell .wh-account-identity #whGreeting{max-width:44vw!important;font-size:15px!important;}body.wh-authenticated #whShell .wh-verification-status{font-size:9px!important;}}
 `;
 document.head.appendChild(accountIdentityStyle);
 // Final member-workspace polish: consistent spacing, accessible drawer and
 // responsive cards without changing account, wallet, task or provider logic.
 const workspacePolishStyle=document.createElement("style");
 workspacePolishStyle.textContent=`
  body.wh-authenticated #whShell{width:100%;max-width:100%;min-width:0;background:#f3f7fd!important;color:#172b45!important}
  body.wh-authenticated #whShell>.wh-head{position:relative;z-index:3001;display:flex;align-items:center;gap:12px;min-height:66px;padding:10px clamp(12px,2.4vw,28px)!important}
  body.wh-authenticated #whShell .wh-menu-toggle{display:inline-flex;align-items:center;justify-content:center;flex:0 0 42px;width:42px;height:42px;min-height:42px;border-radius:12px;font-size:19px;font-weight:800}
  body.wh-authenticated #whShell .wh-account-identity{flex:1 1 auto;min-width:0}
  body.wh-authenticated #whShell .wh-header-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex:0 0 auto;min-width:0}
  body.wh-authenticated #whShell .wh-header-action{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:7px 11px;border-radius:11px;font-size:12px;font-weight:750}
  body.wh-authenticated #whShell>.wh-nav{position:fixed!important;top:calc(env(safe-area-inset-top) + 74px)!important;left:12px!important;bottom:12px!important;width:min(340px,calc(100vw - 24px))!important;height:auto!important;max-height:calc(100dvh - 86px - env(safe-area-inset-top))!important;padding:16px 14px 22px!important;gap:12px!important;border:1px solid #dce6f2!important;border-radius:18px!important;background:#fff!important;box-shadow:0 24px 70px rgba(23,43,69,.2)!important;z-index:3003!important;overscroll-behavior:contain}
  body.wh-authenticated #whShell.wh-menu-open:before{content:"";position:fixed;inset:0;z-index:3002;background:rgba(21,39,63,.28);backdrop-filter:blur(2px);pointer-events:none}
  body.wh-authenticated #whShell>.wh-nav .wh-nav-group{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;width:100%!important;padding:0 0 11px!important;border-bottom:1px solid #edf1f6!important}
  body.wh-authenticated #whShell>.wh-nav .wh-nav-heading{display:block!important;padding:5px 10px 7px!important;color:#8191a5!important;font-size:10px!important;font-weight:850!important;letter-spacing:1.1px!important}
  body.wh-authenticated #whShell>.wh-nav button{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-height:43px!important;height:auto!important;padding:7px 10px!important;border:1px solid transparent!important;border-radius:10px!important;background:transparent!important;color:#405873!important;font-size:13px!important;line-height:1.3!important;text-align:left!important;white-space:normal!important}
  body.wh-authenticated #whShell>.wh-nav button.active{background:#edf3ff!important;border-color:#d7e4fa!important;color:#2457a6!important}
  body.wh-authenticated #whShell>.wh-nav a.wh-nav-link{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-height:43px!important;padding:7px 10px!important;border:1px solid transparent!important;border-radius:10px!important;background:transparent!important;color:#405873!important;font-size:13px!important;line-height:1.3!important;text-align:left!important;text-decoration:none!important}
  body.wh-authenticated #whShell .wh-nav-icon{display:inline-grid!important;flex:0 0 28px!important;width:28px!important;height:28px!important;place-items:center!important;border-radius:9px!important;background:#edf3ff!important;color:#2864d8!important}
  body.wh-authenticated #whShell>.wh-content{width:100%;max-width:1480px;margin:0 auto;padding:clamp(14px,2.3vw,28px)!important}
  body.wh-authenticated #whShell .wh-page{min-width:0}
  body.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,body.wh-authenticated #whShell .wh-dashboard-panel{min-width:0;border-radius:16px!important}
  body.wh-authenticated #whShell .wh-card{padding:clamp(14px,1.8vw,20px)!important;margin:0 0 14px}
  body.wh-authenticated #whShell .wh-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))}
  body.wh-authenticated #whShell .wh-form{width:100%;max-width:720px}
  body.wh-authenticated #whShell :is(button,a,input,select,textarea,[tabindex]):focus-visible{outline:3px solid rgba(40,100,216,.28)!important;outline-offset:2px!important}
  @media(max-width:760px){
   body.wh-authenticated #whShell>.wh-head{gap:8px!important;min-height:60px;padding:8px 11px!important}
   body.wh-authenticated #whShell .wh-menu-toggle{flex-basis:40px;width:40px;height:40px;min-height:40px}
   body.wh-authenticated #whShell .wh-account-identity #whGreeting{max-width:42vw!important;font-size:15px!important}
   body.wh-authenticated #whShell .wh-header-action{min-width:38px;width:38px;height:38px;min-height:38px;padding:5px;font-size:0}
   body.wh-authenticated #whShell .wh-header-action span,body.wh-authenticated #whShell .wh-header-action b{font-size:15px}
   body.wh-authenticated #whShell>.wh-nav{top:calc(env(safe-area-inset-top) + 66px)!important;left:8px!important;bottom:8px!important;width:min(320px,calc(100vw - 16px))!important;max-height:calc(100dvh - 74px - env(safe-area-inset-top))!important;padding:14px 12px 20px!important}
   body.wh-authenticated #whShell>.wh-content{padding:14px 12px max(20px,env(safe-area-inset-bottom))!important}
   body.wh-authenticated #whShell .wh-home-balances{grid-template-columns:repeat(2,minmax(0,1fr))}
   body.wh-authenticated #whShell .wh-home-lower{grid-template-columns:1fr}
   body.wh-authenticated #whShell .wh-opportunity-grid{grid-template-columns:1fr}
   body.wh-authenticated #whShell .wh-membership-plans{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media(max-width:390px){
   body.wh-authenticated #whShell .wh-account-identity #whGreeting{max-width:36vw!important;font-size:14px!important}
   body.wh-authenticated #whShell .wh-header-action{width:34px;min-width:34px}
   body.wh-authenticated #whShell .wh-membership-plans{grid-template-columns:1fr}
   body.wh-authenticated #whShell .wh-home-stats{gap:6px}
  }
  @media(prefers-reduced-motion:reduce){body.wh-authenticated #whShell *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
 `;
 document.head.appendChild(workspacePolishStyle);
 const professionalRefreshLink=document.createElement("link");
 professionalRefreshLink.rel="stylesheet";
 professionalRefreshLink.href="/professional-refresh.css?v=20261226-brandmark";
 document.head.appendChild(professionalRefreshLink);
 const shell=document.createElement("section");shell.id="whShell";shell.className="wh-shell";
 shell.innerHTML=`<header class="wh-head" aria-label="Member account header"><button class="wh-menu-toggle" id="whMenuToggle" type="button" aria-label="Open navigation menu" aria-controls="whNavigation" aria-expanded="false">☰</button><div class="wh-brand-block wh-account-identity"><h2 id="whGreeting">Welcome</h2><span id="whVerificationStatus" class="wh-verification-status" aria-live="polite">Checking account status…</span><p id="whHeaderUsername" class="wh-header-username"></p></div><div class="wh-header-actions"><button type="button" class="wh-header-action wh-header-notifications" data-wh="updates" aria-label="Notifications" title="Notifications"><span class="wh-header-icon" aria-hidden="true">♧</span><span class="wh-header-action-label">Notifications</span><b id="whHeaderNotificationCount" aria-live="polite" hidden></b></button><button type="button" class="wh-header-action wh-header-profile" data-wh="profile" aria-label="Open your profile" title="Profile and account"><span class="wh-header-avatar"><img id="whHeaderAvatarImage" alt="" hidden><span id="whHeaderAvatarFallback">M</span></span><span class="wh-header-profile-label">Account</span></button></div></header>
 <nav class="wh-nav wh-nav-organized" id="whNavigation" aria-label="Member navigation">
  <div class="wh-nav-group"><div class="wh-nav-heading">OVERVIEW</div><button data-wh="overview" class="active"><span class="wh-nav-icon">⌂</span><span>Overview</span></button><button data-wh="tasks" data-wh-daily-login="true"><span class="wh-nav-icon">◷</span><span>Daily Login</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">LEARN &amp; RESOURCES</div><button data-wh="academy"><span class="wh-nav-icon">🎓</span><span>WORKHUB Academy</span></button><button data-wh="cv-builder"><span class="wh-nav-icon">📄</span><span>CV Builder</span></button><button data-wh="portfolio"><span class="wh-nav-icon">🧩</span><span>Digital Portfolio</span></button><button data-wh="interview-practice"><span class="wh-nav-icon">🎤</span><span>Interview Practice</span></button><button data-wh="cover-letter"><span class="wh-nav-icon">✉️</span><span>Cover Letter Builder</span></button><a class="wh-nav-link" href="/resources.html"><span class="wh-nav-icon">📚</span><span>Guides &amp; Resources</span></a></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">DIGITAL OPPORTUNITIES</div><button data-wh="tasks"><span class="wh-nav-icon">🔎</span><span>Explore Opportunities</span></button><button data-wh="partner-opportunities"><span class="wh-nav-icon">↗</span><span>Partner Opportunities</span></button><button data-wh="tracker"><span class="wh-nav-icon">📌</span><span>Opportunity Tracker</span></button><button data-wh="work"><span class="wh-nav-icon">🗂</span><span>My Applications</span></button><button data-wh="work"><span class="wh-nav-icon">✓</span><span>My Tasks</span></button><button data-wh="work"><span class="wh-nav-icon">📤</span><span>Submit Work</span></button><button data-wh="work"><span class="wh-nav-icon">◷</span><span>Submission History</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">ACCOUNT BALANCE</div><button data-wh="wallet"><span class="wh-nav-icon">💰</span><span>My Earnings</span></button><button data-wh="wallet"><span class="wh-nav-icon">↗</span><span>Withdrawals</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">PARTNER OFFERS</div><button data-wh="providers"><span class="wh-nav-icon">◇</span><span>Partner Offers &amp; Surveys</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">EARN WITH SOCIAL MEDIA</div><button data-wh="social"><span class="wh-nav-icon">📣</span><span>Post &amp; Earn</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">COMMUNITY</div><button data-wh="growth"><span class="wh-nav-icon">🏆</span><span>Progress &amp; Challenges</span></button></div>
  <div class="wh-nav-group"><div class="wh-nav-heading">ACCOUNT</div><button data-wh="updates"><span class="wh-nav-icon">🔔</span><span>Notifications</span><span class="wh-nav-count" id="whUnreadCount" aria-label="unread notifications"></span></button><button data-wh="settings"><span class="wh-nav-icon">⚙</span><span>Account Settings</span></button><button data-wh="support"><span class="wh-nav-icon">💬</span><span>Help and Support</span></button><button data-wh="profile"><span class="wh-nav-icon">👤</span><span>My Profile</span></button></div>
  </nav><div class="wh-content"><header class="wh-page-context" aria-live="polite"><div class="wh-page-context-crumb">WORKHUB <span>/</span> <span id="whPageCrumb">OVERVIEW</span></div><h1 id="whPageTitle">Overview</h1><p id="whPageDescription">Explore practical learning, useful guides and current digital opportunities.</p></header>
 <section class="wh-page active" id="wh-overview">
  <section class="wh-member-earth" aria-label="WORKHUB learning and opportunities">
   <div class="wh-member-earth-copy">
    <span class="wh-member-earth-kicker">LEARN · EXPLORE · GROW</span>
    <h2 id="whHomeTitle">Welcome to WORKHUB</h2>
    <p>Build practical digital skills, find useful guidance and explore genuine online opportunities. WORKHUB brings learning and opportunity discovery together, with clear requirements and transparent participation information.</p>
    <div class="wh-member-earth-pills"><span>Practical learning</span><span>Useful guides</span><span>Clear opportunity terms</span></div>
   </div>
   <aside class="wh-member-earth-promise"><b>Make your next move count.</b><span>Learn at your pace. Explore opportunities thoughtfully. Build your digital confidence.</span></aside>
  </section>
  <section class="wh-card wh-home-learning">
   <div class="wh-home-section-head"><div><span class="wh-kicker">START WITH LEARNING</span><h3>Build knowledge before you take the next step</h3></div><button type="button" class="wh-home-link" data-wh="academy">Open Academy →</button></div>
   <p class="wh-muted">Explore practical lessons and straightforward guides designed to help you navigate online work, digital skills and common internet opportunities more confidently.</p>
   <div class="wh-grid">
    <article class="wh-card"><span class="wh-kicker">WORKHUB ACADEMY</span><h4>Learn practical digital skills</h4><p class="wh-muted">Follow structured learning tracks and check your understanding with assessments.</p><button type="button" class="wh-action wh-secondary" data-wh="academy">Explore learning tracks →</button></article>
    <article class="wh-card"><span class="wh-kicker">FREE RESOURCE LIBRARY</span><h4>Read useful online guides</h4><p class="wh-muted">Learn how to assess online opportunities, recognize scams and understand task requirements.</p><a class="wh-action wh-secondary" href="/resources.html">Browse guides and resources →</a></article>
    <article class="wh-card"><span class="wh-kicker">ONLINE SAFETY</span><h4>Protect yourself online</h4><p class="wh-muted">Understand warning signs, protect your accounts and verify opportunities before sharing information.</p><a class="wh-action wh-secondary" href="/spot-fake-online-jobs-kenya.html">Read the safety guide →</a></article>
   </div>
  </section>
  <section class="wh-card wh-member-learning-tracker" aria-labelledby="whLearningTrackerTitle">
   <div class="wh-home-section-head"><div><span class="wh-kicker">YOUR LEARNING JOURNEY</span><h3 id="whLearningTrackerTitle">Your learning progress</h3></div><button type="button" class="wh-home-link" data-wh="academy">Open Academy →</button></div>
   <p class="wh-muted">See how far you have progressed across your learning tracks. Progress updates when you complete lessons in WORKHUB Academy.</p>
   <div id="whLearningTracker" aria-live="polite"><p class="wh-muted">Loading your learning progress…</p></div>
  </section>
  <section class="wh-home-opportunity">
   <div class="wh-home-opportunity-copy">
    <span class="wh-kicker">EXPLORE DIGITAL OPPORTUNITIES</span>
    <h3>Find opportunities that match your interests and eligibility</h3>
    <p>Explore independently reviewed WORKHUB assignments and learn about optional partner experiences in their separate section. Availability, eligibility and requirements vary. Review the details before participating; opportunities do not guarantee income.</p>
    <div class="wh-dashboard-actions"><button type="button" data-wh="tasks">Explore opportunities</button><button type="button" class="wh-secondary" data-wh="providers">View optional partner experiences</button></div>
   </div>
   <div class="wh-home-opportunity-mark" aria-hidden="true">↗</div>
  </section>
  <div class="wh-home-section-head"><div><span class="wh-kicker">YOUR ACTIVITY</span><h3>Learning and participation overview</h3></div><button type="button" class="wh-home-link" data-wh="work">View activity →</button></div>
  <div class="wh-grid wh-home-stats" id="whStats"></div>
  <section class="wh-card wh-home-account">
   <div class="wh-home-section-head"><div><span class="wh-kicker">ACCOUNT SUMMARY</span><h3>Your WORKHUB account</h3></div><button type="button" class="wh-home-link" data-wh="wallet">Open account details →</button></div>
   <div class="wh-home-balances">
    <article class="wh-home-balance available"><span>Available balance</span><strong id="whHomeAvailable">KSh 0</strong><small>Approved funds available under the account terms</small></article>
    <article class="wh-home-balance pending"><span>Pending balance</span><strong id="whHomePending">KSh 0</strong><small>Awaiting applicable review or provider confirmation</small></article>
   </div>
   <div class="wh-dashboard-actions"><button type="button" data-wh="wallet">View account activity</button><button type="button" class="wh-secondary" data-wh="updates">View notifications</button></div>
  </section>
  <div class="wh-home-lower">
   <article class="wh-card wh-home-quick"><span class="wh-kicker">QUICK ACCESS</span><h3>Explore WORKHUB</h3><button type="button" data-wh="academy"><span>Learning &amp; Academy</span><b>→</b></button><a href="/resources.html">Guides &amp; resource library →</a><button type="button" data-wh="tasks"><span>Digital opportunities</span><b>→</b></button><button type="button" data-wh="work"><span>My participation</span><b>→</b></button></article>
   <article class="wh-card wh-home-support"><span class="wh-kicker">MEMBER SUPPORT</span><h3>Need a hand?</h3><p>Contact the WORKHUB team through your secure support centre and track your request, or email <a href="mailto:support@workhub.co.ke">support@workhub.co.ke</a>.</p><button type="button" class="wh-action" data-wh="support">Open support centre →</button></article>
  </div>
  <div class="wh-card"><div class="wh-row"><div><span class="wh-kicker">RECENT ACCOUNT ACTIVITY</span><h3>Latest updates</h3></div><button type="button" class="wh-home-link" data-wh="wallet">View account details</button></div><div id="whTrend" class="wh-chart"></div><div id="whActivity"></div></div>
 </section>
 <section class="wh-page" id="wh-tasks"><div class="wh-task-market">
<div class="wh-task-market-hero"><div><span class="wh-kicker">CURATED DIGITAL OPPORTUNITIES</span><h2>Explore your next opportunity</h2><p>Browse independently sourced WORKHUB assignments and review the purpose, eligibility, requirements and participation terms before you join. Optional partner-hosted experiences are kept in their own separate area. Availability varies, and no opportunity guarantees income.</p></div><div class="wh-task-market-trust"><b>Free to join</b><span>No access fees or deposits</span></div></div><div class="wh-task-controls"><label class="wh-task-search-label" for="whTaskSearch">Search assignments</label><input id="whTaskSearch" type="search" placeholder="Search by task title, description or category…"><div class="wh-task-control-row"><span class="wh-task-filter-label">Browse by category</span><select id="whTaskSort" aria-label="Sort assignments"><option value="recommended">Recommended</option><option value="reward">Highest reward</option><option value="closing">Closing soon</option></select></div><div id="whTaskCategories" class="wh-task-categories" aria-label="Task categories"></div><p id="whTaskCount" class="wh-task-count" aria-live="polite"></p></div><div id="whTaskList"><div class="wh-empty">WORKHUB displays only reviewed, published and fully funded assignments here. Your available list refreshes from the live task board.</div></div><p id="whTaskMsg" class="wh-muted" role="status"></p></div></section>
 <section class="wh-page" id="wh-partner-opportunities"><div class="wh-task-market"><div class="wh-task-market-hero"><div><span class="wh-kicker">OPTIONAL PARTNER EXPERIENCES</span><h2>Partner opportunities</h2><p>Explore campaigns that have passed WORKHUB eligibility, permission and funding checks. Participation is optional. Review each campaign’s terms before continuing.</p></div><div class="wh-task-market-trust"><b>Optional participation</b><span>Eligibility and approval rules apply</span></div></div><div id="whPartnerCampaignList"><div class="wh-empty">Loading eligible partner opportunities…</div></div><p id="whPartnerCampaignStatus" class="wh-muted" role="status" aria-live="polite"></p></div></section>
 <section class="wh-page" id="wh-providers">
 <div class="wh-card" data-wh-keep-intro>
  <span class="wh-kicker">PARTNER OFFERS</span>
  <h2>Choose a provider</h2>
  <p class="wh-muted">Select a partner to view its participation information and continue.</p>
 </div>
 <div class="wh-provider-picker" id="whProviderPicker" aria-label="Choose a partner provider">
  <button type="button" class="wh-provider-logo-tile" data-wh-provider-open="theoremreach" aria-controls="whTheoremReachCard"><span class="wh-provider-wordmark wh-wordmark-theorem">TheoremReach</span><span class="wh-provider-cta">Open TheoremReach</span></button>
  <button type="button" class="wh-provider-logo-tile" data-wh-provider-open="torox" aria-controls="whToroxCard"><span class="wh-provider-wordmark wh-wordmark-torox">TOROX</span><span class="wh-provider-cta">Open Torox</span></button>
  <button type="button" class="wh-provider-logo-tile" data-wh-provider-open="adswedmedia" aria-controls="whAdswedMediaCard"><span class="wh-provider-wordmark">AdSwedMedia</span><span class="wh-provider-cta">Open partner offers</span></button>
  <button type="button" class="wh-provider-logo-tile" data-wh-provider-open="rapidoreach" aria-controls="whRapidReachOffersV2Card"><span class="wh-provider-wordmark">RapidoReach</span><span class="wh-provider-cta">Open partner offers &amp; surveys</span></button>
 </div>
 <section class="wh-card" id="whTheoremReachCard" hidden>
  <button type="button" class="wh-provider-back" data-wh-provider-back>← Back to partners</button>
  <span class="wh-kicker">PARTNER SURVEYS · THEOREMREACH</span>
  <h2>TheoremReach surveys</h2>
  <p class="wh-muted">Optional provider-hosted research surveys. You choose whether to participate. TheoremReach determines survey eligibility and completion. Read the <a href="https://info.theoremreach.com/user-terms-of-use/" target="_blank" rel="noopener noreferrer">participant terms</a> and <a href="https://info.theoremreach.com/privacy-policy/" target="_blank" rel="noopener noreferrer">privacy notice</a>.</p>
  <label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600">
   <input id="whTheoremReachConsent" type="checkbox" style="width:auto;margin:3px 0 0">
   <span>I have reviewed TheoremReach’s participant terms and privacy notice and consent to the information needed to create a survey session and attribute eligible activity.</span>
  </label>
  <p id="whTheoremReachStatus" class="wh-muted" role="status" aria-live="polite">Checking provider approval…</p>
  <button type="button" class="wh-action" id="whTheoremReachOpen" disabled>Checking availability…</button>
 </section>
 <section class="wh-card" id="whRapidReachOffersV2Card" hidden>
  <span class="wh-kicker">PARTNER OFFERS · RAPIDOREACH</span>
  <h2>RapidoReach offers</h2>
  <p class="wh-muted">Explore eligible app, game, registration and other partner offers through RapidoReach. This offerwall is separate from RapidoReach surveys. Read the <a href="https://www.rapidoreach.com/privacypolicy" target="_blank" rel="noopener noreferrer">RapidoReach privacy notice</a>; campaign-specific terms are shown by the provider before participation.</p>
  <label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600">
   <input id="whRapidReachOffersConsent" type="checkbox" style="width:auto;margin:3px 0 0">
   <span>I have reviewed the RapidoReach privacy notice and consent to the information needed to create my offerwall session and show eligible offers.</span>
  </label>
  <p id="whRapidReachOffersV2Status" class="wh-muted" role="status" aria-live="polite">Checking offer placement approval…</p>
  <div class="wh-row" style="gap:10px;flex-wrap:wrap">
   <button type="button" class="wh-action" id="whRapidReachOffersV2Open" disabled>Checking availability…</button>
   <button type="button" class="wh-action wh-secondary" id="whRapidReachOffersV2Close" hidden>Close offers</button>
  </div>
  <div id="whRapidReachOffersV2FrameWrap" hidden style="width:100%;min-width:0;margin-top:14px">
   <iframe id="whRapidReachOffersV2Frame" title="RapidoReach partner offers" src="about:blank" style="display:block;width:100%;min-height:700px;height:80vh;border:0;border-radius:12px;background:#fff" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen"></iframe>
  </div>
  <p class="wh-muted">Offer rewards are recorded from verified provider callbacks. They are not automatically added to your withdrawable wallet until confirmed and reconciled by WORKHUB.</p>
 </section>
 <section class="wh-card" id="whRapidReachCard" hidden>
  <span class="wh-kicker">PARTNER SURVEYS · RAPIDOREACH</span>
  <h2>RapidoReach surveys</h2>
  <p class="wh-muted">Optional provider-hosted surveys. You choose whether to participate; the provider sets eligibility and completion rules. Read the <a href="https://www.rapidoreach.com/privacypolicy" target="_blank" rel="noopener noreferrer">RapidoReach privacy notice</a> before continuing.</p><label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600"><input id="whRapidReachConsent" type="checkbox" style="width:auto;margin:3px 0 0"><span>I have reviewed the provider’s privacy notice and consent to the information needed to create my survey session and verify eligible activity.</span></label>
  <p id="whRapidReachStatus" class="wh-muted" role="status" aria-live="polite">Checking RapidoReach availability…</p>
  <div class="wh-row" style="gap:10px;flex-wrap:wrap">
   <button type="button" class="wh-action" id="whRapidReachOpen" disabled>Loading surveys…</button>
   <button type="button" class="wh-action wh-secondary" id="whRapidReachClose" hidden>Close surveys</button>
  </div>
  <div id="whRapidReachFrameWrap" hidden style="width:100%;min-width:0;margin-top:14px">
   <iframe id="whRapidReachFrame" title="Earn rewards with RapidoReach" src="about:blank" style="display:block;width:100%;min-height:700px;height:80vh;border:0;border-radius:12px;background:#fff" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen"></iframe>
  </div>
  <p class="wh-muted">Provider-confirmed completions are verified server-to-server. Opening the survey or returning from the provider does not itself create a reward.</p>
 </section>
 <section class="wh-card" id="whToroxCard" hidden>
  <button type="button" class="wh-provider-back" data-wh-provider-back>← Back to partners</button>
  <span class="wh-kicker">PARTNER OFFERS · TOROX</span>
  <h2>Torox offers</h2>
  <p class="wh-muted">Optional partner-hosted offers. You choose whether to participate. Torox determines campaign eligibility and validates completion. Review the terms and privacy information shown by Torox before continuing. Do not use VPNs, proxies, automation, duplicate accounts or false information.</p>
  <label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600">
   <input id="whToroxConsent" type="checkbox" style="width:auto;margin:3px 0 0">
   <span>I have reviewed the provider information and consent to the data needed to create my Torox offerwall session and attribute eligible activity.</span>
  </label>
  <p id="whToroxStatus" class="wh-muted" role="status" aria-live="polite">Checking Torox placement availability…</p>
  <div class="wh-row" style="gap:10px;flex-wrap:wrap">
   <button type="button" class="wh-action" id="whToroxOpen" disabled>Checking availability…</button>
   <button type="button" class="wh-action wh-secondary" id="whToroxClose" hidden>Close offers</button>
  </div>
  <div id="whToroxFrameWrap" hidden style="width:100%;min-width:0;margin-top:14px">
   <iframe id="whToroxFrame" title="Torox partner offers" src="about:blank" style="display:block;width:100%;min-height:700px;height:80vh;border:0;border-radius:12px;background:#fff" loading="lazy" referrerpolicy="no-referrer" allow="fullscreen"></iframe>
  </div>
  <p class="wh-muted">A provider-confirmed conversion is not an automatic wallet credit. WORKHUB verifies and reconciles the provider settlement before approving a member reward.</p>
 </section>
 <section class="wh-card" id="whAdswedMediaCard" hidden>
  <button type="button" class="wh-provider-back" data-wh-provider-back>← Back to partners</button>
  <span class="wh-kicker">PARTNER OFFERS · ADSWEDMEDIA</span>
  <h2>AdSwedMedia offers</h2>
  <p class="wh-muted">Explore eligible partner campaigns provided by AdSwedMedia. Campaign availability and completion rules are determined by the provider. Review each offer's terms and privacy information before participating. Use accurate information and do not use VPNs, proxies, automation or duplicate accounts.</p>
  <label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600">
   <input id="whAdswedMediaConsent" type="checkbox" style="width:auto;margin:3px 0 0">
   <span>I have reviewed the provider information and consent to the information needed to create my AdSwedMedia session and attribute eligible activity.</span>
  </label>
  <p id="whAdswedMediaStatus" class="wh-muted" role="status" aria-live="polite">Checking AdSwedMedia placement availability…</p>
  <button type="button" class="wh-action" id="whAdswedMediaOpen" disabled>Checking availability…</button>
  <p class="wh-muted">Provider-confirmed conversions are recorded for WORKHUB review. They are not automatically added to your withdrawable wallet until verified, reconciled and supported by available provider funding.</p>
 </section>
 <section class="wh-card" id="whCpagripCard" hidden><span class="wh-kicker">PARTNER OFFERS · CPAGRIP</span><h2>CPAGrip offers</h2><p class="wh-muted">Optional provider-hosted campaigns. You decide whether to open an offer and must review the <a href="https://www.cpagrip.com/privacy.php" target="_blank" rel="noopener noreferrer">CPAGrip privacy notice</a> and the individual offer requirements before continuing.</p><label style="display:flex;gap:9px;align-items:flex-start;margin:12px 0;color:inherit;font-weight:600"><input id="whCpagripConsent" type="checkbox" style="width:auto;margin:3px 0 0"><span>I have reviewed the provider’s privacy notice and consent to the information needed to open this offerwall and attribute eligible activity.</span></label><p id="whCpagripStatus" class="wh-muted" role="status" aria-live="polite"></p><button type="button" class="wh-action" id="whCpagripOpen" hidden style="display:none">Open CPAGrip offers</button><p class="wh-muted">Completed offers are verified by the provider. Rewards remain subject to WORKHUB review, settlement and available funding before becoming withdrawable.</p></section>
<div class="wh-card wh-provider-learning-fallback" id="whProviderLearningFallback"><span class="wh-kicker">KEEP LEARNING AND EXPLORING</span><h3>No partner offers showing?</h3><p class="wh-muted">Partner opportunities vary by provider, location and eligibility, so the list may sometimes be empty. You can still build practical skills and explore official opportunity sources while partner inventory changes. WORKHUB does not guarantee that a new offer will appear.</p><div class="wh-dashboard-actions"><a class="wh-action" href="/academy.html">Explore WORKHUB Academy</a><a class="wh-action wh-secondary" href="/resources.html">Browse free learning resources</a><a class="wh-action wh-secondary" href="/opportunities.html">Explore official opportunities</a></div></div>
</section>
<section class="wh-page" id="wh-wallet"><section class="wh-wallet-page-intro"><div><span class="wh-kicker">MEMBER FINANCES</span><h2>Withdraw your earnings</h2><p>Manage your payout details, request an eligible withdrawal and track every payment from one place.</p></div><span class="wh-wallet-page-tag">Secure payout centre</span></section><section class="wh-card wh-campaign-preview" id="whCampaignEarningPreview"><div class="wh-row" style="gap:10px;align-items:flex-start;flex-wrap:wrap"><div><span class="wh-kicker">CAMPAIGN ACTIVITY</span><h3>Confirmed activity preview</h3><p class="wh-muted">A read-only view of confirmed campaign events attributed to your account and, where enabled, your publisher workspace.</p></div><span class="wh-pill">Preview only</span></div><div class="wh-row" style="gap:10px;align-items:end;flex-wrap:wrap;margin:12px 0"><label class="wh-field" style="min-width:145px;flex:1">From <input id="whCampaignPreviewFrom" type="date"></label><label class="wh-field" style="min-width:145px;flex:1">To <input id="whCampaignPreviewTo" type="date"></label><button type="button" class="wh-action wh-secondary" id="whCampaignPreviewApply">Apply dates</button><button type="button" class="wh-action wh-secondary" id="whCampaignPreviewCsv">Download CSV</button></div><div id="whCampaignPreviewStatus" class="wh-muted" role="status" aria-live="polite">Loading campaign activity…</div><h4>Member activity</h4><div id="whMemberCampaignPreview" class="wh-grid"></div><h4>Publisher activity</h4><div id="whPublisherCampaignPreview" class="wh-grid"></div><p class="wh-wallet-security-note">Confirmed conversion value is gross event value only. It is not your member reward share, a publisher payable, an available wallet balance, an invoice or proof of settlement. WORKHUB does not calculate a split here. Pending events are excluded from confirmed value.</p></section>\n <section class="wh-wallet-guide" aria-label="Withdrawal process"><article><span class="wh-wallet-guide-icon">①</span><div><b>Check your balance</b><p>Only approved and available earnings count toward withdrawal eligibility.</p></div></article><article><span class="wh-wallet-guide-icon">②</span><div><b>Choose your payout</b><p>Register a payout method, then choose it when you request a withdrawal.</p></div></article><article><span class="wh-wallet-guide-icon">③</span><div><b>Track your request</b><p>Follow your withdrawal status and payment records in your account activity.</p></div></article></section><div id="whWalletMount"></div><div class="wh-wallet-history-card"><div class="wh-row"><div><h3>Account statement</h3><p class="wh-muted">Download a record of your wallet activity.</p></div><button class="wh-action wh-secondary" id="whStatement">Download statement</button></div><div id="whWalletHistoryMount"></div></div></section>
 <section class="wh-page" id="wh-work"><div class="wh-card"><span class="wh-kicker">YOUR ASSIGNMENTS</span><h2>Active tasks</h2><p class="wh-muted">Complete each task using its instructions and submit your own work for review.</p><div id="whActiveTasks"><div class="wh-empty">Loading your active tasks…</div></div></div><div class="wh-card"><span class="wh-kicker">TRACK YOUR PROGRESS</span><h2>Applications and submissions</h2><div id="whSubmissionSummary" class="wh-grid" aria-live="polite"></div><div class="wh-row" style="gap:12px;flex-wrap:wrap;margin:12px 0"><label class="wh-muted" for="whSubmissionFilter">Filter submissions</label><select id="whSubmissionFilter" aria-label="Filter submissions"><option value="all">All statuses</option><option value="pending">Awaiting review</option><option value="under_review">Under review</option><option value="approved">Approved</option><option value="rejected">Not approved</option></select></div><label class="wh-muted" for="whSubmissionSearch">Search by task or review note</label><input id="whSubmissionSearch" type="search" maxlength="120" placeholder="Search your submissions…" autocomplete="off" style="width:100%;margin:6px 0 12px"><div id="whSubmissionHistory"><div class="wh-empty">Loading submission history…</div></div></div>
 </section>
 <section class="wh-page" id="wh-tracker">
  <div class="wh-card"><span class="wh-kicker">YOUR PRIVATE OPPORTUNITY LIST</span><h2>Keep every application organised</h2><p class="wh-muted">Save jobs, internships, scholarships, training and other genuine opportunities. Track deadlines and update your progress. Your notes and records are private to your account.</p></div>
  <div class="wh-card"><h3>Add an opportunity</h3><form id="whTrackerForm" class="wh-form wh-tracker-form"><label>Opportunity title<input name="title" required minlength="3" maxlength="180" placeholder="e.g. Junior Digital Marketing Internship"></label><label>Organisation<input name="organisation" required minlength="2" maxlength="180" placeholder="Organisation or provider name"></label><label>Official source URL<input name="sourceUrl" type="url" required placeholder="https://..."></label><label>Application URL (optional)<input name="applicationUrl" type="url" placeholder="https://..."></label><label>Deadline (optional)<input name="deadline" type="date"></label><label>Private notes (optional)<textarea name="notes" rows="3" maxlength="4000" placeholder="Eligibility, documents needed, contact notes…"></textarea></label><div class="wh-tracker-actions"><button type="submit" class="wh-action">Save opportunity</button><span id="whTrackerStatus" class="wh-muted" role="status"></span></div></form></div>
  <div class="wh-card"><div class="wh-row"><div><span class="wh-kicker">APPLICATION PIPELINE</span><h3>Saved opportunities</h3></div><button type="button" class="wh-action wh-secondary" id="whTrackerRefresh">Refresh</button></div><div id="whOpportunityTracker"><div class="wh-empty">Loading your saved opportunities…</div></div></div>
 </section>
 <section class="wh-page" id="wh-social"><div class="wh-card"><span class="wh-kicker">WORKHUB POST &amp; EARN</span><h2>Share campaign content. Earn after verification.</h2><p>Choose a funded WORKHUB campaign, post the supplied photo or video on the specified social platform, follow the caption and instructions, then submit your public post link and a screenshot of its views.</p><p><b>How payment works:</b> WORKHUB reviews your proof, waits at least 24 hours, then checks that the post is still public and meets the campaign rules. WORKHUB aims to complete the review within 24–48 hours. Approved rewards are added to your available earnings balance.</p><p class="wh-muted">Only genuine public posts qualify. Do not delete, hide or change the post during verification. Use your own social account and follow the platform’s rules and any required paid-promotion disclosure.</p><div id="whSocialStats" class="wh-grid"></div><p id="whSocialMsg" class="wh-muted" role="status"></p><h3>Available campaigns</h3><div id="whSocialCampaigns"><div class="wh-empty">Loading funded campaigns…</div></div><h3>Your submissions</h3><div id="whSocialHistory"><div class="wh-empty">No submissions yet.</div></div></div></section>
 <section class="wh-page" id="wh-updates"><div class="wh-card"><div class="wh-row"><div><h3>Notifications</h3><p class="wh-muted">Important updates about your tasks, rewards, withdrawals and account.</p></div><button type="button" class="wh-action wh-secondary" id="whMarkAllRead">Mark all as read</button></div><div id="whNotifications"></div></div><div class="wh-card"><h3>WORKHUB announcements</h3><div id="whAnnouncements"></div></div></section>
 <section class="wh-page" id="wh-profile"><div class="wh-card"><h3>Personal profile</h3><p class="wh-muted">Your personal details and professional information.</p><div id="whProfile"></div></div><div class="wh-card"><h3>Refer a friend</h3><div id="whReferral"></div></div></section>
  <section class="wh-page" id="wh-settings"><div class="wh-card"><span class="wh-kicker">ACCOUNT CONTROL CENTRE</span><h2>Account Settings</h2><p class="wh-muted">Review your account information and manage access to your WORKHUB account.</p><div id="whSettingsSummary"><div class="wh-empty">Loading account settings…</div></div></div><div class="wh-card"><h3>Sign-in and password</h3><p class="wh-muted">Use a unique password of at least 10 characters. Never share your password or one-time codes.</p><form id="whSettingsPassword" class="wh-form"><label>Current password<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>New password<input name="newPassword" type="password" autocomplete="new-password" minlength="10" maxlength="100" required></label><label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="10" maxlength="100" required></label><button type="submit">Update password</button><p id="whSettingsPasswordMsg" class="wh-muted" role="status"></p></form></div><div class="wh-card"><h3>Profile and communication</h3><p class="wh-muted">Keep your name, country and contact details accurate so WORKHUB can manage your account and task records correctly.</p><button type="button" class="wh-action wh-secondary" data-wh="profile">Open personal profile</button><button type="button" class="wh-action wh-secondary" data-wh="updates">View notifications</button></div><div class="wh-card"><h3>Account safety</h3><ul><li>Use only your own WORKHUB account.</li><li>Do not pay anyone to unlock tasks or guarantee earnings.</li><li>Check task requirements before submitting work.</li><li>Contact Help and Support if you notice activity you do not recognise.</li></ul><button type="button" class="wh-action wh-secondary" data-wh="support">Contact support</button></div></section>
 <section class="wh-page" id="wh-membership"><div class="wh-card"><span class="wh-kicker">MEMBER ACCOUNT</span><h3>Membership</h3><div id="whMembershipCurrent" class="wh-membership-current">Loading membership details…</div><h3 style="margin-top:18px">Available membership options</h3><p class="wh-muted">Membership payment is not enabled yet. No package can be purchased or activated from this page.</p><div id="whMembershipPlans" class="wh-membership-plans"></div><div id="whMembershipHistory"></div></div></section>\n <section class="wh-page" id="wh-academy"><div class="wh-card"><span class="wh-kicker">PRACTICAL LEARNING · STEP BY STEP</span><h3>WORKHUB Academy</h3><p>Build useful digital skills through short lessons, practical exercises and knowledge checks. Start with the foundations, practise accurate data work, then learn to research and verify information. Lessons are free to study; course completion and certificates are tracked in your account.</p><section class="wh-card" aria-label="Academy learning pathway"><span class="wh-kicker">YOUR LEARNING PATHWAY</span><p class="wh-muted">Choose a practical skill track, complete its short lessons, submit the practice brief and pass the knowledge check to earn a free certificate.</p><div class="wh-grid"><article class="wh-card"><span class="wh-pill">Digital foundations</span><h4>Digital skills &amp; data</h4><p>Online work, data entry, spreadsheets and online research.</p></article><article class="wh-card"><span class="wh-pill">Career skills</span><h4>Freelancing &amp; communication</h4><p>Client proposals, professional writing and reliable delivery.</p></article><article class="wh-card"><span class="wh-pill">Creative skills</span><h4>Marketing, design &amp; social media</h4><p>Campaign planning, visual design and community management.</p></article><article class="wh-card"><span class="wh-pill">Business &amp; technology</span><h4>AI tools &amp; online business</h4><p>Use AI responsibly and test practical business ideas.</p></article></div></section><div id="whAcademyCourseList" class="wh-grid"></div><div id="whAcademyProgress" class="wh-muted">Loading learning progress…</div><div id="whAcademyLessons"></div><div id="whAcademyExam" class="wh-card" hidden></div><div id="whAcademyCertificate"></div><section class="wh-card"><h4>Assessment and reward information</h4><p class="wh-muted">Lessons, assessments and certificates are free. Pass the final assessment to earn your certificate. Any optional cash award is separate and is only paid when WORKHUB has verified and reserved the full reward funds. No deposit or payment is required to study.</p><div id="whAcademyReward" class="wh-card">Loading course funding status…</div></section></div></section>



 
<section class="wh-page" id="wh-portfolio">
 <div class="wh-card"><span class="wh-kicker">YOUR DIGITAL PORTFOLIO · PRIVATE WORKSPACE TOOL</span><h2>Show what you can do</h2><p class="wh-muted">Create a simple portfolio using your real skills, learning and projects. Your draft is stored only in this browser on this device; it is not uploaded to WORKHUB or shared automatically. Export an HTML copy when you are ready to publish it yourself.</p><div class="wh-notice" style="margin-top:12px">Only include work you created or have permission to display. Never invent clients, qualifications, results or testimonials. Avoid sharing personal or confidential information.</div></div>
 <div class="wh-card"><form id="whPortfolioForm" class="wh-form wh-portfolio-form">
  <label>Display name<input name="name" maxlength="100" required placeholder="Your name"></label>
  <label>Professional headline<input name="headline" maxlength="140" placeholder="e.g. Junior graphic designer | Canva and social media"></label>
  <label>About you<textarea name="about" rows="4" maxlength="1200" placeholder="A short, truthful introduction and the kind of work you are learning or seeking."></textarea></label>
  <label>Skills (comma-separated)<input name="skills" maxlength="500" placeholder="e.g. Canva, Excel, research, customer service"></label>
  <div class="wh-row"><h3>Selected projects</h3><button type="button" class="wh-action wh-secondary" id="whPortfolioAdd">Add project</button></div>
  <div id="whPortfolioProjects" class="wh-portfolio-projects"></div>
  <div class="wh-portfolio-actions"><button type="submit" class="wh-action">Save on this device</button><button type="button" class="wh-action wh-secondary" id="whPortfolioExport">Export portfolio HTML</button><button type="button" class="wh-action wh-secondary" id="whPortfolioClear">Clear draft</button></div><p id="whPortfolioStatus" class="wh-muted" role="status"></p>
 </form></div>
 <div class="wh-card"><span class="wh-kicker">LIVE PREVIEW</span><div id="whPortfolioPreview" class="wh-portfolio-preview"><p class="wh-muted">Your portfolio preview will appear here as you edit.</p></div></div>
</section>
<section class="wh-page" id="wh-cv-builder">
 <div class="wh-card"><span class="wh-kicker">CAREER PREPARATION · PRIVATE WORKSPACE TOOL</span><h3>Build your CV</h3><p class="wh-muted">Create a clear CV using your real education, skills and experience. Your entries stay in this page while it is open; this tool does not upload or save your CV to WORKHUB servers. Copy your text or print/save a PDF when ready.</p><div class="wh-notice" style="padding:12px;border-radius:10px;background:#f1f6fb;border:1px solid #dce7f2;color:#425b75;margin:12px 0">Privacy tip: do not include your national ID number, M-Pesa PIN, passwords, one-time codes or unnecessary personal details. Only include referee contact details after asking their permission.</div></div>
 <div class="wh-cv-layout">
  <div class="wh-card"><h4>1. Your details</h4><form id="whCvForm" class="wh-form">
   <label>Full name<input name="name" maxlength="100" autocomplete="name" placeholder="Your full name"></label>
   <label>Town or county<input name="location" maxlength="80" placeholder="e.g. Mombasa"></label>
   <label>Phone number<input name="phone" maxlength="35" autocomplete="tel" placeholder="A number you can safely receive calls on"></label>
   <label>Professional email<input name="email" type="email" maxlength="120" autocomplete="email" placeholder="name@example.com"></label>
   <label>Short professional profile<textarea name="profile" maxlength="700" rows="4" placeholder="2–3 sentences about your real background and the opportunity you seek."></textarea></label>
   <label>Education<textarea name="education" maxlength="1200" rows="4" placeholder="Qualification, institution, dates and relevant subjects."></textarea></label>
   <label>Skills<textarea name="skills" maxlength="1000" rows="4" placeholder="List skills you can genuinely demonstrate."></textarea></label>
   <label>Projects / practical experience<textarea name="projects" maxlength="1600" rows="5" placeholder="Describe school projects, practice work or volunteering honestly."></textarea></label>
   <label>Work / volunteer experience (optional)<textarea name="experience" maxlength="1600" rows="5" placeholder="Role, organisation or context, dates and what you did."></textarea></label>
   <label>Training / certificates (optional)<textarea name="training" maxlength="900" rows="3" placeholder="Only courses or certificates you actually completed."></textarea></label>
   <label>Referees (optional)<textarea name="referees" maxlength="600" rows="3" placeholder="Write “Available on request” or add details only with permission."></textarea></label>
   <div class="wh-cv-actions"><button type="button" class="wh-action" id="whCvClear">Clear form</button><button type="button" class="wh-action wh-secondary" id="whCvCopy">Copy CV text</button><button type="button" class="wh-action wh-secondary" id="whCvPrint">Print / Save as PDF</button></div><p id="whCvStatus" class="wh-muted" role="status" aria-live="polite">Your CV preview updates as you type.</p>
  </form></div>
  <div class="wh-card"><div class="wh-cv-preview-head"><h4>2. Live CV preview</h4><span class="wh-pill">Private preview</span></div><article id="whCvPreview" class="wh-cv-document" aria-live="polite"><h2>Your Name</h2><p class="wh-cv-contact">Town or County · Phone · Email</p><p class="wh-muted">Start entering your details to build your CV preview.</p></article></div>
 </div>
 <div class="wh-card"><h4>Before you use your CV</h4><ul><li>Check every statement, date and qualification for accuracy.</li><li>Tailor the CV to the actual opportunity and follow its application instructions.</li><li>Label practice projects honestly; do not present them as paid client work.</li><li>Check the organisation independently and never pay a fee for a guaranteed job.</li><li>Proofread and open the exported PDF before sending it.</li></ul><p class="wh-muted">Need help with the structure? Read the <a href="/cv-writing-guide-kenya.html" target="_blank" rel="noopener">WORKHUB beginner CV guide</a>.</p></div>
</section>
<section class="wh-page" id="wh-cover-letter">
 <div class="wh-card"><span class="wh-kicker">CAREER PREPARATION · PRIVATE WORKSPACE TOOL</span><h3>Build a cover letter</h3><p class="wh-muted">Create a focused application letter using your real experience and the role requirements. Your draft stays in this page while it is open; it is not uploaded or saved to WORKHUB servers. Copy it or print/save a PDF when ready.</p><div class="wh-notice" style="padding:12px;border-radius:10px;background:#f1f6fb;border:1px solid #dce7f2;color:#425b75;margin:12px 0">Privacy and accuracy: do not include national ID numbers, M-Pesa PINs, passwords or one-time codes. Do not invent experience, qualifications or achievements.</div></div>
 <div class="wh-cv-layout">
  <div class="wh-card"><h4>1. Your application details</h4><form id="whCoverForm" class="wh-form">
   <label>Your full name<input name="name" maxlength="100" autocomplete="name" placeholder="Your full name"></label>
   <label>Your email<input name="email" type="email" maxlength="120" autocomplete="email" placeholder="name@example.com"></label>
   <label>Your phone (optional)<input name="phone" maxlength="35" autocomplete="tel" placeholder="A contact number"></label>
   <label>Town or county (optional)<input name="location" maxlength="80" placeholder="e.g. Mombasa"></label>
   <label>Employer or organisation<input name="company" maxlength="120" placeholder="Organisation name"></label>
   <label>Role or opportunity title<input name="role" maxlength="120" placeholder="Position you are applying for"></label>
   <label>Why are you interested?<textarea name="motivation" maxlength="900" rows="4" placeholder="What genuinely interests you about this role or organisation?"></textarea></label>
   <label>Relevant skills<textarea name="skills" maxlength="900" rows="4" placeholder="Which skills match the opportunity?"></textarea></label>
   <label>A real example that supports your application<textarea name="example" maxlength="1200" rows="5" placeholder="Briefly describe a relevant project, school task, work experience or volunteering. Explain what you personally did."></textarea></label>
   <label>How would you contribute? (optional)<textarea name="contribution" maxlength="700" rows="3" placeholder="What practical contribution could you make in this role?"></textarea></label>
   <div class="wh-cv-actions"><button type="button" class="wh-action" id="whCoverClear">Clear form</button><button type="button" class="wh-action wh-secondary" id="whCoverCopy">Copy letter</button><button type="button" class="wh-action wh-secondary" id="whCoverPrint">Print / Save as PDF</button></div><p id="whCoverStatus" class="wh-muted" role="status" aria-live="polite">Your letter preview updates as you type.</p>
  </form></div>
  <div class="wh-card"><div class="wh-cv-preview-head"><h4>2. Live letter preview</h4><span class="wh-pill">Private preview</span></div><article id="whCoverPreview" class="wh-cv-document" aria-live="polite"><h2>Your Name</h2><p class="wh-cv-contact">Email · Phone · Town</p><p>Dear Hiring Manager,</p><p>Your tailored cover letter will appear here as you complete the form.</p></article></div>
 </div>
 <div class="wh-card"><h4>Before sending</h4><ul><li>Address the letter to a named contact only when you have verified the correct name and title.</li><li>Refer to the actual role and match your strongest relevant evidence to its requirements.</li><li>Use one specific, truthful example; label practice projects honestly.</li><li>Keep the final letter concise, proofread it and follow the employer’s application instructions.</li><li>Verify the employer and never pay a fee for a promised job.</li></ul><p class="wh-muted">Need help preparing your CV? Use the <a href="#" data-wh="cv-builder">WORKHUB CV Builder</a> or read the <a href="/cv-writing-guide-kenya.html" target="_blank" rel="noopener">beginner CV guide</a>.</p></div>
</section>
<section class="wh-page" id="wh-interview-practice">
 <div class="wh-card"><span class="wh-kicker">CAREER PREPARATION · PRIVATE PRACTICE TOOL</span><h3>Interview Practice</h3><p class="wh-muted">Practise common interview questions, write your answer and use the self-review prompts to improve it. This tool does not record, upload or save your answers. Feedback is a simple checklist—not an AI assessment or a prediction of interview success.</p></div>
 <div class="wh-card">
  <label for="whInterviewCategory">Choose a practice area</label>
  <select id="whInterviewCategory" class="wh-input" style="width:100%;max-width:420px;padding:10px;border:1px solid #cbd7e4;border-radius:9px;background:#fff;color:#233447">
   <option value="all">All questions</option><option value="introduction">Introduction &amp; motivation</option><option value="skills">Skills &amp; strengths</option><option value="examples">Experience &amp; examples</option><option value="situations">Situational questions</option>
  </select>
  <div class="wh-notice" style="margin:14px 0;padding:14px;border-radius:10px;background:#f1f6fb;border:1px solid #dce7f2;color:#425b75">
   <span class="wh-kicker">YOUR QUESTION</span><h3 id="whInterviewQuestion" style="margin:7px 0;color:#233447">Tell me about yourself.</h3><p id="whInterviewHint" class="wh-muted">Give a concise introduction, mention relevant skills or learning, and explain why this opportunity interests you.</p>
  </div>
  <label for="whInterviewAnswer">Your answer</label>
  <textarea id="whInterviewAnswer" rows="8" maxlength="3000" placeholder="Write your answer here. Use a real example where possible." style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #cbd7e4;border-radius:10px;font:inherit;resize:vertical"></textarea>
  <div class="wh-cv-actions" style="margin-top:12px"><button type="button" class="wh-action" id="whInterviewReview">Review my answer</button><button type="button" class="wh-action wh-secondary" id="whInterviewNext">Next question</button><button type="button" class="wh-action wh-secondary" id="whInterviewClear">Clear answer</button></div>
  <div id="whInterviewFeedback" class="wh-card" role="status" aria-live="polite"><h4>Self-review</h4><p class="wh-muted">Write an answer, then select “Review my answer” for a simple structure checklist.</p></div>
 </div>
 <div class="wh-card"><h4>Quick interview reminders</h4><ul><li>Use truthful examples from work, school, volunteering or practice projects.</li><li>For experience questions, try Situation, Task, Action and Result (STAR).</li><li>Keep your answer focused and explain what you personally did.</li><li>Never invent qualifications, results or employment history.</li><li>Do not pay a recruiter to guarantee a job or share passwords, PINs or one-time codes.</li></ul><p class="wh-muted">Read the <a href="/job-interview-preparation-kenya.html" target="_blank" rel="noopener">WORKHUB interview preparation guide</a> for more examples.</p></div>
</section>
<section class="wh-page" id="wh-hub-iq">
 <style>
 #wh-hub-iq .wh-iq-shell{display:grid;gap:14px}
 #wh-hub-iq .wh-iq-intro{display:flex;align-items:center;gap:13px}
 #wh-hub-iq .wh-iq-logo{display:grid;place-items:center;width:54px;height:54px;flex:0 0 54px;border-radius:16px;background:linear-gradient(145deg,#eaf1ff,#e7f8f5);font-size:30px}
 #wh-hub-iq .wh-iq-chat{display:flex;flex-direction:column;gap:11px;max-height:54vh;min-height:220px;overflow:auto;padding:14px;background:#f5f8fd;border:1px solid #e0e9f4;border-radius:14px}
 #wh-hub-iq .wh-iq-message{max-width:min(88%,680px);padding:12px 14px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;font-size:13px}
 #wh-hub-iq .wh-iq-message.assistant{align-self:flex-start;background:#fff;border:1px solid #e0e9f4;color:#263e59;border-top-left-radius:5px}
 #wh-hub-iq .wh-iq-message.user{align-self:flex-end;background:#2864d8;color:#fff;border-top-right-radius:5px}
 #wh-hub-iq .wh-iq-message small{display:block;margin-bottom:4px;font-weight:850;opacity:.72}
 #wh-hub-iq .wh-iq-message-tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
 #wh-hub-iq .wh-iq-message-tools button,#wh-hub-iq .wh-iq-message-tools a{display:inline-flex;align-items:center;padding:5px 8px;border:1px solid #dce5ef;border-radius:8px;background:#f7f9fc;color:#3c5877;font-size:10px;font-weight:750;text-decoration:none;cursor:pointer}
 #wh-hub-iq .wh-iq-thinking{align-self:flex-start;padding:10px 13px;border:1px solid #dce7f2;border-radius:12px;background:#fff;color:#647991;font-size:12px}
 #wh-hub-iq .wh-iq-prompts{display:flex;gap:8px;flex-wrap:wrap}
 #wh-hub-iq .wh-iq-prompts button{padding:8px 11px;font-size:11px;border-radius:999px}
 #wh-hub-iq .wh-iq-compose{display:block;width:100%;margin:0}
 #wh-hub-iq .wh-iq-composer-box{display:flex;align-items:flex-end;gap:10px;width:100%;min-height:64px;padding:9px 10px 9px 16px;border:1.5px solid #cbd8e8;border-radius:18px;background:#fff;box-shadow:0 3px 12px rgba(27,55,91,.06);box-sizing:border-box;transition:border-color .18s ease,box-shadow .18s ease}
 #wh-hub-iq .wh-iq-composer-box:focus-within{border-color:#356bc1;box-shadow:0 0 0 3px rgba(53,107,193,.12)}
 #wh-hub-iq .wh-iq-compose textarea{display:block;flex:1 1 auto;width:100%;min-width:0;min-height:42px;max-height:132px;resize:vertical;margin:0;padding:10px 0;border:0!important;outline:0!important;box-shadow:none!important;background:transparent!important;color:#203650;font:500 14px/1.5 inherit}
 #wh-hub-iq .wh-iq-compose textarea:focus{outline:0!important;box-shadow:none!important}
 #wh-hub-iq .wh-iq-compose button{flex:0 0 46px;min-height:46px;width:46px;padding:0;display:grid;place-items:center;border:0;border-radius:14px;background:linear-gradient(135deg,#245fc2,#173f8e);color:#fff;font-size:0;box-shadow:0 5px 12px rgba(31,76,151,.2)}
 #wh-hub-iq .wh-iq-compose button svg{width:20px;height:20px;display:block}#wh-hub-iq .wh-iq-compose button:disabled{opacity:.65;cursor:wait}
 #wh-hub-iq .wh-iq-meta{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:11px;color:#647991}
 @media(max-width:520px){#wh-hub-iq .wh-iq-composer-box{min-height:60px;padding:7px 8px 7px 13px;gap:8px}#wh-hub-iq .wh-iq-compose textarea{font-size:14px;min-height:42px}#wh-hub-iq .wh-iq-compose button{width:44px;flex-basis:44px;min-height:44px;border-radius:13px}#wh-hub-iq .wh-iq-chat{max-height:52vh}}
 </style>
 <div class="wh-card wh-iq-shell">
  <div class="wh-iq-intro"><div class="wh-iq-logo" aria-hidden="true">🤖</div><div><span class="wh-kicker">YOUR WORKHUB COMPANION</span><h2 style="margin:2px 0">HUB IQ</h2><p class="wh-muted" style="margin:0">Your private guide to tasks, earnings and getting things done.</p></div></div>
  <div class="wh-iq-meta"><span>Verified WORKHUB guidance · Private account context</span><span id="whIqUsage">Loading daily message allowance…</span></div>
  <div id="whIqChat" class="wh-iq-chat" role="log" aria-live="polite" aria-label="HUB IQ conversation"><div class="wh-empty"><strong>Welcome to HUB IQ</strong><br>Ask a question about your WORKHUB account, or choose a topic below. I will use verified platform information and the account details you are authorised to see.</div></div>
  <div class="wh-iq-prompts" aria-label="Suggested questions"><button type="button" class="wh-secondary" data-hub-iq-prompt="How much have I earned?">My earnings</button><button type="button" class="wh-secondary" data-hub-iq-prompt="Find tasks I can do">Find tasks</button><button type="button" class="wh-secondary" data-hub-iq-prompt="Why is my submission pending?">Submission status</button><button type="button" class="wh-secondary" data-hub-iq-prompt="How do withdrawals work?">Withdrawals</button><button type="button" class="wh-secondary" data-hub-iq-prompt="How do referrals work?">Referrals</button><button type="button" class="wh-secondary" data-hub-iq-prompt="How do I contact support?">Get support</button></div>
  <form id="whIqForm" class="wh-iq-compose"><label class="sr-only" for="whIqInput">Ask HUB IQ a question</label><div class="wh-iq-composer-box"><textarea id="whIqInput" maxlength="800" rows="2" placeholder="Write your question here…" required></textarea><button id="whIqSend" type="submit" aria-label="Send message" title="Send message"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12 20 4l-4.5 16-3.2-6.8L4 12Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="m12.3 13.2 7.7-9.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button></div></form>
  <p id="whIqStatus" class="wh-muted" role="status">HUB IQ uses verified WORKHUB rules and account records. It cannot change your balance, approve tasks or make payments.</p>
 </div>
</section>
<section class="wh-page" id="wh-support"><div class="wh-card"><h3>Contact support</h3><p class="wh-muted">You can also email <a href="mailto:support@workhub.co.ke">support@workhub.co.ke</a>. For requests you want to track here, create a support ticket below.</p><form id="whTicket" class="wh-form"><label>Subject<input name="subject" minlength="5" maxlength="120" required></label><label>Related task submission (optional)<select name="submissionId" id="whTicketSubmission"><option value="">No specific submission</option></select><small class="wh-muted">Choose the submission this dispute is about.</small></label><label>Category<select name="category"><option value="account">Account</option><option value="tasks">Tasks and submissions</option><option value="wallet">Wallet and payments</option><option value="technical">Technical issue</option><option value="dispute">Task or reward dispute</option><option value="general">General</option></select></label><label>Describe the issue<textarea name="message" minlength="15" maxlength="4000" required></textarea></label><button>Create support ticket</button><p id="whTicketMsg" class="wh-muted"></p></form></div><div class="wh-card"><h3>Your support tickets</h3><div id="whTickets"></div></div></section><section class="wh-page" id="wh-growth"><div class="wh-card wh-engagement-card"><span class="wh-kicker">DAILY MOMENTUM</span><h3>Your daily check-in</h3><div class="wh-home-balances"><article class="wh-home-balance available"><span>Current streak</span><strong id="whEngagementStreak">— days</strong><small>Consecutive days checked in</small></article><article class="wh-home-balance pending"><span>Recognition points</span><strong id="whEngagementPoints">—</strong><small>Non-cash points · no withdrawal value</small></article></div><div class="wh-row" style="gap:12px;flex-wrap:wrap"><p id="whEngagementMessage" class="wh-muted" aria-live="polite">Check in once each day to build your streak.</p><button id="whDailyCheckin" class="wh-action" type="button">Daily check-in · +5 points</button></div><p class="wh-muted">Points are recognition only. They cannot be converted to cash, withdrawn or exchanged. They never affect your approved task earnings.</p></div><div class="wh-card"><span class="wh-kicker">YOUR WORK JOURNEY</span><h3 id="whGrowthLevel">Loading your level…</h3><p id="whGrowthSummary" class="wh-muted">Progress is based on approved genuine assignments, not referrals or deposits.</p><div class="wh-home-balances"><article class="wh-home-balance available"><span>Approved assignments</span><strong id="whGrowthApproved">—</strong><small>Verified task submissions</small></article><article class="wh-home-balance pending"><span>Next level</span><strong id="whGrowthNext">—</strong><small id="whGrowthRemaining">Progress to your next milestone</small></article></div><div id="whGrowthBadges" class="wh-grid"></div></div><div class="wh-card"><span class="wh-kicker">TODAY’S FOCUS</span><h3>Daily challenges</h3><p class="wh-muted">Challenges encourage consistent learning and genuine work. They award recognition only; they do not promise cash rewards.</p><div id="whGrowthChallenges"><div class="wh-empty">Loading challenges…</div></div></div><div class="wh-card"><span class="wh-kicker">POINTS LEADERBOARD</span><h3>Consistent community members</h3><p class="wh-muted">Recognition points only. Wallet balances and private account details are never displayed.</p><div id="whEngagementLeaderboard"><div class="wh-empty">Loading points leaderboard…</div></div></div><div class="wh-card"><span class="wh-kicker">COMMUNITY RECOGNITION</span><h3>Top task contributors</h3><p class="wh-muted">Rankings are based on approved task submissions only. Earnings and private account details are never displayed.</p><div id="whGrowthLeaderboard"><div class="wh-empty">Loading leaderboard…</div></div></section>
 </div>`;
 area.appendChild(shell);
 // HUB IQ is a floating assistant, not a destination in the main navigation.
 const hubIqPage=shell.querySelector("#wh-hub-iq");
 if(hubIqPage){
  const iqDialog=document.createElement("section");
  iqDialog.className="wh-iq-dialog";
  iqDialog.id="whIqDialog";
  iqDialog.hidden=true;
  iqDialog.setAttribute("role","dialog");
  iqDialog.setAttribute("aria-modal","false");
  iqDialog.setAttribute("aria-label","HUB IQ assistant");
  const iqClose=document.createElement("button");
  iqClose.type="button";
  iqClose.className="wh-iq-close";
  iqClose.textContent="×";
  iqClose.setAttribute("aria-label","Close HUB IQ");
  iqDialog.appendChild(iqClose);
  hubIqPage.hidden=false;
  hubIqPage.classList.add("wh-iq-floating-page");
  hubIqPage.style.cssText="display:block!important;visibility:visible!important;margin:0!important;padding:0!important;";
  iqDialog.appendChild(hubIqPage);
  shell.appendChild(iqDialog);
  const iqLauncher=document.createElement("button");
  iqLauncher.type="button";
  iqLauncher.className="wh-iq-launcher";
  iqLauncher.innerHTML='<span aria-hidden="true">🤖</span><span>Ask HUB IQ</span>';
  iqLauncher.setAttribute("aria-controls","whIqDialog");
  iqLauncher.setAttribute("aria-expanded","false");
  iqLauncher.setAttribute("aria-label","Open HUB IQ assistant");
  shell.appendChild(iqLauncher);
  const closeIq=()=>{iqDialog.hidden=true;iqLauncher.setAttribute("aria-expanded","false");};
  iqLauncher.addEventListener("click",()=>{iqDialog.hidden=false;iqLauncher.setAttribute("aria-expanded","true");loadHubIq();});
  iqClose.addEventListener("click",closeIq);
  iqDialog.addEventListener("click",e=>{if(e.target===iqDialog)closeIq();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!iqDialog.hidden)closeIq();});
  const iqStyle=document.createElement("style");
  iqStyle.textContent=`
   #whShell .wh-iq-launcher{position:fixed!important;z-index:10020!important;right:24px!important;bottom:22px!important;display:flex!important;align-items:center!important;gap:9px!important;padding:13px 18px!important;border:0!important;border-radius:999px!important;background:linear-gradient(135deg,#2457c5,#173d91)!important;color:#fff!important;font-weight:800!important;font-size:14px!important;box-shadow:0 10px 30px rgba(23,61,145,.28)!important;cursor:pointer!important}
   #whShell .wh-iq-launcher span:first-child{font-size:19px}
   #whShell .wh-iq-dialog[hidden]{display:none!important}
   #whShell .wh-iq-dialog{position:fixed!important;z-index:10019!important;right:24px!important;bottom:88px!important;width:min(430px,calc(100vw - 32px))!important;max-height:min(690px,calc(100dvh - 120px))!important;overflow:auto!important;padding:12px!important;background:#fff!important;border:1px solid #dce5f1!important;border-radius:20px!important;box-shadow:0 22px 70px rgba(15,35,65,.25)!important}
   #whShell .wh-iq-dialog .wh-iq-close{position:sticky!important;top:0!important;float:right!important;z-index:2!important;width:34px!important;height:34px!important;border:1px solid #e0e7f0!important;border-radius:50%!important;background:#fff!important;color:#263e59!important;font-size:23px!important;line-height:1!important;cursor:pointer!important}
   #whShell .wh-iq-dialog #wh-hub-iq{display:block!important;visibility:visible!important;margin:0!important;padding:0!important}
   #whShell .wh-iq-dialog #wh-hub-iq>.wh-card{padding:12px!important;box-shadow:none!important;border:0!important}
   #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-chat{max-height:42vh!important;min-height:180px!important}
   @media(max-width:600px){
    #whShell .wh-iq-launcher{right:14px!important;bottom:14px!important;padding:12px 16px!important}
    #whShell .wh-iq-dialog{inset:0!important;width:100vw!important;height:100dvh!important;max-height:100dvh!important;padding:14px!important;border:0!important;border-radius:0!important;overflow-y:auto!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-chat{max-height:48dvh!important}
   /* Desktop: a polished, spacious support panel with a clear conversation hierarchy. */
   @media(min-width:761px){
    #whShell .wh-iq-launcher{right:30px!important;bottom:26px!important;padding:14px 20px!important;border-radius:16px!important;background:linear-gradient(135deg,#183b69,#245b9b)!important;box-shadow:0 12px 34px rgba(17,48,83,.25),0 2px 8px rgba(17,48,83,.12)!important;letter-spacing:.01em}
    #whShell .wh-iq-launcher:hover{transform:translateY(-2px);box-shadow:0 16px 38px rgba(17,48,83,.3)!important}
    #whShell .wh-iq-dialog{right:30px!important;bottom:94px!important;width:520px!important;max-width:calc(100vw - 64px)!important;max-height:min(760px,calc(100dvh - 132px))!important;padding:14px!important;border:1px solid #d9e3ee!important;border-radius:22px!important;background:#f7f9fc!important;box-shadow:0 28px 90px rgba(14,34,58,.28),0 5px 18px rgba(14,34,58,.08)!important}
    #whShell .wh-iq-dialog #wh-hub-iq>.wh-card{padding:10px!important;background:transparent!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-shell{gap:14px!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-intro{padding:18px 54px 17px 17px!important;border:1px solid #dce7f2!important;border-radius:16px!important;background:linear-gradient(125deg,#edf4ff 0%,#f3f8fc 58%,#edf8f6 100%)!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-logo{width:48px!important;height:48px!important;flex-basis:48px!important;border-radius:15px!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.8)!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-intro h2{font-size:22px!important;letter-spacing:-.035em!important;color:#183653!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-intro .wh-muted{font-size:12px!important;line-height:1.5!important;color:#5e7185!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-meta{padding:0 3px!important;font-size:10px!important;color:#718197!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-chat{height:360px!important;min-height:260px!important;max-height:44vh!important;padding:16px!important;gap:13px!important;border:1px solid #e0e8f0!important;border-radius:16px!important;background:linear-gradient(180deg,#f1f5fa,#f7f9fc)!important;scrollbar-width:thin}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-message{max-width:88%!important;padding:12px 15px!important;font-size:13px!important;line-height:1.6!important;border-radius:15px!important;box-shadow:0 2px 6px rgba(27,48,70,.045)!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-message.assistant{border-color:#e0e8f0!important;border-top-left-radius:5px!important;background:#fff!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-message.user{background:linear-gradient(135deg,#2864c8,#1d4f9d)!important;border-top-right-radius:5px!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-prompts{gap:7px!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-prompts button{border:1px solid #d8e3ee!important;border-radius:10px!important;background:#fff!important;color:#355675!important;padding:8px 11px!important;font-size:11px!important;font-weight:700!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-prompts button:hover{background:#edf4fb!important;border-color:#b9cee2!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-compose{gap:10px!important;align-items:stretch!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-compose textarea{min-height:52px!important;max-height:110px!important;padding:13px 14px!important;border:1px solid #d7e1eb!important;border-radius:13px!important;background:#fff!important;font-size:13px!important;box-shadow:0 2px 7px rgba(25,48,70,.035)!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-compose textarea:focus{outline:3px solid rgba(54,112,177,.13)!important;border-color:#7da5ce!important}
    #whShell .wh-iq-dialog #wh-hub-iq .wh-iq-compose button{min-height:52px!important;padding:0 18px!important;border-radius:13px!important;background:#24578f!important;box-shadow:none!important;font-weight:750!important}
    #whShell .wh-iq-dialog #wh-hub-iq #whIqStatus{margin:0!important;padding:10px 12px!important;border-radius:10px!important;background:#eef3f8!important;color:#65778a!important;font-size:10px!important;line-height:1.5!important}
    #whShell .wh-iq-dialog .wh-iq-close{position:absolute!important;top:20px!important;right:20px!important;float:none!important;width:32px!important;height:32px!important;border-color:#d5e0eb!important;background:rgba(255,255,255,.9)!important;color:#39536d!important}
   }
   }
  `;
  document.head.appendChild(iqStyle);
 }
 // Bind navigation immediately after the shell is mounted. This must happen
 // before wallet/profile setup so a later widget error cannot leave a dead menu.
 const menu=$("#whMenuToggle");
 const closeMenu=()=>{shell.classList.remove("wh-menu-open");document.body.classList.remove("wh-nav-open");menu?.setAttribute("aria-expanded","false");if(menu){menu.textContent="☰";menu.setAttribute("aria-label","Open navigation");}};
 const navigation=shell.querySelector("#whNavigation");
 navigation?.addEventListener("click",e=>{const target=e.target instanceof Element?e.target.closest("[data-wh]"):null;if(!target||!navigation.contains(target))return;e.preventDefault();e.stopPropagation();const destination=target.dataset.wh;if(!workspacePages.has(destination))return;activeNavigationTarget=target;if(target.dataset.whDailyLogin==="true")focusDailyLoginOnLoad=true;show(destination);closeMenu();});
 menu?.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();const open=shell.classList.toggle("wh-menu-open");document.body.classList.toggle("wh-nav-open",open);menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");menu.textContent=open?"×":"☰";});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});
 document.addEventListener("click",e=>{if(shell.classList.contains("wh-menu-open")&&!e.target.closest("#whNavigation")&&!e.target.closest("#whMenuToggle"))closeMenu();});

 const legacy=area.querySelector(".panel");
 if(legacy){
  legacy.querySelector(".tabs")?.remove();
  const taskPane=area.querySelector("#tabTasks"),walletPane=area.querySelector("#tabWallet"),historyPane=area.querySelector("#tabHistory");
  const activeList=area.querySelector("#activeTaskList"),activeHeading=activeList?.previousElementSibling;
  if(activeHeading&&activeList){activeHeading.remove();activeList.remove();}
  if(taskPane)taskPane.remove();
  if(walletPane){walletPane.classList.remove("hidden");walletPane.classList.add("wh-wallet-panel");$("#whWalletMount").append(walletPane);const historyMount=$("#whWalletHistoryMount");if(historyMount){const ledger=walletPane.querySelector("#ledger"),payments=walletPane.querySelector("#paymentHistory");if(ledger){const h=ledger.previousElementSibling;if(h)historyMount.append(h);historyMount.append(ledger);}if(payments){const h=payments.previousElementSibling;if(h)historyMount.append(h);historyMount.append(payments);}}}
  if(historyPane)historyPane.remove();
  legacy.remove();
  const oldStats=area.querySelector(":scope > .grid");if(oldStats)oldStats.style.display="none";
 }

 // Mount the wallet independently of the legacy panel wrapper. The member
 // dashboard can render without that wrapper, so payout setup must not depend
 // on finding the old .panel element.
 const walletPage=$("#wh-wallet"),payoutMount=walletPage?.querySelector("#whWalletMount"),payoutPane=area.querySelector("#tabWallet");
 if(walletPage&&payoutMount){
  if(payoutPane){
   payoutPane.classList.remove("hidden");
   payoutPane.classList.add("wh-wallet-panel");
   if(payoutPane.parentElement!==payoutMount)payoutMount.append(payoutPane);
  }
  // Render payout management directly in the visible wallet page, not inside
  // the legacy wallet panel whose visibility depends on older dashboard markup.
  mountPayoutMethods(walletPage);
 }

 const logout=$("#logout");if(logout&&!shell.querySelector("#logout")){logout.textContent="Logout";logout.classList.add("wh-nav-signout");logout.setAttribute("aria-label","Sign out of WORKHUB");shell.querySelector("#whNavigation").appendChild(logout);}

 $("#whStatement").addEventListener("click",downloadStatement);
 $("#whSettingsPassword").addEventListener("submit",changeSettingsPassword);$("#logout")?.addEventListener("click",()=>document.body.classList.remove("wh-authenticated"));
 $("#whTicket").addEventListener("submit",createTicket);
}

const academyQuestionSets={
"digital-skills":[
{q:"What is the safest way to judge an online work opportunity?",o:["Pay an activation fee first","Check the organisation, task requirements and payment terms","Trust any guaranteed-income claim"],a:1},
{q:"What belongs in a professional skills profile?",o:["Only skills and experience you genuinely have","Invented certificates","Another person's work history"],a:0},
{q:"What should you do when task instructions are unclear?",o:["Guess and submit","Copy another worker","Ask the task owner for clarification"],a:2},
{q:"How should you protect your WORKHUB account?",o:["Share your one-time code","Keep credentials private and use a strong password","Reuse a public password"],a:1},
{q:"What makes a work sample trustworthy?",o:["It is your own work and accurately described","It is copied without permission","It claims results you did not achieve"],a:0}],
"data-entry":[
{q:"What should you do when a source record has a missing value?",o:["Invent a value","Leave it blank or flag it according to the instructions","Copy a value from another row"],a:1},
{q:"How should a basic spreadsheet dataset be organised?",o:["One record per row with clear column headers","All information in one cell","Different headers on every page"],a:0},
{q:"Before sorting a spreadsheet, what should you select?",o:["Only the first column","A random group of cells","The full table or dataset"],a:2},
{q:"Why keep an untouched source copy?",o:["To hide errors","To recover and compare the original information","To duplicate payment records"],a:1},
{q:"What is a duplicate check used for?",o:["Finding repeated records that may need review","Increasing the number of rows","Changing values at random"],a:0}],
"online-research":[
{q:"What makes a research question useful?",o:["It is specific about the facts needed","It asks for everything on the internet","It has no defined scope"],a:0},
{q:"Which source is usually strongest for an official policy?",o:["An anonymous social post","The official organisation's published policy","An unsourced comment"],a:1},
{q:"How should conflicting information be handled?",o:["Choose the most dramatic claim","Hide the conflict","Check dates, original sources and independent evidence"],a:2},
{q:"What should a research brief include?",o:["Only a personal opinion","Findings and traceable source details","Private data unrelated to the question"],a:1},
{q:"What is the difference between a fact and an estimate?",o:["An estimate includes uncertainty or assumptions","They are always identical","A fact never needs evidence"],a:0}],
"digital-marketing":[{"q":"What should a campaign define first?","o":["A specific audience and measurable goal","A random posting schedule","A guaranteed sales figure"],"a":0},{"q":"What makes a call to action effective?","o":["It hides what happens next","It clearly explains the next step","It promises results without evidence"],"a":1},{"q":"How should sponsored content be handled?","o":["Disclose the sponsorship clearly","Pretend it is independent","Hide the commercial relationship"],"a":0},{"q":"Which measure fits a campaign seeking enquiries?","o":["Number of enquiries received","Unrelated follower counts","Total device storage"],"a":0},{"q":"What should you do when results are below target?","o":["Invent better numbers","Review evidence and test an improvement","Blame the audience"],"a":1}],
"freelancing":[{"q":"How should you choose a freelance service?","o":["Claim expertise in everything","Choose work you can genuinely deliver","Copy another freelancer"],"a":1},{"q":"What should be agreed before starting?","o":["Only the client's first name","Deliverables, deadlines, price and revision terms","A guaranteed review"],"a":1},{"q":"What is a good proposal?","o":["A clear response to the client's need and scope","A generic promise","Invented past clients"],"a":0},{"q":"What should you do if a deadline is at risk?","o":["Stop responding","Tell the client early and explain the plan","Submit unfinished work silently"],"a":1},{"q":"Can you publish client work without permission?","o":["Yes, always","Only if anonymous","Get permission and remove confidential information"],"a":2}],
"graphic-design":[{"q":"What should guide a design?","o":["Audience, message and intended use","Decorative effects","A competitor's exact layout"],"a":0},{"q":"Why is visual hierarchy useful?","o":["It makes all elements equally loud","It guides attention to important information","It replaces readable text"],"a":1},{"q":"What is good colour-contrast practice?","o":["Check text readability against its background","Use pale text on pale backgrounds","Choose colours without testing"],"a":0},{"q":"Which asset use is appropriate?","o":["Remove a watermark","Use licensed or permitted assets","Copy a paid template and resell it"],"a":1},{"q":"What should you check before exporting?","o":["Only the file name","Requested dimensions, format and readability","Whether the file is difficult to open"],"a":1}],
"ai-tools":[{"q":"How should you treat an AI-generated factual claim?","o":["As automatically true","Verify it with reliable evidence","Assume it is current"],"a":1},{"q":"What makes a prompt clearer?","o":["A goal, context, constraints and requested format","Only the word help","Unrelated personal details"],"a":0},{"q":"What should you avoid sharing with an AI tool?","o":["A public topic","A generic writing request","Passwords and confidential personal data"],"a":2},{"q":"Who is responsible for submitted AI-assisted work?","o":["The user who submits it","The tool alone","Nobody"],"a":0},{"q":"What should you do with suspicious citations?","o":["Keep them without checking","Open and verify the sources","Assume the titles are real"],"a":1}],
"communication-skills":[{"q":"Where should the purpose of a professional message appear?","o":["Near the beginning","Only in a hidden attachment","Nowhere"],"a":0},{"q":"What should you do when instructions are unclear?","o":["Assume and proceed","Ask a focused clarifying question","Ignore the instructions"],"a":1},{"q":"How should feedback be handled?","o":["Treat it as a personal attack","Look for specific, useful points","Delete the work"],"a":1},{"q":"What makes a progress update useful?","o":["A clear status, issue and next step","A vague promise","Silence until the deadline"],"a":0},{"q":"What is active listening?","o":["Prepare a reply while ignoring the speaker","Listen and check your understanding","Change the subject"],"a":1}],
"online-business":[{"q":"What should a business idea start with?","o":["A real customer problem","A logo before research","A promise of guaranteed profit"],"a":0},{"q":"Why calculate costs?","o":["To hide expenses","To understand whether the offer can be sustainable","To copy a competitor"],"a":1},{"q":"What is a sensible first market test?","o":["Spend all capital immediately","Run a small, measurable experiment","Assume everyone will buy"],"a":1},{"q":"What should a business promise?","o":["Only outcomes it can reasonably support","Guaranteed wealth","Results outside its control"],"a":0},{"q":"Which information should be protected?","o":["Public product description","Customer personal and payment information","Published opening hours"],"a":1}],
"social-media-management":[{"q":"What belongs in a content calendar?","o":["Topic, format, owner and due date","Only random hashtags","Private passwords"],"a":0},{"q":"How should a social manager respond to a complaint?","o":["Mock the customer","Respond respectfully and follow escalation rules","Publish private details"],"a":1},{"q":"Which practice should be avoided?","o":["Useful educational posts","Buying fake followers","Consistent moderation"],"a":1},{"q":"Why compare analytics over consistent periods?","o":["Understand meaningful changes fairly","Guarantee virality","Avoid checking results"],"a":0},{"q":"What is more valuable than vanity metrics alone?","o":["Meaningful outcomes tied to the goal","Unrelated follower counts","Unverified screenshots"],"a":0}]
};
let selectedAcademyCourseKey=(()=>{try{return localStorage.getItem("workhub-academy-last-course")||"digital-skills";}catch{return "digital-skills";}})();
function openAcademyCourse(key){selectedAcademyCourseKey=String(key||"digital-skills");try{localStorage.setItem("workhub-academy-last-course",selectedAcademyCourseKey);}catch{}show("academy");}
async function loadLearningTracker(){
 const host=$("#whLearningTracker");if(!host||!token)return;
 try{
  const data=await api("/api/academy"),courses=Array.isArray(data.courses)?data.courses:[];
  if(!courses.length){host.innerHTML='<div class="wh-empty">Learning tracks are temporarily unavailable. Please try again later.</div>';return;}
  let totalLessons=0,totalDone=0,totalCertificates=0;
  const rows=courses.map(course=>{
   const lessons=Array.isArray(course.lessons)?course.lessons:[];
   if(course.certificate)totalCertificates++;
   const done=new Set(Array.isArray(course.completedLessonIds)?course.completedLessonIds:[]);
   const count=lessons.length,completed=Math.min(done.size,count),percent=count?Math.round(completed/count*100):0;
   totalLessons+=count;totalDone+=completed;
   const next=lessons.find(lesson=>!done.has(lesson.id));
   const status=completed===count&&count?"Track completed":completed?"In progress":"Not started";
   return '<article class="wh-learning-course-progress"><div class="wh-row" style="justify-content:space-between;gap:10px;align-items:flex-start"><div><strong>'+esc(course.title)+'</strong><div class="wh-muted">'+esc(status)+' · '+completed+' of '+count+' lessons</div></div><span class="wh-pill">'+percent+'%</span></div><div class="wh-progress-track" role="progressbar" aria-label="'+esc(course.title)+' progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'"><span style="width:'+percent+'%"></span></div><div class="wh-learning-course-footer"><small class="wh-muted">'+(next?'Next: '+esc(next.title):'All lessons completed')+'</small><button type="button" class="wh-action wh-secondary" data-learning-course="'+esc(course.key)+'">'+(completed===count&&count?'Review track':'Continue learning')+' →</button></div></article>';
  }).join("");
  const overall=totalLessons?Math.round(totalDone/totalLessons*100):0;
  host.innerHTML='<div class="wh-learning-overall"><div><strong>'+totalDone+' / '+totalLessons+'</strong><span class="wh-muted"> lessons completed across '+courses.length+' learning tracks · '+totalCertificates+' certificates earned</span></div><b>'+overall+'%</b></div><div class="wh-progress-track" role="progressbar" aria-label="Overall learning progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+overall+'"><span style="width:'+overall+'%"></span></div><div class="wh-learning-course-list">'+rows+'</div>';
  host.querySelectorAll("[data-learning-course]").forEach(button=>button.addEventListener("click",()=>openAcademyCourse(button.dataset.learningCourse)));
 }catch(error){host.innerHTML='<div class="wh-empty">Your learning progress could not be loaded. <button type="button" class="wh-action wh-secondary" id="whRetryLearningProgress">Try again</button></div>';const retry=$("#whRetryLearningProgress");if(retry)retry.onclick=loadLearningTracker;}
}
async function loadAcademy(){
 const host=$("#whAcademyLessons");if(!host)return;
 try{
  const d=await api("/api/academy"),courses=d.courses||[],list=$("#whAcademyCourseList");
  if(list){list.innerHTML=courses.map(c=>'<button type="button" class="wh-card wh-academy-course'+(c.key===selectedAcademyCourseKey?' active':'')+'" style="text-align:left;width:100%;cursor:pointer" data-academy-select="'+esc(c.key)+'" aria-pressed="'+(c.key===selectedAcademyCourseKey?'true':'false')+'"><span class="wh-kicker">'+esc(c.category)+'</span><h3>'+esc(c.title)+'</h3><p>'+esc(c.description)+'</p><small>'+c.lessons.length+' lessons · '+Number(c.durationMinutes)+' minutes</small><b>Learning track · select to study</b></button>').join("");list.querySelectorAll("[data-academy-select]").forEach(b=>b.onclick=()=>{selectedAcademyCourseKey=b.dataset.academySelect;try{localStorage.setItem("workhub-academy-last-course",selectedAcademyCourseKey);}catch{}loadAcademy();});}
  const course=courses.find(c=>c.key===selectedAcademyCourseKey)||courses[0];if(!course){host.innerHTML='<div class="wh-empty">WORKHUB Academy courses are temporarily unavailable.</div>';return;}selectedAcademyCourseKey=course.key;try{localStorage.setItem("workhub-academy-last-course",course.key);}catch{}
  const done=new Set(course.completedLessonIds||[]),rewardHost=$("#whAcademyReward");
  if(rewardHost){if(course.cashAward)rewardHost.textContent="Cash reward credited: KSh "+Number(course.cashAward.amount).toLocaleString("en-KE")+". This payment is recorded in your earnings balance.";else if(course.cashReward?.available)rewardHost.textContent="Cash reward available: KSh "+Number(course.cashReward.amount).toLocaleString("en-KE")+" for successful completion · "+Number(course.cashReward.remainingAwards)+" funded rewards remaining.";else rewardHost.textContent="This course is free to study. Its cash assessment opens once WORKHUB reserves the full reward budget from verified business revenue. No deposits or fees are required.";}
  const lessonPercent=course.lessons.length?Math.round(done.size/course.lessons.length*100):0;$("#whAcademyProgress").innerHTML="<div class=\"wh-academy-progress-summary\"><b>"+done.size+" of "+course.lessons.length+" lessons completed</b><span>"+lessonPercent+"%</span></div><div class=\"wh-academy-progress-track\" role=\"progressbar\" aria-label=\"Course lesson progress\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\""+lessonPercent+"\"><span style=\"width:"+lessonPercent+"%\"></span></div><p class=\"wh-muted\">Assessment pass mark: "+Number(d.passMark)+"%</p>";
  host.innerHTML='<div class="wh-card"><span class="wh-kicker">'+esc(course.category)+'</span><h2>'+esc(course.title)+'</h2><p>'+esc(course.description)+'</p><p class="wh-muted">Open each lesson to read its full learning notes. You can mark it complete after reading.</p><button type="button" class="wh-action wh-secondary" data-download-course-notes>Download all lesson notes (.txt)</button><p class="wh-muted" data-course-notes-status role="status" aria-live="polite"></p></div>'+course.lessons.map((l,i)=>'<article class="wh-card"><div class="wh-row"><h3>'+esc((i+1)+". "+l.title)+'</h3><span class="wh-pill">'+(done.has(l.id)?"Completed":l.minutes+" min read")+'</span></div><p class="wh-muted">Lesson reading · '+Number(l.minutes)+' minutes</p>'+(done.has(l.id)?'<span class="wh-muted">Lesson completed ✓</span>':'<button type="button" class="wh-action" data-open-lesson="'+esc(l.id)+'">Read lesson →</button>')+'</article>').join("");
  const notesDownload=host.querySelector("[data-download-course-notes]");
  if(notesDownload)notesDownload.addEventListener("click",()=>{
   const lines=["WORKHUB ACADEMY — "+course.title,"",course.description,""];
   course.lessons.forEach((lesson,index)=>lines.push("LESSON "+(index+1)+": "+lesson.title,"",lesson.body,""));
   lines.push("PRACTICE REMINDER","Complete the course project and knowledge assessment. Verify time-sensitive information with the relevant official source. Course completion is not an accredited qualification or a job or income guarantee.");
   const blob=new Blob([lines.join("\\n")],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");
   link.href=url;link.download="workhub-academy-"+course.key+"-lesson-notes.txt";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   const status=host.querySelector("[data-course-notes-status]");if(status)status.textContent="Your complete course notes are ready to read offline.";
  });
  if(course.project){
   const project=course.project;
   const panel=document.createElement("section");
   panel.className="wh-card";
   panel.innerHTML='<span class="wh-kicker">PORTFOLIO PROJECT · PRACTICAL WORKSHEET</span><h3>'+esc(project.title)+'</h3><p>'+esc(project.brief)+'</p><h4>Your deliverables</h4><div class="wh-academy-project-checklist">'+project.deliverables.map((item,index)=>'<label><input type="checkbox" data-project-check> <span>'+esc(item)+'</span></label>').join("")+'</div><div class="wh-academy-project-progress" role="progressbar" aria-label="Project deliverables completed" aria-valuemin="0" aria-valuemax="'+project.deliverables.length+'" aria-valuenow="0"><span></span></div><p class="wh-muted" data-project-progress aria-live="polite">0 of '+project.deliverables.length+' deliverables checked. Use this checklist to review your work before exporting.</p><label class="wh-academy-project-notes-label" for="whAcademyProjectNotes">Your project notes</label><textarea id="whAcademyProjectNotes" data-project-notes maxlength="5000" rows="5" placeholder="Record your ideas, evidence and next steps. Avoid confidential or sensitive information."></textarea><p class="wh-muted" data-project-save-status aria-live="polite">Saved on this device.</p><p class="wh-muted">Create the work using your own ideas and real evidence. Do not include confidential client information or claim experience you do not have.</p><button type="button" class="wh-action" data-download-worksheet>Download project worksheet (.txt)</button>';
   host.appendChild(panel);
   const projectChecks=[...panel.querySelectorAll("[data-project-check]")],projectProgress=panel.querySelector("[data-project-progress]"),projectProgressBar=panel.querySelector("[role=progressbar]"),projectProgressFill=projectProgressBar?.querySelector("span"),projectNotes=panel.querySelector("[data-project-notes]"),projectSaveStatus=panel.querySelector("[data-project-save-status]"),projectStorageKey="workhub-academy-project:"+course.key;
   let projectState={checks:[],notes:""};
   try{const saved=JSON.parse(localStorage.getItem(projectStorageKey)||"null");if(Array.isArray(saved))projectState.checks=saved;else if(saved&&typeof saved==="object"){projectState.checks=Array.isArray(saved.checks)?saved.checks:[];projectState.notes=typeof saved.notes==="string"?saved.notes:"";}}catch{}
   projectChecks.forEach((input,index)=>{input.checked=projectState.checks[index]===true;});projectNotes.value=projectState.notes;
   const updateProjectProgress=()=>{const checked=projectChecks.filter(input=>input.checked).length,percent=projectChecks.length?Math.round(checked/projectChecks.length*100):0;projectProgress.textContent=checked+" of "+projectChecks.length+" deliverables checked ("+percent+"%). "+(checked===projectChecks.length?"Review your evidence and export your worksheet when ready.":"Use this checklist to review your work before exporting.");if(projectProgressBar){projectProgressBar.setAttribute("aria-valuenow",String(checked));projectProgressBar.setAttribute("aria-valuemax",String(projectChecks.length));}if(projectProgressFill)projectProgressFill.style.width=percent+"%";};
   const saveProjectState=()=>{projectState={checks:projectChecks.map(item=>item.checked),notes:projectNotes.value};try{localStorage.setItem(projectStorageKey,JSON.stringify(projectState));projectSaveStatus.textContent="Saved on this device.";}catch{projectSaveStatus.textContent="Unable to save on this device. Download your worksheet to keep a copy.";}};
   projectChecks.forEach(input=>input.addEventListener("change",()=>{saveProjectState();updateProjectProgress();}));
   projectNotes.addEventListener("input",saveProjectState);
   updateProjectProgress();
   const download=panel.querySelector("[data-download-worksheet]");
   download.onclick=()=>{
    const content=["WORKHUB ACADEMY — PORTFOLIO PROJECT","",project.title,"",project.brief,"","DELIVERABLES",...project.deliverables.map((item,index)=>(index+1)+". ["+(projectChecks[index]?.checked?"x":" ")+"] "+item),"","MY WORK / NOTES",projectNotes.value.trim()||"(No notes added yet.)","","SELF-REVIEW","What did I create?","____________________________________________________________","What evidence supports my work?","____________________________________________________________","What would I improve next?","____________________________________________________________"].join("\n");
    const blob=new Blob([content],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="workhub-academy-"+course.key+"-project-worksheet.txt";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
   };
  }
  host.querySelectorAll("[data-open-lesson]").forEach(b=>b.onclick=()=>{const lesson=course.lessons.find(item=>item.id===b.dataset.openLesson);if(!lesson)return;let reader=$("#whAcademyReader");if(!reader){reader=document.createElement("dialog");reader.id="whAcademyReader";reader.className="wh-academy-reader";document.body.appendChild(reader);}reader.innerHTML='<div class="wh-academy-reader-inner"><span class="wh-kicker">'+esc(course.category)+' · LESSON READING</span><h2>'+esc(lesson.title)+'</h2><p class="wh-muted">Estimated reading time: '+Number(lesson.minutes)+' minutes</p><div class="wh-academy-reader-copy" style="white-space:pre-line;line-height:1.75">'+esc(lesson.body)+'</div><div class="wh-academy-reader-actions"><button type="button" class="wh-action" data-confirm-reading>Finish reading &amp; complete lesson</button><button type="button" class="wh-action wh-secondary" data-close-reader>Close</button></div><p class="wh-muted" role="status" data-reader-status></p></div>';reader.querySelector("[data-close-reader]").onclick=()=>reader.close();reader.querySelector("[data-confirm-reading]").onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{await api("/api/academy/"+encodeURIComponent(course.key)+"/lessons/"+encodeURIComponent(lesson.id)+"/complete",{method:"POST",body:JSON.stringify({readConfirmed:true})});reader.close();await loadAcademy();}catch(error){button.disabled=false;reader.querySelector("[data-reader-status]").textContent=error.message;}};reader.showModal();});
  const exam=$("#whAcademyExam"),certificateHost=$("#whAcademyCertificate"),questions=academyQuestionSets[course.key]||[];
  if(done.size===course.lessons.length&&!course.certificate){exam.hidden=false;exam.innerHTML='<h3>Final knowledge assessment</h3><p>Answer all five questions. You need at least 80% to earn the course certificate. Certificates are free; any cash award is separate and only paid when verified funds are reserved.</p><form id="whAcademyQuiz" class="wh-form">'+questions.map((q,i)=>'<fieldset><legend><b>'+(i+1)+". "+esc(q.q)+'</b></legend>'+q.o.map((o,j)=>'<label><input type="radio" name="q'+i+'" value="'+j+'" required> '+esc(o)+'</label>').join("")+'</fieldset>').join("")+'<button type="submit">Submit assessment</button><p id="whAcademyQuizMsg" class="wh-muted"></p></form>';$("#whAcademyQuiz").onsubmit=async e=>{e.preventDefault();const answers=questions.map((q,i)=>Number(new FormData(e.target).get("q"+i))),button=e.target.querySelector("button[type=submit]");button.disabled=true;try{const result=await api("/api/academy/"+encodeURIComponent(course.key)+"/exam",{method:"POST",body:JSON.stringify({answers})});const review=questions.map((q,i)=>({question:q.q,selected:q.o[answers[i]],correct:q.o[q.a],isCorrect:answers[i]===q.a}));const reviewHost=document.createElement("section");reviewHost.className="wh-academy-assessment-review";reviewHost.setAttribute("aria-live","polite");reviewHost.innerHTML="<h4>"+(result.passed?"Assessment review":"Review your answers before retrying")+"</h4><p class=\"wh-muted\">"+esc(result.message)+" Score: "+Number(result.score)+"%. "+review.filter(x=>!x.isCorrect).length+" answer(s) to revisit.</p>"+review.map((item,i)=>"<article class=\"wh-academy-review-item\"><b>"+(i+1)+". "+esc(item.question)+"</b><p>"+(item.isCorrect?"✓ Correct":"✕ Review this answer")+"</p>"+(!item.isCorrect?"<p class=\"wh-muted\">Your answer: "+esc(item.selected||"No answer")+"</p>":"")+"<p class=\"wh-muted\">Correct answer: "+esc(item.correct)+"</p></article>").join("");$("#whAcademyQuizMsg").replaceWith(reviewHost);if(result.passed)loadAcademy();else{button.disabled=false;button.textContent="Try assessment again";}}catch(err){$("#whAcademyQuizMsg").textContent=err.message;button.disabled=false;}};}else{exam.hidden=true;exam.innerHTML="";}
  if(course.certificate){const c=course.certificate,m=await api("/api/me");certificateHost.innerHTML='<article class="wh-card"><div id="whCertificatePrint" style="border:5px double #18764f;padding:28px;text-align:center;background:#fff;color:#20352c"><div style="font-weight:900;letter-spacing:4px;color:#18764f">WORKHUB</div><h2>Certificate of Completion</h2><p>This certifies that</p><h2>'+esc(m.user.name)+'</h2><p>has successfully completed</p><h3>'+esc(c.course_title)+'</h3><p>Assessment score: '+esc(c.score)+'% · Issued: '+esc(new Date(c.issued_at).toLocaleDateString())+'</p>'+(course.cashAward?'<p><b>Cash reward credited: KSh '+Number(course.cashAward.amount).toLocaleString("en-KE")+'</b></p>':'<p>Certificate issued. No cash award is recorded for this certificate.</p>')+'<p>Certificate No: <b>'+esc(c.certificate_number)+'</b></p><small>Verify using the certificate number through WORKHUB.</small></div><button class="wh-action" id="whPrintCertificate">Print / Save certificate</button></article>';$("#whPrintCertificate").onclick=()=>{const w=window.open("","_blank");if(!w)return;w.document.write("<html><head><title>WORKHUB Certificate</title></head><body>"+$("#whCertificatePrint").outerHTML+"</body></html>");w.document.close();w.print();};}else certificateHost.innerHTML="";
 }catch(e){host.textContent="Could not load WORKHUB Academy: "+e.message;}
}

function mountPayoutMethods(walletPane){
 if(!walletPane)return;
 const host=walletPane;
 let card=host.querySelector("#whPayoutMethods");
 if(card)return;
 card=document.createElement("section");
 card.className="wh-payout-methods";
 card.id="whPayoutMethods";
 card.innerHTML='<div class="wh-payout-heading"><div><h3>Payout methods</h3><p>Register the destination you want WORKHUB to use when paying your approved earnings.</p></div><span class="wh-payout-status" id="whPayoutAvailability">Checking withdrawal status…</span></div><div class="wh-payout-list" id="whPayoutMethodList" aria-live="polite"></div><div class="wh-payout-editor"><h4 id="whPayoutEditorTitle">Add a payment method</h4><div class="wh-payout-fields"><label>PAYMENT METHOD <select id="whPayoutType" required><option value="">Choose payment method</option><option value="mpesa">M-Pesa</option><option value="bank">Bank account</option><option value="paypal">PayPal</option><option value="crypto">Crypto wallet</option></select></label><label>LABEL <input id="whPayoutLabel" required minlength="2" maxlength="60" placeholder="e.g. My personal M-Pesa"></label><label id="whPayoutDetailLabel">DESTINATION <input id="whPayoutDetail" required autocomplete="off" placeholder="Enter payout destination"></label><label id="whPayoutNetworkLabel" hidden>CRYPTO NETWORK <input id="whPayoutNetwork" autocomplete="off" placeholder="e.g. USDT · TRC20"></label></div><div class="wh-row" style="margin-top:12px"><button type="button" id="whPayoutSave">Save payment method</button><button type="button" class="wh-secondary" id="whPayoutCancel">Cancel</button></div><p class="wh-payout-help" id="whPayoutStatus" role="status" aria-live="polite">You can save a payout method here. WORKHUB checks live payout readiness before allowing a withdrawal request.</p></div>';
 const form=host.querySelector("#withdrawForm");
 if(form&&!form.querySelector(".wh-withdraw-summary")){
  const summary=document.createElement("section");
  summary.className="wh-withdraw-summary";
  summary.innerHTML='<div><span class="wh-withdraw-balance-label">Available balance</span><strong class="wh-withdraw-balance" id="whWithdrawAvailable">KSh 0.00</strong></div><div class="wh-withdraw-limits"><span class="wh-withdraw-limit">Maximum per request <strong>KSh 100,000</strong></span></div>';
  form.insertBefore(summary,form.firstChild);
  const amount=form.querySelector('input[name="amount"]');
  if(amount){amount.min="800";amount.max="100000";}
 }

 const mount=host.querySelector("#whWalletMount");
 const anchor=mount&&mount.parentElement===host?mount:null;
 const actions=document.createElement("div");
 actions.className="wh-wallet-actions";
 actions.innerHTML='<button type="button" class="wh-action" id="whOpenWithdraw">Withdraw</button><button type="button" class="wh-action wh-secondary" id="whOpenPayoutMethods">Add payment method</button>';
 if(anchor)host.insertBefore(actions,anchor);else host.prepend(actions);
 if(form)form.style.setProperty("display","none","important");
 card.style.setProperty("display","none","important");
 if(anchor)host.insertBefore(card,anchor);else host.prepend(card);
 const withdrawButton=actions.querySelector("#whOpenWithdraw"),methodsButton=actions.querySelector("#whOpenPayoutMethods");
 const closeSections=()=>{if(form)form.style.setProperty("display","none","important");card.style.setProperty("display","none","important");withdrawButton.setAttribute("aria-expanded","false");methodsButton.setAttribute("aria-expanded","false");};
 withdrawButton.setAttribute("aria-expanded","false");methodsButton.setAttribute("aria-expanded","false");
 withdrawButton.addEventListener("click",()=>{const opening=form?.style.display==="none";closeSections();if(opening&&form){form.style.removeProperty("display");form.style.setProperty("display","grid","important");withdrawButton.setAttribute("aria-expanded","true");}});
 methodsButton.addEventListener("click",()=>{const opening=card.style.display==="none";closeSections();if(opening){card.style.removeProperty("display");card.style.setProperty("display","block","important");methodsButton.setAttribute("aria-expanded","true");}});

 const type=card.querySelector("#whPayoutType"),detail=card.querySelector("#whPayoutDetail"),detailLabel=card.querySelector("#whPayoutDetailLabel"),label=card.querySelector("#whPayoutLabel"),network=card.querySelector("#whPayoutNetwork"),networkLabel=card.querySelector("#whPayoutNetworkLabel"),list=card.querySelector("#whPayoutMethodList"),save=card.querySelector("#whPayoutSave"),status=card.querySelector("#whPayoutStatus");
 const names={mpesa:"M-Pesa",bank:"Bank account",paypal:"PayPal",crypto:"Crypto wallet"},icons={mpesa:"M",bank:"▤",paypal:"P",crypto:"◇"};
 let methods=[],editingId=null,withdrawalsEnabled=false;
 const mask=m=>{const v=String(m.destination||"");if(m.type==="paypal"){const p=v.split("@");return p.length===2?p[0].slice(0,2)+"•••@"+p[1]:"••••";}return v.length>8?v.slice(0,3)+"••••"+v.slice(-3):"••••";};
 const render=()=>{
  list.innerHTML=methods.length?methods.map(m=>'<article class="wh-payout-item"><div class="wh-payout-item-main"><span class="wh-payout-icon">'+icons[m.type]+'</span><div class="wh-payout-item-copy"><b>'+esc(names[m.type]||"Payment method")+'</b><small>'+esc(m.label)+' · '+esc(mask(m))+(m.network?" · "+esc(m.network):"")+'</small><span class="'+(m.type==="mpesa"&&withdrawalsEnabled?"wh-payout-default":"wh-payout-coming")+'">'+(m.type==="mpesa"?(withdrawalsEnabled?"AVAILABLE FOR WITHDRAWAL":"SAVED · WITHDRAWALS NOT ENABLED"):"COMING SOON · NOT ACTIVE")+'</span></div></div><div class="wh-payout-item-actions"><button type="button" class="wh-secondary" data-payout-edit="'+esc(m.id)+'">Edit</button><button type="button" class="wh-secondary" data-payout-delete="'+esc(m.id)+'">Remove</button></div></article>').join(""):'<div class="wh-payout-empty">No payment methods registered. Add one below before requesting a withdrawal.</div>';
  if(form){
   let field=form.querySelector("#whPayoutChoice");
   if(!field){const wrap=document.createElement("label");wrap.id="whPayoutChoiceWrap";wrap.innerHTML='REGISTERED PAYOUT METHOD <select id="whPayoutChoice" name="payoutMethodId" required><option value="">Choose a registered payout method</option></select><small>Select the exact destination you want this withdrawal sent to.</small>';field=wrap.querySelector("select");const submit=form.querySelector('button[type="submit"]');form.insertBefore(wrap,submit||null);}
   const selected=field.value;
   field.innerHTML='<option value="">Choose a registered payout method</option>'+methods.map(m=>'<option value="'+esc(m.id)+'" '+(m.type!=="mpesa"||!withdrawalsEnabled?"disabled":"")+'>'+esc(m.label)+' · '+esc(names[m.type])+' · '+(m.type==="mpesa"?(withdrawalsEnabled?"Available":"Setup pending"):"Coming soon")+'</option>').join("");
   if(methods.some(m=>m.id===selected&&m.type==="mpesa"))field.value=selected;
   field.required=true;
   const button=form.querySelector('button[type="submit"]');if(button){button.textContent=withdrawalsEnabled?"Request withdrawal":"Withdrawals not enabled yet";button.disabled=!withdrawalsEnabled;}
  }
 };
 const load=async()=>{try{const d=await api("/api/my/payout-methods");methods=Array.isArray(d.methods)?d.methods:[];withdrawalsEnabled=d.withdrawalsEnabled===true;const availability=card.querySelector("#whPayoutAvailability");if(availability)availability.textContent=withdrawalsEnabled?"M-Pesa withdrawals enabled":"Withdrawals currently unavailable";render();update();}catch(e){status.textContent="Could not load your registered payout methods: "+e.message;}};
 const update=()=>{
  const t=type.value,copy={mpesa:["M-PESA PHONE NUMBER","0712345678 or +254712345678"],bank:["BANK ACCOUNT DETAILS","Bank name, account name and account number"],paypal:["PAYPAL EMAIL ADDRESS","name@example.com"],crypto:["CRYPTO WALLET ADDRESS","Paste wallet address"]}[t]||["DESTINATION","Enter payout destination"];
  detailLabel.firstChild.textContent=copy[0];detail.placeholder=copy[1];detail.inputMode=t==="mpesa"?"tel":"text";networkLabel.hidden=t!=="crypto";status.textContent=t==="mpesa"?(withdrawalsEnabled?"M-Pesa withdrawals are configured and available.":"You can save this M-Pesa number now, but WORKHUB withdrawals are not enabled yet."):"";
 };
 const reset=()=>{editingId=null;type.value="";detail.value="";label.value="";network.value="";card.querySelector("#whPayoutEditorTitle").textContent="Add a payment method";save.textContent="Save payment method";update();};
 type.addEventListener("change",update);
 save.addEventListener("click",async()=>{
  const t=type.value,v=detail.value.trim(),l=label.value.trim(),net=network.value.trim();
  if(!t){status.textContent="Choose the payment method you want to add.";type.focus();return;}
  if(l.length<2){status.textContent="Enter a label for this payment method.";label.focus();return;}
  if(!v){status.textContent="Enter the destination for this payment method.";detail.focus();return;}
  if(t==="mpesa"&&!/^(?:\+?254|0)7\d{8}$/.test(v.replace(/[\s-]/g,""))){status.textContent="Enter a valid Kenyan M-Pesa number.";detail.focus();return;}
  if(t==="paypal"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)){status.textContent="Enter a valid PayPal email address.";detail.focus();return;}
  if(t==="crypto"&&!net){status.textContent="Enter the crypto network.";network.focus();return;}
  save.disabled=true;
  try{
   const payload={type:t,label:l,destination:v,network:net};
   await api(editingId?"/api/my/payout-methods/"+encodeURIComponent(editingId):"/api/my/payout-methods",{method:editingId?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   status.textContent="Payment method saved to your WORKHUB account.";reset();await load();
  }catch(e){status.textContent=e.message||"Could not save this payment method.";}
  finally{save.disabled=false;}
 });
 card.querySelector("#whPayoutCancel").addEventListener("click",reset);
 list.addEventListener("click",async e=>{
  const edit=e.target.closest("[data-payout-edit]"),del=e.target.closest("[data-payout-delete]");
  if(edit){const m=methods.find(x=>x.id===edit.dataset.payoutEdit);if(!m)return;card.style.removeProperty("display");card.style.setProperty("display","block","important");methodsButton.setAttribute("aria-expanded","true");if(form)form.style.setProperty("display","none","important");withdrawButton.setAttribute("aria-expanded","false");editingId=m.id;type.value=m.type;detail.value=m.destination||"";label.value=m.label||"";network.value=m.network||"";card.querySelector("#whPayoutEditorTitle").textContent="Edit "+(names[m.type]||"payment method");save.textContent="Update payment method";update();detail.focus();}
  if(del){if(!confirm("Remove this registered payment method?"))return;try{await api("/api/my/payout-methods/"+encodeURIComponent(del.dataset.payoutDelete),{method:"DELETE"});if(editingId===del.dataset.payoutDelete)reset();await load();status.textContent="Payment method removed from your account.";}catch(err){status.textContent=err.message;}}
 });
 if(form&&!form.dataset.payoutMethodBound){
  form.dataset.payoutMethodBound="1";
  form.addEventListener("submit",e=>{const choice=form.querySelector("#whPayoutChoice");if(!choice||!choice.value){e.preventDefault();e.stopImmediatePropagation();status.textContent="Choose a registered M-Pesa payout method before requesting a withdrawal.";choice?.focus();}},true);
 }
 update();load();
}
async function loadRapidReachOffersV2(){
 const status=$("#whRapidReachOffersV2Status"),button=$("#whRapidReachOffersV2Open"),close=$("#whRapidReachOffersV2Close"),consent=$("#whRapidReachOffersConsent"),wrap=$("#whRapidReachOffersV2FrameWrap"),frame=$("#whRapidReachOffersV2Frame"),card=$("#whRapidReachOffersV2Card");
 if(!status||!button||!close||!consent||!wrap||!frame)return;
 if(card)card.hidden=true;
 const updateButton=()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;};
 if(button.dataset.bound!=="1"){
  button.dataset.bound="1";
  consent.addEventListener("change",updateButton);
  button.addEventListener("click",async()=>{
   if(!consent.checked){status.textContent="Please give consent before opening RapidoReach offers.";return;}
   button.disabled=true;button.textContent="Opening offers…";status.textContent="Creating your secure, member-linked offer session…";
   try{
    const d=await api("/api/my/rapidoreach-offers-v2/session",{method:"POST",body:JSON.stringify({consentAccepted:true})});
    const url=new URL(String(d.hostedOfferwallUrl||""));
    if(url.protocol!=="https:"||!(url.hostname==="rapidoreach.com"||url.hostname.endsWith(".rapidoreach.com")))throw Error("WORKHUB received an invalid RapidoReach offerwall URL.");
    frame.src=url.toString();wrap.hidden=false;close.hidden=false;status.textContent="RapidoReach offers are open below. Follow each provider's instructions.";
    button.textContent="Refresh offer session";button.dataset.enabled="1";updateButton();
   }catch(error){
    status.textContent="RapidoReach offers could not be opened. Please try again.";
    button.textContent="Try again";button.dataset.enabled="1";updateButton();
   }
  });
  close.addEventListener("click",()=>{frame.src="about:blank";wrap.hidden=true;close.hidden=true;status.textContent="Offerwall closed. Your provider-confirmed reward records are unaffected.";});
 }
 button.disabled=true;button.dataset.enabled="0";button.textContent="Checking availability…";
 try{
  const d=await api("/api/my/rapidoreach-offers-v2/status");
  if(!d.enabled){
   status.textContent=d.message||"RapidoReach is reviewing the WORKHUB offer placement. Offers will appear here after approval.";
   button.textContent="Awaiting provider approval";button.dataset.enabled="0";button.disabled=true;return;
  }
  if(card)card.hidden=false;
  status.textContent="RapidoReach offers are available. Give consent to open your secure offer session.";
  button.textContent="Open RapidoReach offers";button.dataset.enabled="1";updateButton();
 }catch(error){
  status.textContent="Offer placement availability could not be checked. Please refresh this page to retry.";
  button.textContent="Offers temporarily unavailable";button.dataset.enabled="0";button.disabled=true;
 }
}
async function loadRapidReach(){
 const status=$("#whRapidReachStatus"),button=$("#whRapidReachOpen"),wrap=$("#whRapidReachFrameWrap"),frame=$("#whRapidReachFrame"),close=$("#whRapidReachClose"),consent=$("#whRapidReachConsent"),card=$("#whRapidReachCard");
 if(!status||!button||!wrap||!frame||!close||!consent)return;
 if(card)card.hidden=true;
 const updateButton=()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;};
 if(button.dataset.bound!=="1"){
  button.dataset.bound="1";consent.addEventListener("change",updateButton);
  button.addEventListener("click",async()=>{
   if(!consent.checked){status.textContent="Please review the provider privacy notice and give consent before opening surveys.";return;}
   button.disabled=true;button.textContent="Opening surveys…";status.textContent="Preparing your secure survey session…";
   try{
    const d=await api("/api/my/rapidoreach-wall",{method:"POST",body:JSON.stringify({consentAccepted:true})});
    if(!d.url||!/^https:\/\/www\.rapidoreach\.com\/ofw\//i.test(d.url))throw Error("WORKHUB received an invalid RapidoReach offerwall URL.");
    frame.src=d.url;wrap.hidden=false;close.hidden=false;status.textContent="RapidoReach surveys are loaded below. The provider controls eligibility and completion.";
    button.textContent="Refresh survey session";button.dataset.enabled="1";updateButton();
   }catch(e){status.textContent="RapidoReach surveys are temporarily unavailable. Please try again.";button.textContent="Try again";button.dataset.enabled="1";updateButton();}
  });
  close.addEventListener("click",()=>{frame.src="about:blank";wrap.hidden=true;close.hidden=true;status.textContent="Survey session closed. Provider reward records are unaffected.";});
 }
 button.disabled=true;button.dataset.enabled="0";button.textContent="Checking availability…";
 try{
  const d=await api("/api/my/provider-status"),p=d.providers?.rapidoreach||{};
  if(p.status==="disabled"||p.canLaunch===false){status.textContent=p.message||"RapidoReach is not available for member accounts yet.";button.textContent="Surveys unavailable";return;}
  if(card)card.hidden=false;
  status.textContent="RapidoReach is ready. Review its privacy notice and give consent to open surveys.";
  button.textContent="Open RapidoReach surveys";button.dataset.enabled="1";updateButton();
 }catch(e){status.textContent="RapidoReach availability will be checked securely when you open surveys.";button.textContent="Open RapidoReach surveys";button.dataset.enabled="1";updateButton();}
}
function bindProviderPicker(){
 const picker=$("#whProviderPicker");if(!picker||picker.dataset.bound==="1")return;picker.dataset.bound="1";
 const cards={theoremreach:$("#whTheoremReachCard"),torox:$("#whToroxCard"),adswedmedia:$("#whAdswedMediaCard"),rapidoreach:$("#whRapidReachOffersV2Card")};
 const rapidReachCards=[$("#whRapidReachOffersV2Card"),$("#whRapidReachCard")];
 picker.addEventListener("click",event=>{
  const trigger=event.target.closest("[data-wh-provider-open]");if(!trigger)return;
  const key=trigger.dataset.whProviderOpen;
  if(key==="rapidoreach"){
   Object.values(cards).forEach(card=>{if(card)card.hidden=true;});
   rapidReachCards.forEach(card=>{if(card)card.hidden=false;});
   picker.hidden=true;
   cards.rapidoreach?.scrollIntoView({behavior:"smooth",block:"start"});
   return;
  }
  Object.entries(cards).forEach(([name,card])=>{if(card)card.hidden=name!==key;});
  $("#whRapidReachCard").hidden=true;
  picker.hidden=true;cards[key]?.scrollIntoView({behavior:"smooth",block:"start"});
 });
 $("#wh-providers")?.addEventListener("click",event=>{
  if(!event.target.closest("[data-wh-provider-back]"))return;
  Object.values(cards).forEach(card=>{if(card)card.hidden=true;});
  $("#whRapidReachCard").hidden=true;
  picker.hidden=false;picker.scrollIntoView({behavior:"smooth",block:"start"});
 });
}
async function loadTheoremReach(){
 const status=$("#whTheoremReachStatus"),button=$("#whTheoremReachOpen"),consent=$("#whTheoremReachConsent"),card=$("#whTheoremReachCard");
 if(!status||!button||!consent)return;
 if(card)card.hidden=true;
 const updateButton=()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;};
 if(button.dataset.bound!=="1"){
  button.dataset.bound="1";consent.addEventListener("change",updateButton);
  button.addEventListener("click",async()=>{
   if(!consent.checked){status.textContent="Please review TheoremReach’s privacy notice and give consent before opening surveys.";return;}
   const popup=window.open("about:blank","_blank");if(!popup){status.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;
   button.disabled=true;button.textContent="Opening surveys…";
   try{const launch=await api("/api/my/theoremreach-wall",{method:"POST",body:JSON.stringify({consentAccepted:true})});if(!launch.url||!launch.url.startsWith("https://theoremreach.com/respondent_entry/"))throw Error("TheoremReach did not return a valid survey link.");popup.location.replace(launch.url);status.textContent="TheoremReach opened in a new tab. Its eligibility and completion rules apply.";}
   catch(error){popup.close();status.textContent="TheoremReach surveys are temporarily unavailable. Please try again later."; }
   finally{button.textContent="Open TheoremReach surveys";button.dataset.enabled="1";updateButton();}
  });
 }
 button.dataset.enabled="0";button.disabled=true;button.textContent="Checking availability…";
 try{
  const d=await api("/api/my/provider-status"),p=d.providers?.theoremreach||{};
  if(!p.canLaunch){status.textContent=p.message||"This activity is not available yet. Please check back later.";button.textContent="Awaiting provider approval";return;}
  status.textContent="TheoremReach is available. Review its privacy notice and give consent to open surveys.";
  button.textContent="Open TheoremReach surveys";button.dataset.enabled="1";updateButton();
 }catch(error){status.textContent="TheoremReach availability could not be checked. Please try again later.";button.textContent="Surveys temporarily unavailable";}
}
async function loadTorox(){
 const card=$("#whToroxCard"),status=$("#whToroxStatus"),button=$("#whToroxOpen"),consent=$("#whToroxConsent"),close=$("#whToroxClose"),wrap=$("#whToroxFrameWrap"),frame=$("#whToroxFrame");
 if(!card||!status||!button||!consent||!frame)return;
 card.hidden=true;button.disabled=true;button.textContent="Checking availability…";status.textContent="Checking Torox placement approval…";
 if(consent.dataset.bound!=="1"){consent.dataset.bound="1";consent.addEventListener("change",()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;});}
 if(!button.dataset.bound){
  button.dataset.bound="1";
  button.addEventListener("click",async()=>{
   if(!consent.checked){status.textContent="Review the provider information and consent before opening Torox.";return;}
   button.disabled=true;button.textContent="Opening Torox…";
   try{
    const session=await api("/api/my/torox/session",{method:"POST",body:JSON.stringify({consentAccepted:true})});
    if(!session.wallUrl||!/^https:\/\/wall\.torox\.io\//i.test(session.wallUrl))throw Error("WORKHUB received an invalid Torox session link.");
    frame.src=session.wallUrl;wrap.hidden=false;close.hidden=false;status.textContent="Torox offers are open. Complete activities only if you meet each campaign's requirements.";
   }catch(error){status.textContent=error.message||"Torox could not be opened. Please try again later.";}
   finally{button.disabled=!consent.checked;button.textContent="Open Torox offers";}
  });
 }
 if(close&&!close.dataset.bound){close.dataset.bound="1";close.addEventListener("click",()=>{frame.src="about:blank";wrap.hidden=true;close.hidden=true;status.textContent="Torox offerwall closed.";});}
 try{
  const p=await api("/api/my/torox/status");
  if(!p.canLaunch){status.textContent=p.message||"Torox is not available yet.";button.dataset.enabled="0";button.disabled=true;return;}
  status.textContent="Torox is connected. Review the provider information and consent before opening offers.";
  button.dataset.enabled="1";button.disabled=!consent.checked;button.textContent="Open Torox offers";
 }catch(error){status.textContent="Torox availability could not be checked. Please try again later.";button.dataset.enabled="0";button.disabled=true;}
}
async function loadAdswedMedia(){
 const card=$("#whAdswedMediaCard"),status=$("#whAdswedMediaStatus"),button=$("#whAdswedMediaOpen"),consent=$("#whAdswedMediaConsent");
 if(!card||!status||!button||!consent)return;
 card.hidden=true;button.disabled=true;button.dataset.enabled="0";button.textContent="Checking availability…";
 if(consent.dataset.bound!=="1"){consent.dataset.bound="1";consent.addEventListener("change",()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;});}
 try{
  const data=await api("/api/my/adswedmedia/status");
  if(!data.canLaunch){status.textContent="AdSwedMedia campaigns will appear here after the required publisher permissions and secure setup are complete.";button.textContent="Awaiting availability";return;}
  status.textContent="AdSwedMedia is connected. Review the provider information and give consent before opening eligible offers.";
  button.dataset.enabled="1";button.disabled=!consent.checked;button.textContent="Open AdSwedMedia offers";
  if(!button.dataset.bound){
   button.dataset.bound="1";
   button.addEventListener("click",async()=>{
    if(!consent.checked){status.textContent="Review the provider information and consent before opening AdSwedMedia.";return;}
    const popup=window.open("about:blank","_blank");if(!popup){status.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;
    button.disabled=true;button.textContent="Opening AdSwedMedia…";
    try{
     const session=await api("/api/my/adswedmedia/session",{method:"POST",body:JSON.stringify({consentAccepted:true})});
     if(!session.url||!/^https:\/\/adswedmedia\.com\//i.test(session.url))throw Error("WORKHUB received an invalid AdSwedMedia session link.");
     popup.location.replace(session.url);status.textContent="AdSwedMedia opened. Follow the provider's campaign instructions and eligibility rules.";
    }catch(error){popup.close();status.textContent=error.message||"AdSwedMedia could not be opened. Please try again.";}
    finally{button.disabled=!consent.checked;button.textContent="Open AdSwedMedia offers";}
   });
  }
 }catch(error){status.textContent="AdSwedMedia availability could not be checked. Please try again later.";button.textContent="Temporarily unavailable";}
}
async function loadCpagrip(){
 const status=$("#whCpagripStatus"),button=$("#whCpagripOpen"),consent=$("#whCpagripConsent"),card=$("#whCpagripCard");
 if(!status||!button||!consent)return;
 if(card)card.hidden=true;
 button.hidden=true;button.style.display="none";button.disabled=true;button.dataset.enabled="0";
 if(consent.dataset.bound!=="1"){consent.dataset.bound="1";consent.addEventListener("change",()=>{button.disabled=button.dataset.enabled!=="1"||!consent.checked;});}
 status.textContent="";
 try{
  const d=await api("/api/my/provider-status"),p=d.providers?.cpagrip||{};
  if(!p.canLaunch){status.textContent="CPAGrip campaigns will appear here when they become available.";return;}
  if(card)card.hidden=false;
  status.textContent="CPAGrip is connected. Review its privacy notice and consent before opening eligible offers.";
  button.hidden=false;button.style.display="";button.dataset.enabled="1";button.disabled=!consent.checked;button.textContent="Open CPAGrip offers";
  if(!button.dataset.bound){
   button.dataset.bound="1";
   button.addEventListener("click",async()=>{
    if(!consent.checked){status.textContent="Please review the provider privacy notice and give consent before opening CPAGrip.";return;}
    button.disabled=true;button.textContent="Opening CPAGrip…";
    try{
     const popup=window.open("about:blank","_blank");if(!popup)throw Error("Allow pop-ups for WORKHUB, then try again.");popup.opener=null;
     const launch=await api("/api/my/cpagrip-wall",{method:"POST",body:JSON.stringify({consentAccepted:true})});
     if(!launch.url||!/^\/cpagrip\/wall\/[a-f0-9]{48}$/i.test(launch.url))throw Error("WORKHUB received an invalid CPAGrip wall URL.");
     popup.location.replace(launch.url);status.textContent="CPAGrip offer wall opened in a new tab.";
    }catch(e){status.textContent="CPAGrip offers could not be opened. Please try again.";button.textContent="Retry CPAGrip offers";button.disabled=!consent.checked;}
   });
  }
 }catch(e){status.textContent="CPAGrip availability could not be checked. Please try again later.";button.hidden=true;button.style.display="none";}
}
let campaignPreviewCache=null;
function campaignPreviewDateValue(offsetDays=0){
 const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()+offsetDays);
 const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);return local.toISOString().slice(0,10);
}
function campaignPreviewCsvCell(value){
 let text=String(value??"");
 if(/^[=+@\\-\\t\\r]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
function downloadCampaignPreviewCsv(){
 if(!campaignPreviewCache)return;
 const rows=[["Audience","Campaign reference","Campaign name","Confirmed conversions","Confirmed gross conversion value (KES)","Pending conversions","Period from","Period to"]];
 const append=(audience,campaigns)=>{
  (campaigns||[]).forEach(c=>rows.push([audience,c.campaign_reference,c.campaign_name,c.confirmed_conversions,c.confirmed_conversion_value_kes,c.pending_conversions,campaignPreviewCache.period.from,campaignPreviewCache.period.to]));
 };
 append("Member",campaignPreviewCache.member?.campaigns);
 if(campaignPreviewCache.publisher?.available)append("Publisher",campaignPreviewCache.publisher.campaigns);
 if(rows.length===1){rows.push(["Member","","No campaign activity in this period",0,0,0,campaignPreviewCache.period.from,campaignPreviewCache.period.to]);}
 const csv="\\uFEFF"+rows.map(row=>row.map(campaignPreviewCsvCell).join(",")).join("\\r\\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="workhub-campaign-activity-"+campaignPreviewCache.period.from+"-to-"+campaignPreviewCache.period.to+".csv";
 document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
}
async function loadCampaignEarningPreview(){
 const status=$("#whCampaignPreviewStatus"),memberRoot=$("#whMemberCampaignPreview"),publisherRoot=$("#whPublisherCampaignPreview");
 if(!status||!memberRoot||!publisherRoot)return;
 const from=$("#whCampaignPreviewFrom"),to=$("#whCampaignPreviewTo");
 if(from&&!from.value)from.value=campaignPreviewDateValue(-29);
 if(to&&!to.value)to.value=campaignPreviewDateValue(0);
 const renderMetrics=(root,summary)=>{
  root.replaceChildren();
  const values=[
   ["Confirmed conversions",summary?.confirmed_conversions||0],
   ["Confirmed conversion value",cash(summary?.confirmed_conversion_value_kes||0)],
   ["Pending review",summary?.pending_conversions||0],
   ["Reversed",summary?.reversed_conversions||0]
  ];
  values.forEach(([label,value])=>{
   const card=document.createElement("article");card.className="wh-card";card.style.cssText="padding:13px;min-width:0";
   const small=document.createElement("small");small.textContent=label;
   const strong=document.createElement("strong");strong.textContent=String(value);strong.style.cssText="display:block;margin-top:6px;font-size:19px;overflow-wrap:anywhere";
   card.append(small,strong);root.append(card);
  });
 };
 if(!loadCampaignEarningPreview.bound){
  loadCampaignEarningPreview.bound=true;
  $("#whCampaignPreviewApply")?.addEventListener("click",()=>{
   if(!from?.value||!to?.value){status.textContent="Choose both a start and end date.";return;}
   if(from.value>to.value){status.textContent="The start date must be on or before the end date.";return;}
   if((Date.parse(to.value+"T00:00:00Z")-Date.parse(from.value+"T00:00:00Z"))/86400000>89){status.textContent="Choose a date range of up to 90 days.";return;}
   loadCampaignEarningPreview();
  });
  $("#whCampaignPreviewCsv")?.addEventListener("click",downloadCampaignPreviewCsv);
 }
 status.textContent="Loading confirmed campaign activity…";
 try{
  const params=new URLSearchParams({from:from?.value||campaignPreviewDateValue(-29),to:to?.value||campaignPreviewDateValue(0)});
  const data=await api("/api/my/campaign-earning-preview?"+params.toString());
  campaignPreviewCache=data;
  renderMetrics(memberRoot,data.member?.summary||{});
  if(data.publisher?.available){
   renderMetrics(publisherRoot,data.publisher.summary||{});
   status.textContent="Updated "+new Date().toLocaleString("en-KE")+". Showing "+data.period.from+" to "+data.period.to+". Publisher workspace is active.";
  }else{
   publisherRoot.replaceChildren();
   const note=document.createElement("p");note.className="wh-empty";
   note.textContent=data.publisher?.status==="not_linked"?"No linked publisher workspace was found for this account.":data.publisher?.status==="application_review"?"Publisher reporting becomes available after application approval.":data.publisher?.status==="workspace_access_required"?"Publisher reporting becomes available after workspace access is activated.":"Publisher reporting requires an approved, DNS-verified and reviewed property.";
   publisherRoot.append(note);
   status.textContent="Updated "+new Date().toLocaleString("en-KE")+". Showing "+data.period.from+" to "+data.period.to+".";
  }
 }catch(e){
  campaignPreviewCache=null;
  status.textContent=e.message||"Campaign activity preview is temporarily unavailable.";
  memberRoot.replaceChildren();publisherRoot.replaceChildren();
 }
}


function loadDigitalPortfolio(){
 const form=$("#whPortfolioForm"),projects=$("#whPortfolioProjects"),preview=$("#whPortfolioPreview"),status=$("#whPortfolioStatus");if(!form||!projects||form.dataset.bound)return;form.dataset.bound="1";
 const key="workhub-digital-portfolio-v1";
 const clean=v=>String(v||"").trim();
 const safeUrl=v=>{try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}};
 const read=()=>{const f=Object.fromEntries(new FormData(form));f.projects=[...projects.querySelectorAll(".wh-portfolio-project")].map(card=>({title:clean(card.querySelector('[name="projectTitle"]').value),description:clean(card.querySelector('[name="projectDescription"]').value),link:clean(card.querySelector('[name="projectLink"]').value)})).filter(x=>x.title||x.description||x.link);return f;};
 const add=(p={})=>{if(projects.children.length>=8){status.textContent="You can add up to eight projects.";return;}const card=document.createElement("article");card.className="wh-portfolio-project";card.innerHTML='<label>Project title<input name="projectTitle" maxlength="120" placeholder="Project or exercise name"></label><label>What you did<textarea name="projectDescription" rows="3" maxlength="700" placeholder="Explain your contribution, tools used and what you learned."></textarea></label><label>Public project link (optional)<input name="projectLink" type="url" maxlength="500" placeholder="https://..."></label><button type="button" class="wh-action wh-secondary wh-portfolio-remove">Remove project</button>';projects.appendChild(card);card.querySelector('[name="projectTitle"]').value=p.title||"";card.querySelector('[name="projectDescription"]').value=p.description||"";card.querySelector('[name="projectLink"]').value=p.link||"";card.addEventListener("input",render);card.querySelector("button").onclick=()=>{card.remove();render();};};
 const render=()=>{const v=read(),skills=clean(v.skills).split(",").map(x=>x.trim()).filter(Boolean);preview.innerHTML='<div class="wh-portfolio-public"><p class="wh-kicker">PORTFOLIO</p><h2>'+esc(v.name||"Your name")+'</h2><h3>'+esc(v.headline||"Your professional headline")+'</h3><p>'+esc(v.about||"Add a short introduction about your skills and interests.")+'</p><div class="wh-portfolio-tags">'+skills.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div><h3>Selected projects</h3>'+(v.projects.length?v.projects.map(p=>'<article><h4>'+esc(p.title||"Project")+'</h4><p>'+esc(p.description)+'</p>'+(safeUrl(p.link)?'<a href="'+esc(safeUrl(p.link))+'" target="_blank" rel="noopener noreferrer">View project ↗</a>':"")+'</article>').join(""):'<p class="wh-muted">Add a project to show practical work and learning.</p>')+'</div>';};
 form.addEventListener("input",render);$("#whPortfolioAdd")?.addEventListener("click",()=>{add();render();});
 form.addEventListener("submit",e=>{e.preventDefault();try{localStorage.setItem(key,JSON.stringify(read()));status.textContent="Portfolio saved in this browser on this device."; }catch{status.textContent="This browser could not save the draft. Export it to keep a copy."; }});
 $("#whPortfolioClear")?.addEventListener("click",()=>{if(!window.confirm("Clear this portfolio draft from this device?"))return;form.reset();projects.innerHTML="";add();try{localStorage.removeItem(key);}catch{}status.textContent="Draft cleared from this device.";render();});
 $("#whPortfolioExport")?.addEventListener("click",()=>{const v=read(),skills=clean(v.skills).split(",").map(x=>x.trim()).filter(Boolean);const body='<main><h1>'+esc(v.name)+'</h1><h2>'+esc(v.headline)+'</h2><p>'+esc(v.about)+'</p><h3>Skills</h3><ul>'+skills.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul><h3>Projects</h3>'+v.projects.map(p=>'<article><h4>'+esc(p.title)+'</h4><p>'+esc(p.description)+'</p>'+(safeUrl(p.link)?'<a href="'+esc(safeUrl(p.link))+'">View project</a>':"")+'</article>').join("")+'</main>';const doc='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(v.name||"Portfolio")+' — Portfolio</title><style>body{font:16px/1.6 system-ui,sans-serif;color:#19324b;background:#f4f7fa;margin:0;padding:32px}main{max-width:850px;margin:auto;background:#fff;padding:32px;border-radius:18px}h1{color:#12304b}a{color:#145f8a}</style>'+body+'</html>';const blob=new Blob([doc],{type:"text/html;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="workhub-portfolio.html";a.click();URL.revokeObjectURL(url);status.textContent="HTML portfolio exported. Review it before sharing publicly.";});
 try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(saved){for(const k of ["name","headline","about","skills"])if(form.elements.namedItem(k))form.elements.namedItem(k).value=saved[k]||"";(saved.projects||[]).forEach(add);} }catch{}if(!projects.children.length)add();render();
}
function loadOpportunityTracker(){
 const host=$("#whOpportunityTracker"),form=$("#whTrackerForm"),status=$("#whTrackerStatus");
 if(!host||!form||form.dataset.bound)return;form.dataset.bound="1";
 const statuses=[["saved","Saved"],["preparing","Preparing"],["applied","Applied"],["interview","Interview"],["offer","Offer"],["rejected","Not selected"],["withdrawn","Withdrawn"],["closed","Closed"]];
 const options=current=>statuses.map(([v,l])=>'<option value="'+v+'" '+(v===current?"selected":"")+'>'+l+'</option>').join("");
 const date=v=>v?String(v).slice(0,10):"";
 let records=[];
 const render=rows=>{
  records=rows;
  if(!rows.length){host.innerHTML='<div class="wh-empty">Your tracker is empty. Save a genuine opportunity to keep its deadline and application progress organised.</div>';return;}
  host.innerHTML=rows.map(x=>'<article class="wh-tracker-item" data-id="'+esc(x.id)+'"><div class="wh-tracker-item-main"><div><h3>'+esc(x.title)+'</h3><p>'+esc(x.organisation)+'</p></div><span class="wh-tracker-deadline">'+(x.deadline?'Deadline · '+esc(date(x.deadline)):'No deadline added')+'</span></div><div class="wh-tracker-links"><a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">Opportunity source ↗</a>'+(x.application_url?'<a href="'+esc(x.application_url)+'" target="_blank" rel="noopener noreferrer">Application page ↗</a>':"")+'</div><label>Status<select class="wh-tracker-status">'+options(x.status)+'</select></label><label>Private notes<textarea class="wh-tracker-notes" maxlength="4000" rows="2">'+esc(x.notes||"")+'</textarea></label><div class="wh-tracker-actions"><button type="button" class="wh-action wh-tracker-save">Save changes</button><button type="button" class="wh-action wh-secondary wh-tracker-delete">Remove</button><span class="wh-tracker-row-status" role="status"></span></div></article>').join("");
 };
 const refresh=async()=>{host.innerHTML='<div class="wh-empty">Loading your saved opportunities…</div>';try{const d=await api("/api/opportunity-tracker");render(d.opportunities||[]);}catch(e){host.innerHTML='<div class="wh-notice" role="alert">'+esc(e.message||"Unable to load your tracker.")+'</div>';}};
 form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector('button[type="submit"]');b.disabled=true;b.textContent="Saving…";status.textContent="";const v=Object.fromEntries(new FormData(form));try{await api("/api/opportunity-tracker",{method:"POST",body:JSON.stringify({title:v.title,organisation:v.organisation,status:"saved",sourceUrl:v.sourceUrl,applicationUrl:v.applicationUrl,deadline:v.deadline||null,notes:v.notes||""})});form.reset();status.textContent="Opportunity saved to your private tracker.";await refresh();}catch(err){status.textContent=err.message;}finally{b.disabled=false;b.textContent="Save opportunity";}});
 host.addEventListener("click",async e=>{const card=e.target.closest(".wh-tracker-item");if(!card)return;const rowStatus=card.querySelector(".wh-tracker-row-status"),id=card.dataset.id,original=records.find(x=>x.id===id);if(!original)return;if(e.target.closest(".wh-tracker-save")){try{await api("/api/opportunity-tracker/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({title:original.title,organisation:original.organisation,status:card.querySelector(".wh-tracker-status").value,sourceUrl:original.source_url,applicationUrl:original.application_url||"",deadline:date(original.deadline)||null,notes:card.querySelector(".wh-tracker-notes").value})});rowStatus.textContent="Saved.";await refresh();}catch(err){rowStatus.textContent=err.message;}}else if(e.target.closest(".wh-tracker-delete")){if(!window.confirm("Remove this opportunity from your tracker?"))return;try{await api("/api/opportunity-tracker/"+encodeURIComponent(id),{method:"DELETE"});records=records.filter(x=>x.id!==id);render(records);}catch(err){rowStatus.textContent=err.message;}}});
 $("#whTrackerRefresh")?.addEventListener("click",refresh);
 refresh();
}
function show(name,options={}){if(!workspacePages.has(name))name="overview";current=name;if(options.persist!==false)saveWorkspaceRoute(name,Boolean(options.replace));const pageName=name;const shell=$("#whShell");if(!shell)return;shell.classList.toggle("wh-section-open",name!=="overview");const content=shell.querySelector(".wh-content");if(content){content.hidden=false;content.style.display="block";content.style.visibility="visible";}const pageMeta={overview:["Overview","Explore practical learning, useful guides and current digital opportunities."],wallet:["My Earnings & Withdrawals","Review your approved balance, pending rewards and payout activity."],tasks:["Explore Opportunities","Review available WORKHUB assignments, eligibility and participation requirements."],"partner-opportunities":["Partner Opportunities","Browse optional campaigns with verified traffic permission, funding and eligibility checks."],tracker:["Opportunity Tracker","Privately organise opportunities, application progress and deadlines."],portfolio:["Digital Portfolio Builder","Present your real skills, projects and experience in a shareable portfolio."],providers:["Partner Offers & Surveys","Choose whether to explore optional provider-hosted offers and surveys."],work:["My Participation","Track your applications, active opportunities and submitted work."],membership:["Membership","View your WORKHUB membership information."],academy:["WORKHUB Academy","Build skills and learn how WORKHUB assignments work."],updates:["Notifications","Stay informed about account activity and announcements."],profile:["My Profile","Manage your personal details and referral information."],"cv-builder":["CV Builder","Prepare a clear CV using your real skills, education and experience."],settings:["Account Settings","Manage your account details and sign-in security."],support:["Help & Support","Get assistance and follow your support requests."],"hub-iq":["HUB IQ","Your free WORKHUB intelligent assistant."],growth:["Progress & Challenges","Track your verified work milestones and community recognition."],social:["Post & Earn","Share funded campaign content and earn after public-post verification."]};const meta=pageMeta[name]||pageMeta[pageName]||pageMeta.overview;const title=shell.querySelector("#whPageTitle"),crumb=shell.querySelector("#whPageCrumb"),description=shell.querySelector("#whPageDescription");const compactPageHeading=name==="providers";const pageHeading=shell.querySelector(".wh-page-context");if(pageHeading){pageHeading.hidden=compactPageHeading;pageHeading.style.setProperty("display",compactPageHeading?"none":"block","important");}if(compactPageHeading){const compactPage=shell.querySelector("#wh-"+pageName),intro=compactPage?.firstElementChild;if(intro&&!intro.hasAttribute("data-wh-keep-intro")&&!intro.dataset.whCompactIntroRemoved){intro.querySelector(":scope > .wh-kicker")?.remove();intro.querySelector(":scope > h3")?.remove();intro.querySelector(":scope > p")?.remove();intro.classList.remove("wh-card");intro.style.setProperty("margin","0","important");intro.style.setProperty("padding","0","important");intro.style.setProperty("border","0","important");intro.style.setProperty("background","transparent","important");intro.dataset.whCompactIntroRemoved="1";}if(compactPage?.firstElementChild)compactPage.firstElementChild.style.setProperty("margin-top","0","important");}if(title)title.textContent=meta[0];if(crumb)crumb.textContent=meta[0].toUpperCase();if(description){description.textContent=meta[1];description.hidden=compactPageHeading;description.style.removeProperty("display");if(compactPageHeading)description.style.setProperty("display","none","important");}const activeNav=activeNavigationTarget||shell.querySelector(`#whNavigation [data-wh="${name}"]:not([data-wh-daily-login="true"])`);activeNavigationTarget=null;shell.querySelectorAll("#whNavigation [data-wh]").forEach(b=>{const active=b===activeNav;b.classList.toggle("active",active);if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});shell.querySelectorAll(".wh-page:not(#wh-hub-iq)").forEach(p=>{const active=p.id==="wh-"+pageName;p.classList.toggle("active",active);p.hidden=!active;p.style.display=active?"block":"none";p.style.visibility=active?"visible":"hidden";});if(name==="providers"||name==="social"){const activePage=shell.querySelector("#wh-"+pageName);const resetSectionScroll=()=>{if(content)content.scrollTop=0;if(activePage)activePage.scrollTop=0;shell.scrollTop=0;document.scrollingElement?.scrollTo(0,0);};resetSectionScroll();requestAnimationFrame(resetSectionScroll);const page=shell.querySelector("#wh-"+pageName),pageHeading=shell.querySelector(".wh-page-context");content?.style.setProperty("padding-top","0","important");content?.style.setProperty("gap","0","important");content?.style.setProperty("row-gap","0","important");content?.style.setProperty("column-gap","0","important");pageHeading?.style.setProperty("margin","0","important");pageHeading?.style.setProperty("padding","0","important");pageHeading?.style.setProperty("border","0","important");pageHeading?.style.setProperty("height","auto","important");pageHeading?.style.setProperty("min-height","0","important");page?.style.setProperty("margin","0","important");page?.style.setProperty("padding-top","0","important");page?.firstElementChild?.style.setProperty("margin-top","0","important");}if(name==="overview")loadOverview();if(name==="membership")loadMembership();if(name==="academy")loadAcademy();if(name==="updates")loadUpdates();if(name==="profile")loadProfile();if(name==="cv-builder")loadCvBuilder();if(name==="interview-practice")loadInterviewPractice();if(name==="cover-letter")loadCoverLetter();if(name==="settings")loadSettings();if(name==="support")loadTickets();if(name==="growth")loadGrowth();if(name==="tasks"){loadTasks();}if(name==="partner-opportunities"){loadPartnerCampaigns();}if(name==="tracker"){loadOpportunityTracker();}if(name==="portfolio"){loadDigitalPortfolio();}if(name==="providers"){bindProviderPicker();loadTheoremReach();loadTorox();loadAdswedMedia();loadCpagrip();loadRapidReach();loadRapidReachOffersV2();}if(name==="wallet"){window.loadWallet?.();loadCampaignEarningPreview();}if(name==="work")loadWork();if(name==="social")loadSocial();if(name==="hub-iq")loadHubIq();}
function loadCoverLetter(){
 const form=$("#whCoverForm"),preview=$("#whCoverPreview"),status=$("#whCoverStatus");if(!form||!preview||form.dataset.bound)return;form.dataset.bound="1";
 const fields=["name","email","phone","location","company","role","motivation","skills","example","contribution"];
 const values=()=>Object.fromEntries(fields.map(k=>[k,form.elements.namedItem(k)?.value.trim()||""]));
 const build=v=>[
  v.name||"Your Name",
  [v.email,v.phone,v.location].filter(Boolean).join(" · "),
  "",
  v.company||"Hiring Manager",
  "",
  "RE: Application for "+(v.role||"[Role / opportunity title]"),
  "",
  "Dear Hiring Manager,",
  "",
  v.motivation||"[Explain why you are interested in this specific role and organisation.]",
  "",
  v.skills?"My relevant skills include "+v.skills+".":"[Describe the skills you can genuinely demonstrate that match the role.]",
  "",
  v.example||"[Give one concise, truthful example of a relevant project, responsibility or experience and explain your contribution.]",
  "",
  v.contribution||"[Briefly explain how you could contribute to the organisation.]",
  "",
  "Thank you for considering my application. I would welcome the opportunity to discuss how my skills and experience relate to this role.",
  "",
  "Yours sincerely,",
  v.name||"Your Name"
 ].filter((line,i)=>!(line===""&&i>0&&i<3)).join("\n");
 const render=()=>{const v=values(),txt=build(v);preview.innerHTML=txt.split("\n").map(line=>line?'<p>'+esc(line)+'</p>':'<p class="wh-cv-contact">&nbsp;</p>').join("");};
 form.addEventListener("input",render);render();
 $("#whCoverClear")?.addEventListener("click",()=>{form.reset();render();status.textContent="Form cleared. Your draft remains only in this page.";});
 $("#whCoverCopy")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(build(values()));status.textContent="Cover letter copied. Paste it into your application or document."; }catch(e){status.textContent="Copy was unavailable in this browser. Select the preview text and copy it manually."; }});
 $("#whCoverPrint")?.addEventListener("click",()=>{const w=window.open("","_blank");if(!w){status.textContent="Allow pop-ups to print, or use your browser's print command.";return;}const safe=build(values()).split("\n").map(x=>x?'<p>'+esc(x)+'</p>':'<p>&nbsp;</p>').join("");w.document.write('<!doctype html><html><head><title>Cover Letter</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:12pt/1.65 Georgia,serif;color:#222;max-width:760px;margin:50px auto;padding:0 24px}p{margin:0 0 12px}@media print{body{margin:20mm auto}}</style></head><body>'+safe+'</body></html>');w.document.close();w.focus();w.print();});
}
function loadInterviewPractice(){
 const questionEl=$("#whInterviewQuestion"),hintEl=$("#whInterviewHint"),category=$("#whInterviewCategory"),answer=$("#whInterviewAnswer"),feedback=$("#whInterviewFeedback");
 if(!questionEl||!hintEl||!category||!answer||!feedback||category.dataset.bound)return;category.dataset.bound="1";
 const questions=[
  {c:"introduction",q:"Tell me about yourself.",h:"Give a concise introduction, mention relevant skills or learning, and explain why this opportunity interests you."},
  {c:"introduction",q:"Why are you interested in this role?",h:"Connect a real interest or strength to responsibilities in the job description."},
  {c:"introduction",q:"What do you know about our organisation?",h:"Mention facts you verified from official or credible sources. Do not guess."},
  {c:"skills",q:"What are your strongest skills?",h:"Choose one or two relevant skills and support each with a genuine example."},
  {c:"skills",q:"What is one skill you are currently improving?",h:"Name a real development area and explain the steps you are taking to improve."},
  {c:"examples",q:"Tell me about a time you solved a problem.",h:"Use STAR: Situation, Task, Action and Result. Explain your own contribution."},
  {c:"examples",q:"Describe a project or task you are proud of.",h:"Explain the goal, what you personally did, the tools or skills used and what you learned."},
  {c:"examples",q:"Tell me about a time you worked with other people.",h:"Describe how you communicated, handled responsibilities and contributed to a shared result."},
  {c:"situations",q:"What would you do if you did not understand an assigned task?",h:"Explain how you would clarify expectations, confirm priorities and ask appropriate questions."},
  {c:"situations",q:"How would you handle a deadline you may not meet?",h:"Describe how you would assess progress, communicate early and agree on a realistic next step."},
  {c:"situations",q:"Do you have any questions for us?",h:"Ask about role priorities, training, team support, how success is measured or the recruitment timeline."}
 ];
 let pool=questions.filter(q=>category.value==="all"||q.c===category.value),index=0;
 const show=()=>{pool=questions.filter(q=>category.value==="all"||q.c===category.value);if(!pool.length)return;index=index%pool.length;questionEl.textContent=pool[index].q;hintEl.textContent=pool[index].h;feedback.innerHTML="<h4>Self-review</h4><p class='wh-muted'>Write your answer, then select “Review my answer”. Your draft stays in this page only.</p>";};
 category.addEventListener("change",()=>{index=0;answer.value="";show();});
 $("#whInterviewNext")?.addEventListener("click",()=>{index=(index+1)%pool.length;answer.value="";show();});
 $("#whInterviewClear")?.addEventListener("click",()=>{answer.value="";feedback.innerHTML="<h4>Answer cleared</h4><p class='wh-muted'>Nothing was saved. Write a fresh answer when ready.</p>";});
 $("#whInterviewReview")?.addEventListener("click",()=>{
  const raw=answer.value.trim(),words=raw?raw.split(/\s+/).filter(Boolean).length:0;
  if(!words){feedback.innerHTML="<h4>Add an answer first</h4><p class='wh-muted'>Write a few sentences before reviewing your response.</p>";return;}
  const experience=/problem|challenge|time when|project|worked with|describe a time/i.test(pool[index].q);
  const checks=[
   {label:"Directly answers the question",ok:words>=25},
   {label:"Includes a specific example or detail",ok:/for example|such as|when i|during|because|I (created|organised|organized|helped|checked|learned|completed|communicated|planned|solved)/i.test(raw)},
   {label:"Explains your own action",ok:/\bI\b.{0,90}\b(did|made|created|planned|checked|helped|organised|organized|communicated|asked|learned|solved|completed|reviewed)\b/i.test(raw)},
   {label:"Mentions an outcome or lesson",ok:/result|outcome|learned|improved|completed|achieved|helped|so that/i.test(raw)}
  ];
  if(experience)checks.push({label:"Uses the STAR structure (situation, task, action, result)",ok:/situation|task|action|result/i.test(raw)});
  const good=checks.filter(x=>x.ok).length;
  feedback.innerHTML="<h4>Self-review · "+good+"/"+checks.length+" prompts covered</h4><ul>"+checks.map(x=>"<li>"+(x.ok?"✓ ":"○ ")+esc(x.label)+"</li>").join("")+"</ul><p class='wh-muted'>This is a basic writing checklist, not an assessment of your suitability. Improve any unchecked area with a truthful detail. A strong answer is clear, relevant and honest—not simply long.</p>";
 });
 show();
}
function loadCvBuilder(){
 const form=$("#whCvForm"),preview=$("#whCvPreview"),status=$("#whCvStatus");if(!form||!preview||form.dataset.bound)return;form.dataset.bound="1";
 const fields=["name","location","phone","email","profile","education","skills","projects","experience","training","referees"];
 const values=()=>Object.fromEntries(fields.map(key=>[key,form.elements.namedItem(key)?.value.trim()||""]));
 const lines=value=>value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const makeText=v=>[v.name||"Your Name",[v.location,v.phone,v.email].filter(Boolean).join(" · "), "PROFILE",v.profile,"EDUCATION",v.education,"SKILLS",v.skills,"PROJECTS / PRACTICAL EXPERIENCE",v.projects,"WORK / VOLUNTEER EXPERIENCE",v.experience,"TRAINING / CERTIFICATES",v.training,"REFEREES",v.referees].filter(Boolean).join("\n\n");
 const render=()=>{
  const v=values(),section=(title,body)=>body?'<section><h3>'+esc(title)+'</h3>'+lines(body).map(line=>'<p>'+esc(line)+'</p>').join("")+'</section>':"";
  preview.innerHTML='<h2>'+esc(v.name||"Your Name")+'</h2><p class="wh-cv-contact">'+esc([v.location,v.phone,v.email].filter(Boolean).join(" · ")||"Town or County · Phone · Email")+'</p>'+section("Professional Profile",v.profile)+section("Education",v.education)+section("Skills",v.skills)+section("Projects / Practical Experience",v.projects)+section("Work / Volunteer Experience",v.experience)+section("Training / Certificates",v.training)+section("Referees",v.referees)+(fields.slice(4).every(k=>!v[k])?'<p class="wh-muted">Your CV sections will appear here as you fill in the form.</p>':"");
 };
 form.addEventListener("input",render);
 $("#whCvClear")?.addEventListener("click",()=>{form.reset();render();status.textContent="Form cleared. Nothing was saved to your account.";});
 $("#whCvCopy")?.addEventListener("click",async()=>{const text=makeText(values());try{await navigator.clipboard.writeText(text);status.textContent="CV text copied. Paste it into your document editor."; }catch{status.textContent="Copy is unavailable in this browser. You can select the preview text and copy it manually.";}});
 $("#whCvPrint")?.addEventListener("click",()=>{const v=values(),doc='<!doctype html><html><head><meta charset="utf-8"><title>CV - '+esc(v.name||"Your Name")+'</title><style>body{font:14px/1.55 Arial,sans-serif;color:#243447;max-width:780px;margin:36px auto;padding:0 24px}h1{font-size:26px;margin:0 0 5px}h2{font-size:20px;margin:0 0 5px}h3{font-size:14px;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #ccd6e0;padding-bottom:5px;margin:22px 0 8px}p{white-space:pre-wrap;margin:6px 0}.contact{color:#52667b;font-size:12px}@media print{body{margin:0 auto;padding:0}}</style></head><body><h1>'+esc(v.name||"Your Name")+'</h1><p class="contact">'+esc([v.location,v.phone,v.email].filter(Boolean).join(" · "))+'</p>'+["profile","education","skills","projects","experience","training","referees"].map((k,i)=>v[k]?'<section><h3>'+["Professional Profile","Education","Skills","Projects / Practical Experience","Work / Volunteer Experience","Training / Certificates","Referees"][i]+'</h3>'+lines(v[k]).map(line=>'<p>'+esc(line)+'</p>').join("")+'</section>':"").join("")+'</body></html>';
  const win=window.open("","_blank");if(!win){status.textContent="Allow pop-ups for WORKHUB to print or save your CV as PDF.";return;}win.document.open();win.document.write(doc);win.document.close();win.focus();setTimeout(()=>win.print(),250);status.textContent="Print window opened. Choose “Save as PDF” to create a PDF copy.";
 });
 render();
}
async function loadHubIq(){
 const chat=$("#whIqChat"),form=$("#whIqForm"),input=$("#whIqInput"),send=$("#whIqSend"),usage=$("#whIqUsage"),status=$("#whIqStatus");
 if(!chat||!form||!input||!send)return;
 const render=messages=>{
  chat.innerHTML=(messages||[]).map(m=>{
   const tools=m.role!=="assistant"?"":'<div class="wh-iq-message-tools"><button type="button" data-iq-copy="'+esc(m.id||"")+'">Copy answer</button>'+(m.intent==="unknown"?'<a href="mailto:support@workhub.co.ke?subject=WORKHUB%20support%20question">Email support</a>':"")+"</div>";
   return '<div class="wh-iq-message '+(m.role==="user"?"user":"assistant")+'"><small>'+(m.role==="user"?"You":"🤖 HUB IQ")+'</small>'+esc(m.message)+tools+"</div>";
  }).join("")||'<div class="wh-empty"><strong>Welcome to HUB IQ</strong><br>Ask a WORKHUB question or choose a topic below.</div>';
  chat.scrollTop=chat.scrollHeight;
  chat.querySelectorAll("[data-iq-copy]").forEach(button=>button.addEventListener("click",async()=>{const item=(messages||[]).find(m=>String(m.id)===button.dataset.iqCopy);if(!item)return;try{await navigator.clipboard.writeText(item.message);button.textContent="Copied";}catch{button.textContent="Copy unavailable";}}));
 };
 const refresh=async()=>{
  const d=await api("/api/hub-iq/history");
  render(d.messages||[]);
  if(usage)usage.textContent="Daily messages remaining: "+Number(d.remaining??d.dailyLimit??20)+" of "+Number(d.dailyLimit||20);
 };
 if(!form.dataset.bound){
  form.dataset.bound="1";
  form.addEventListener("submit",async e=>{
   e.preventDefault();
   const message=input.value.trim();if(!message)return;
   send.disabled=true;status.textContent="HUB IQ is checking its WORKHUB rules…";
   const thinking=document.createElement("div");thinking.className="wh-iq-thinking";thinking.textContent="HUB IQ is thinking…";chat.appendChild(thinking);chat.scrollTop=chat.scrollHeight;
   try{
    const d=await api("/api/hub-iq/chat",{method:"POST",body:JSON.stringify({message})});
    input.value="";
    thinking.remove();
    await refresh();
    if(usage)usage.textContent="Daily messages remaining: "+Number(d.remaining||0)+" of "+Number(d.limit||20);
    status.textContent="HUB IQ answered using the "+String(d.intent||"general").replace(/_/g," ")+" rule.";
   }catch(error){
    thinking.remove();
    status.textContent=error.message||"HUB IQ could not answer. Please try again.";
   }finally{send.disabled=false;}
  });
  chat.closest(".wh-iq-shell")?.querySelectorAll("[data-hub-iq-prompt]").forEach(button=>button.addEventListener("click",()=>{input.value=button.dataset.hubIqPrompt||"";input.focus();}));
 }
 try{await refresh();}catch(error){status.textContent=error.message||"HUB IQ is temporarily unavailable.";}
}
const memberAvatars=[
 {id:"leaf",emoji:"🌿",label:"Fresh",bg:"#e3f5ec",color:"#16734b"},
 {id:"rocket",emoji:"🚀",label:"Ambition",bg:"#e8efff",color:"#3157a8"},
 {id:"light",emoji:"💡",label:"Ideas",bg:"#fff4d9",color:"#91630b"},
 {id:"target",emoji:"🎯",label:"Focus",bg:"#ffe9e8",color:"#b23e43"},
 {id:"wave",emoji:"🌊",label:"Calm",bg:"#def4f7",color:"#087b91"},
 {id:"butterfly",emoji:"🦋",label:"Creative",bg:"#f1e9ff",color:"#7044a6"},
 {id:"panda",emoji:"🐼",label:"Friendly",bg:"#edf1f5",color:"#34465b"},
 {id:"fox",emoji:"🦊",label:"Clever",bg:"#ffeadc",color:"#a64e22"},
 {id:"koala",emoji:"🐨",label:"Kind",bg:"#e9edf0",color:"#526575"},
 {id:"tiger",emoji:"🐯",label:"Bold",bg:"#fff0df",color:"#a85b18"},
 {id:"star",emoji:"⭐",label:"Bright",bg:"#fff5d9",color:"#9a7100"},
 {id:"art",emoji:"🎨",label:"Original",bg:"#fce8f1",color:"#a83e70"}
];
function memberAvatar(value,seed="member"){
 const key=String(value||"").startsWith("avatar:")?String(value).slice(7):"";
 const saved=memberAvatars.find(a=>a.id===key);if(saved)return saved;
 let hash=0;for(const ch of String(seed||"member"))hash=(hash*31+ch.charCodeAt(0))>>>0;
 return memberAvatars[hash%memberAvatars.length];
}
function applyMemberPhoto(photoUrl,img,fallback,seed="member"){
 if(img)img.hidden=true;
 if(!fallback)return;
 const avatar=memberAvatar(photoUrl,seed);
 fallback.textContent=avatar.emoji;fallback.style.background=avatar.bg;fallback.style.color=avatar.color;fallback.hidden=false;
}
async function loadHeaderAccount(){try{const d=await api("/api/my/profile");const p=d.profile||{};const fullName=String(p.full_name||"").trim();const firstName=fullName?fullName.split(/\s+/)[0]:"";const greeting=$("#whGreeting");if(greeting)greeting.textContent=firstName?"Welcome, "+firstName:(p.username?"Welcome, @"+p.username:"Welcome");const username=$("#whHeaderUsername");if(username)username.textContent=p.username?"@"+p.username:"";const status=$("#whVerificationStatus");if(status){const verified=!!p.email_verified_at;status.textContent=verified?"✓ Email verified":"! Verify your email";status.classList.toggle("is-verified",verified);status.classList.toggle("is-unverified",!verified);status.title=verified?"Your email address is verified":"Your email address needs verification";}const profileButton=document.querySelector(".wh-header-profile");if(profileButton)profileButton.setAttribute("aria-label",fullName?"Open profile for "+fullName:"Open your profile");const fallback=$("#whHeaderAvatarFallback");applyMemberPhoto(p.photo_url,$("#whHeaderAvatarImage"),fallback,p.username||p.full_name||"member");}catch(e){const greeting=$("#whGreeting");if(greeting)greeting.textContent="Welcome";const status=$("#whVerificationStatus");if(status){status.textContent="Account status unavailable";status.classList.remove("is-verified","is-unverified");}}}
async function loadHomeEngagement(){
 const streak=$("#whHomeEngagementStreak"),earned=$("#whHomeEngagementPoints"),balance=$("#whHomeCashBalance"),week=$("#whHomeRewardWeek"),message=$("#whHomeEngagementMessage"),button=$("#whHomeDailyCheckin");
 if(!button)return;
 const refresh=async()=>{
  const d=await api("/api/my/engagement"),cashInfo=d.cashRewards||{};
  if(streak)streak.textContent=Number(d.streak||0)+" days";
  if(earned)earned.textContent=cash(Number(cashInfo.total||0));
  if(balance)balance.textContent=cash(Number(cashInfo.balance||0));
  if(week)week.textContent="Weekday check-ins: "+Number(cashInfo.weekCheckins||0)+" of 5"+(cashInfo.weeklyBonusEligible?" · Friday bonus unlocked":"");
  const weekday=new Date(String(d.today)+"T00:00:00Z").getUTCDay();
  const expected=weekday>=1&&weekday<=4?5:weekday===5?(Number(cashInfo.weekCheckins||0)>=4?20:0):0;
  if(message)message.textContent=d.checkedInToday?"Today's check-in is complete.":expected===20?"Complete today's check-in to receive the KSh 20 Friday bonus.":expected===5?"Your KSh 5 daily cash reward is ready to claim.":"Check in today to record your activity. No cash reward is scheduled for today.";
  button.disabled=!!d.checkedInToday;
  button.textContent=d.checkedInToday?"Completed today": "Claim daily reward";
  return d;
 };
 try{await refresh();}catch(e){if(message)message.textContent=e.message||"Daily rewards are temporarily unavailable.";button.disabled=false;}
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;button.textContent="Saving…";
  if(message)message.textContent="Recording your daily check-in…";
  try{
   const result=await api("/api/my/engagement/check-in",{method:"POST",body:"{}"});
   if(message)message.textContent=result.message||"Your check-in was saved.";
   if(balance&&Number.isFinite(Number(result.cashBalance)))balance.textContent=cash(Number(result.cashBalance));
   await refresh();
  }catch(e){
   if(message)message.textContent=e.message||"Your check-in could not be saved. Please try again.";
   button.disabled=false;button.textContent="Retry daily reward";
  }
 };
}
async function loadOverview(){if(!token)return;try{const [d,m]=await Promise.all([api("/api/my/overview"),api("/api/me")]);document.body.classList.add("wh-authenticated");const x=d.stats||{},user=m.user||{},activity=Array.isArray(d.activity)?d.activity:[];const homeTitle=$("#whHomeTitle");if(homeTitle)homeTitle.textContent="Welcome back, "+(user.name||"member");$("#whHomeAvailable").textContent=cash(user.earnings_balance);$("#whHomePending").textContent=cash(user.pending_earnings);$("#whStats").innerHTML=[["Activities joined",x.joined||0],["Approved submissions",x.approved||0],["Approved value",cash(x.lifetime_earned)]].map(([a,b])=>'<div class="wh-stat"><small>'+a+'</small><strong>'+b+'</strong></div>').join("");renderMemberChart(activity);loadHomeEngagement();loadLearningTracker();$("#whActivity").innerHTML=activity.length?activity.slice(0,5).map(a=>'<p>'+esc(a.created_at)+' · '+esc(a.description||a.transaction_type)+' · '+cash((a.direction==="debit"?-1:1)*Number(a.amount))+' · '+esc(a.status)+'</p>').join(""):'<div class="wh-empty">Your approved rewards and wallet activity will appear here.</div>';}catch(e){const host=$("#whStats");if(host)host.innerHTML='<div class="wh-empty">Your dashboard could not load. Please refresh and try again.</div>';}}
function renderMemberChart(rows){const el=$("#whTrend");if(!el)return;const items=rows.slice(0,6).reverse();if(!items.length){el.innerHTML="<div class=wh-empty>No recent transactions to chart.</div>";return;}const vals=items.map(x=>Number(x.amount||0)*(x.direction==="debit"?-1:1));const max=Math.max(1,...vals.map(Math.abs));const w=640,h=150,base=72,gap=18,bw=Math.min(54,(w-40)/items.length-gap);let x=28;const bars=items.map((it,i)=>{const v=vals[i],height=Math.max(3,Math.abs(v)/max*54),y=v>=0?base-height:base;const rect="<rect x=\""+x+"\" y=\""+y+"\" width=\""+bw+"\" height=\""+height+"\" rx=\"5\" fill=\""+(v>=0?"#d7ad68":"#6f91b8")+"\"/>";const label="<text x=\""+(x+bw/2)+"\" y=\"139\" text-anchor=\"middle\" fill=\"#91a6bd\" font-size=\"10\">"+esc(new Date(it.created_at).toLocaleDateString("en-KE",{day:"2-digit",month:"short"}))+"</text>";x+=bw+gap;return rect+label;}).join("");el.innerHTML="<div class=wh-chart-head><span>Credits and debits</span><span>Last "+items.length+" transactions</span></div><svg viewBox=\"0 0 "+w+" "+h+"\" role=\"img\" aria-label=\"Recent wallet transactions chart\"><line x1=\"12\" y1=\""+base+"\" x2=\""+(w-12)+"\" y2=\""+base+"\" stroke=\"#344a63\"/>"+bars+"</svg><div class=wh-chart-legend><span><i class=credit></i>Credit</span><span><i class=debit></i>Debit</span></div>";}
let updatesRefreshBusy=false;
async function loadUpdates(){if(updatesRefreshBusy||!token)return;updatesRefreshBusy=true;try{const [n,a]=await Promise.all([api("/api/my/notifications"),api("/api/my/announcements")]);const unread=n.notifications.filter(x=>!x.read_at).length;const count=$("#whUnreadCount");if(count){count.textContent=unread?String(unread):"";count.hidden=!unread;}const headerCount=$("#whHeaderNotificationCount");if(headerCount){headerCount.textContent=unread>99?"99+":(unread?String(unread):"");headerCount.hidden=!unread;const label=unread?"Notifications, "+unread+" unread":"Notifications, no unread messages";headerCount.parentElement.setAttribute("aria-label",label);headerCount.parentElement.title=label;}$("#whNotifications").innerHTML=n.notifications.length?n.notifications.map(x=>'<article class="wh-card"><div class="wh-row"><b>'+esc(x.title)+'</b><span class="wh-pill">'+(x.read_at?"Read":"New")+'</span></div><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small>'+(x.read_at?"":' <button class="wh-action wh-secondary" data-read="'+x.id+'">Mark read</button>')+'</article>').join(""):'<div class="wh-empty">No notifications yet.</div>';$("#whNotifications").querySelectorAll("[data-read]").forEach(b=>b.onclick=async()=>{await api("/api/my/notifications/"+b.dataset.read+"/read",{method:"POST",body:"{}"});loadUpdates();});$("#whAnnouncements").innerHTML=a.announcements.length?a.announcements.map(x=>'<article class="wh-card"><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small></article>').join(""):'<div class="wh-empty">There are no announcements at the moment.</div>';const all=$("#whMarkAllRead");if(all){all.disabled=!unread;all.onclick=async()=>{try{await api("/api/my/notifications/read-all",{method:"POST",body:"{}"});await loadUpdates();}catch(e){$("#whNotifications").textContent=e.message;}}}}catch(e){$("#whNotifications").textContent=e.message;}finally{updatesRefreshBusy=false;}}
setInterval(()=>{if(token&&document.visibilityState!=="hidden")loadUpdates();},30000);
async function loadMembership(){
 try{
  const d=await api("/api/membership");
  const current=d.current;
  const host=$("#whMembershipCurrent");
  host.textContent=current
   ? "Current membership: "+String(current.plan||"").toUpperCase()+" · valid until "+new Date(current.expiresAt).toLocaleDateString("en-KE")
   : "Current membership: FREE MEMBER · free WORKHUB features are available.";
  const plans=$("#whMembershipPlans");
  plans.innerHTML="";
  (d.plans||[]).forEach(p=>{
   const card=document.createElement("article");card.className="wh-membership-plan";
   const title=document.createElement("h3");title.textContent=p.name;card.appendChild(title);
   const price=document.createElement("div");price.className="wh-membership-price";price.textContent=cash(p.price)+" / "+Number(p.days)+" days";card.appendChild(price);
   const desc=document.createElement("p");desc.textContent=p.description;card.appendChild(desc);
   const list=document.createElement("ul");(p.features||[]).forEach(item=>{const li=document.createElement("li");li.textContent=item;list.appendChild(li);});card.appendChild(list);
   const button=document.createElement("button");button.type="button";button.disabled=true;button.textContent="Not available yet";card.appendChild(button);plans.appendChild(card);
  });
  const history=$("#whMembershipHistory");
  history.textContent=(d.history||[]).length?"Membership history: "+d.history.map(x=>String(x.plan).toUpperCase()+" · "+cash(x.amount)+" · "+x.status).join(" | "):"";
 }catch(e){$("#whMembershipCurrent").textContent="Membership details could not be loaded: "+e.message;}
}
async function loadSettings(){const host=$("#whSettingsSummary");if(!host)return;try{const [p,m]=await Promise.all([api("/api/my/profile"),api("/api/me")]);const x=p.profile||{},u=m.user||{};host.innerHTML='<div class="wh-grid wh-home-stats"><div class="wh-stat"><small>Account name</small><strong>'+esc(x.full_name||u.name||"Member")+'</strong></div><div class="wh-stat"><small>Username</small><strong>@'+esc(x.username||"not set")+'</strong></div><div class="wh-stat"><small>Account status</small><strong>'+esc(u.account_status||"Active")+'</strong></div></div><p class="wh-muted">Email: '+esc(x.email||"Not available")+' · Phone: '+esc(x.phone||"Not available")+'</p><p class="wh-muted">Member since '+esc(x.created_at?new Date(x.created_at).toLocaleDateString("en-KE"):"Not available")+'</p>';}catch(e){host.textContent="Account settings could not be loaded: "+e.message;}}
let academyCourses=[];

async function loadPartnerCampaigns(){
 const host=$("#whPartnerCampaignList"),status=$("#whPartnerCampaignStatus");
 if(!host)return;
 host.innerHTML='<div class="wh-empty">Checking eligible partner opportunities…</div>';
 if(status)status.textContent="";
 try{
  const data=await api("/api/my/member-campaigns");
  const campaigns=Array.isArray(data.campaigns)?data.campaigns:[];
  if(!campaigns.length){
   host.innerHTML='<div class="wh-task-empty"><b>No eligible partner campaigns are available right now</b><p>Partner opportunities vary by provider, location and eligibility. There may be no suitable campaigns for your account at the moment.</p><p>You can continue with WORKHUB Academy, practical guides and official opportunity sources. Check again later; availability can change, and a refresh does not guarantee that a campaign will appear.</p><a class="wh-action wh-secondary" href="/academy.html">Explore WORKHUB Academy</a> <a class="wh-action wh-secondary" href="/resources.html">Browse learning resources</a> <button type="button" class="wh-secondary" id="whPartnerCampaignRefresh">Check again</button></div>';
  }else{
   host.innerHTML='<div class="wh-task-card-grid">'+campaigns.map(c=>{
    const amount=Number(c.reward_per_conversion_kes);
    const reward=Number.isFinite(amount)&&amount>0?cash(amount):"See campaign terms";
    const dates=[c.start_date?"Starts "+new Date(c.start_date).toLocaleDateString("en-KE"):"Available now",c.end_date?"Ends "+new Date(c.end_date).toLocaleDateString("en-KE"):"No listed end date"].join(" · ");
    return '<article class="wh-task-list-card"><div class="wh-task-card-top"><span class="wh-task-category-icon" aria-hidden="true">↗</span><span class="wh-task-category">Partner campaign</span><span class="wh-task-level">Optional</span></div><div class="wh-task-card-main"><h3>'+esc(c.campaign_name||"Partner opportunity")+'</h3><p class="wh-task-description">'+esc(c.campaign_terms||"Review the campaign instructions before deciding whether to participate.")+'</p></div><div class="wh-task-reward-row"><div><small>Indicative reward per eligible confirmed conversion</small><strong>'+esc(reward)+'</strong></div><span class="wh-task-free-tag">No access fee</span></div><div class="wh-task-meta"><span>'+esc(c.conversion_event||"Completion event")+'</span><span>'+esc(dates)+'</span></div><details class="wh-task-details"><summary>Important participation and reward information</summary><div class="wh-task-detail-body"><p>Only genuine, eligible activity is accepted. The campaign provider validates each conversion and may reject activity that does not meet its terms.</p><p>A click or submitted activity is not an approved reward. Any qualifying amount remains subject to provider confirmation and WORKHUB review; it is not an available wallet balance at the time you click.</p><p>Do not use VPNs, proxies, false details, automation, duplicate accounts or any method that bypasses campaign rules.</p></div></details><div class="wh-task-card-footer"><button type="button" class="wh-action" data-open-partner-campaign="'+esc(c.campaign_id)+'" data-partner-placement="'+esc(c.placement_id)+'">Review and continue →</button></div></article>';
   }).join("")+'</div>';
   host.querySelectorAll("[data-open-partner-campaign]").forEach(button=>button.onclick=async()=>{
    button.disabled=true;button.textContent="Preparing secure link…";
    if(status)status.textContent="";
    try{
     const campaignId=button.dataset.openPartnerCampaign,placementId=button.dataset.partnerPlacement;
     const result=await api("/api/my/member-campaigns/"+encodeURIComponent(campaignId)+"/placements/"+encodeURIComponent(placementId)+"/click-token",{method:"POST",body:"{}"});
     if(typeof result.url!=="string"||!/^\/m\/[A-Za-z0-9_-]{40,60}$/.test(result.url))throw Error("A secure campaign link could not be verified. Please refresh and try again.");
     window.location.assign(result.url);
    }catch(error){if(status)status.textContent="This campaign could not be opened securely. Please refresh and try again later.";button.disabled=false;button.textContent="Retry secure link →";}
   });
  }
  const refresh=$("#whPartnerCampaignRefresh");if(refresh)refresh.onclick=loadPartnerCampaigns;
  if(status)status.textContent=campaigns.length+" eligible partner campaign"+(campaigns.length===1?"":"s")+" available.";
 }catch(error){
  host.innerHTML='<div class="wh-task-empty"><b>Partner opportunities are temporarily unavailable</b><p>We could not retrieve the latest partner listings. This may be a temporary service issue. Your account has not been changed. Please try again.</p><button type="button" class="wh-secondary" id="whPartnerCampaignRefresh">Retry loading opportunities</button></div>';
  const retry=$("#whPartnerCampaignRefresh");if(retry)retry.onclick=loadPartnerCampaigns;
  if(status)status.textContent="Partner listings could not be loaded. Please retry later.";
 }
}

async function loadTasks(){
 const host=$("#whTaskList"),msg=$("#whTaskMsg"),search=$("#whTaskSearch"),sort=$("#whTaskSort"),categoryHost=$("#whTaskCategories"),count=$("#whTaskCount");
 if(!host)return;
 host.innerHTML='<div class="wh-empty">Opening the published assignment board…</div>';
 if(msg)msg.textContent="";
 const departments=[
  {name:"Data Operations",icon:"▦",description:"Data entry, spreadsheet organisation and data validation."},
  {name:"Research",icon:"⌕",description:"Online research, information gathering and product comparisons."},
  {name:"Content",icon:"✎",description:"Writing, editing, summaries and structured digital content."},
  {name:"Digital Testing",icon:"⌘",description:"Website and app testing, usability checks and feedback."},
  {name:"Creative",icon:"✧",description:"Digital design, creative assets and visual content."},
  {name:"Quality Assurance",icon:"✓",description:"Proofreading, fact checking and accuracy reviews."}
 ];
 let tasks=[],joined=new Set(),selectedCategory="All categories",interestCounts={};
 const recommendationScore=task=>{
  const interestScore=(interestCounts[task.department]||0)*2;
  const rewardScore=Math.log1p(Math.max(0,Number(task.reward_amount)||0));
  const freshness=task.generated_at?Math.max(0,2-(Date.now()-new Date(task.generated_at).getTime())/86400000/7):0;
  const availability=Number(task.capacity)>0?Math.min(2,Number(task.claimed_count||0)/Number(task.capacity)*2):0;
  return (joined.has(task.id)?-100:0)+interestScore+rewardScore+freshness+availability;
 };
 const render=()=>{
  const q=String(search?.value||"").trim().toLowerCase(),sortBy=sort?.value||"recommended";
  let visible=tasks.filter(x=>(selectedCategory==="All categories"||x.department===selectedCategory)&&(!q||[x.title,x.description,x.department,x.difficulty,x.deliverable].some(v=>String(v||"").toLowerCase().includes(q))));
  if(sortBy==="reward")visible.sort((a,b)=>Number(b.reward_amount)-Number(a.reward_amount));
  else if(sortBy==="closing")visible.sort((a,b)=>(a.closes_at?new Date(a.closes_at).getTime():Infinity)-(b.closes_at?new Date(b.closes_at).getTime():Infinity));
  else visible.sort((a,b)=>recommendationScore(b)-recommendationScore(a)||Number(b.reward_amount)-Number(a.reward_amount)||new Date(b.generated_at||0)-new Date(a.generated_at||0));
   const shownCount=visible.length;if(count)count.textContent=shownCount+" published WORKHUB assignment"+(shownCount===1?"":"s");host.innerHTML=visible.length?'<div class="wh-task-card-grid">'+visible.map(x=>{
   const department=departments.find(d=>d.name===x.department)||{icon:"▣",name:x.department||"General"};
   const remaining=Math.max(0,Number(x.capacity)-Number(x.claimed_count));
   const difficulty=String(x.difficulty||"Basic");
   const criteria=x.instructions?.acceptanceCriteria||"Complete the task as described and meet the published requirements.";
   const purpose=x.business_purpose||x.instructions?.businessPurpose||"See the task brief.";
   const deliverable=x.deliverable||x.instructions?.deliverable||"As specified in the task instructions.";
   const resources=x.resource_description||x.instructions?.resourceDescription||"Use the resources described in the task brief.";
   const isJoined=joined.has(x.id);
   return '<article class="wh-task-list-card"><div class="wh-task-card-top"><span class="wh-task-category-icon" aria-hidden="true">'+department.icon+'</span><span class="wh-task-category">'+esc(x.department||"General")+'</span><span class="wh-task-level">'+esc(difficulty)+'</span></div><div class="wh-task-card-main"><h3>'+esc(x.title)+'</h3><p class="wh-task-description">'+esc(x.description)+'</p></div><div class="wh-task-reward-row"><div><small>Task reward</small><strong>'+cash(x.reward_amount)+'</strong></div><span class="wh-task-free-tag">Free to join</span></div><div class="wh-task-meta"><span><b>'+remaining+'</b> places left</span>'+(x.closes_at?'<span>Closes '+esc(new Date(x.closes_at).toLocaleDateString("en-KE",{day:"numeric",month:"short",year:"numeric"}))+'</span>':'<span>Open until filled</span>')+'</div><details class="wh-task-details"><summary>View task brief and requirements</summary><div class="wh-task-detail-body"><p><b>Purpose</b>'+esc(purpose)+'</p><p><b>What to deliver</b>'+esc(deliverable)+'</p><p><b>Resources</b>'+esc(resources)+'</p><p><b>Acceptance criteria</b>'+esc(criteria)+'</p></div></details><div class="wh-task-card-footer">'+(isJoined?'<span class="wh-task-joined">✓ Already joined · Find it in My Tasks</span>':'<button type="button" class="wh-action wh-task-join" data-join-task="'+esc(x.id)+'">View and join task <span aria-hidden="true">→</span></button>')+'</div></article>';
  }).join("")+'</div>':'<div class="wh-task-empty"><b>'+(tasks.length?"No matching assignments":"No published assignments yet")+'</b><p>'+(tasks.length?"Try another category or search term.":"New assignments appear here after they are reviewed, approved and fully funded. Check back for genuine opportunities.")+'</p>'+(tasks.length?'<button type="button" class="wh-secondary" id="whTaskClear">Clear filters</button>':'<button type="button" class="wh-secondary" id="whTaskRefresh">Refresh assignments</button>')+'</div>';
  const academyMarkup='<section class="wh-card wh-daily-checkin-task"><span class="wh-kicker">DAILY TASK · FREE</span><h3>Daily Check-in</h3><p class="wh-muted">Check in once each day to record your daily activity and receive the existing eligible cash reward. Monday–Thursday: KSh 5. Friday: KSh 20 only after all five weekday check-ins. Weekend check-ins earn no cash reward.</p><div class="wh-task-reward-row"><div><small>Today’s reward</small><strong id="whDailyTaskReward">Checking eligibility…</strong></div><span class="wh-task-free-tag">Once per day · EAT</span></div><div class="wh-task-card-footer"><button type="button" class="wh-action" id="whDailyTaskClaim">Claim daily check-in</button><span id="whDailyTaskStatus" class="wh-muted" role="status"></span></div></section><section class="wh-card wh-academy-starters"><span class="wh-kicker">WORKHUB ACADEMY · STARTER TASKS</span><h3>Learn a skill. Complete the course. Earn KSh 50.</h3><p class="wh-muted">Each of the three free learning tracks offers KSh 50 after completing all lessons and passing its assessment with at least 80%. The cash assessment opens while verified business-fund money is reserved. Every eligible member can earn KSh 50 once per course while funding remains.</p><div class="wh-task-card-grid">'+academyCourses.map(c=>'<article class="wh-task-list-card"><div class="wh-task-card-top"><span class="wh-task-category-icon">🎓</span><span class="wh-task-category">Academy</span><span class="wh-task-level">Learning track</span></div><div class="wh-task-card-main"><h3>'+esc(c.title)+'</h3><p class="wh-task-description">'+esc(c.description)+'</p></div><div class="wh-task-meta"><span><b>'+Number(c.lessons.length)+'</b> lessons</span><span>'+Number(c.durationMinutes)+' minutes</span></div><div class="wh-task-reward-row"><div><small>Cash reward</small><strong>'+(c.cashAward?'Already credited':c.cashReward?.available?cash(c.cashReward.amount):'KSh 50 · Unlocks when funded')+'</strong></div><span class="wh-task-free-tag">Free to start</span></div><div class="wh-task-card-footer"><button type="button" class="wh-action" data-academy-course="'+esc(c.key)+'">Start Academy task <span aria-hidden="true">→</span></button></div></article>').join('')+'</div></section>';
  host.insertAdjacentHTML("afterbegin",academyMarkup);
  if(focusDailyLoginOnLoad){focusDailyLoginOnLoad=false;requestAnimationFrame(()=>host.querySelector(".wh-daily-checkin-task")?.scrollIntoView({behavior:"smooth",block:"start"}));}
  host.querySelectorAll("[data-academy-course]").forEach(button=>button.onclick=()=>openAcademyCourse(button.dataset.academyCourse));
  const dailyButton=$("#whDailyTaskClaim"),dailyReward=$("#whDailyTaskReward"),dailyStatus=$("#whDailyTaskStatus");
  const refreshDailyTask=async()=>{try{const d=await api("/api/my/engagement");if(dailyButton){dailyButton.disabled=!!d.checkedInToday;dailyButton.textContent=d.checkedInToday?"Completed today":"Claim daily check-in";}if(dailyReward){const day=new Date(d.today+"T00:00:00Z").getUTCDay();dailyReward.textContent=day>=1&&day<=4?"KSh 5":day===5?(Number(d.cashRewards?.weekCheckins)>=4?"KSh 20 if this completes five weekdays":"KSh 0–20, based on weekday streak"):"No cash reward today";}if(dailyStatus)dailyStatus.textContent=d.checkedInToday?"You have already checked in today.": "Available now";}catch(error){if(dailyReward)dailyReward.textContent="Check-in reward details unavailable";if(dailyStatus)dailyStatus.textContent="Please retry when online.";}}
  if(dailyButton)dailyButton.onclick=async()=>{dailyButton.disabled=true;dailyButton.textContent="Saving…";try{const result=await api("/api/my/engagement/check-in",{method:"POST",body:"{}"});if(dailyStatus)dailyStatus.textContent=result.message;await refreshDailyTask();}catch(error){if(dailyStatus)dailyStatus.textContent=error.message;dailyButton.disabled=false;dailyButton.textContent="Retry daily check-in";}};
  refreshDailyTask();
     host.querySelectorAll("[data-join-task]").forEach(button=>button.onclick=async()=>{
   button.disabled=true;button.textContent="Joining…";
   try{const result=await api("/api/tasks/"+encodeURIComponent(button.dataset.joinTask)+"/join",{method:"POST",body:"{}"});if(msg)msg.textContent=result.message;await loadTasks();}
   catch(error){if(msg)msg.textContent=error.message;button.disabled=false;button.innerHTML='View and join task <span aria-hidden="true">→</span>';}
  });
  const clear=$("#whTaskClear");if(clear)clear.onclick=()=>{if(search)search.value="";selectedCategory="All categories";if(sort)sort.value="recommended";render();renderCategories();};const refresh=$("#whTaskRefresh");if(refresh)refresh.onclick=()=>loadTasks();
 };
 const renderCategories=()=>{
  if(!categoryHost)return;
  const counts=tasks.reduce((acc,x)=>{const key=x.department||"General";acc[key]=(acc[key]||0)+1;return acc;},{});
  const options=[{name:"All categories",icon:"▦",description:"Every available assignment"},...departments];
  categoryHost.innerHTML=options.map(d=>{const total=d.name==="All categories"?tasks.length:(counts[d.name]||0),unavailable=d.name!=="All categories"&&total===0;return '<button type="button" class="wh-task-category-button'+(selectedCategory===d.name?' active':'')+'" data-task-category="'+esc(d.name)+'" aria-pressed="'+(selectedCategory===d.name?'true':'false')+'"'+(unavailable?' disabled aria-disabled="true" title="No assignments in this category yet"':'')+'><span class="wh-task-category-button-icon">'+d.icon+'</span><span><b>'+esc(d.name)+'</b><small>'+esc(d.description||"Browse all work categories")+(unavailable?' · No assignments yet':'')+'</small></span><em>'+total+'</em></button>';}).join("");
  categoryHost.querySelectorAll("[data-task-category]:not(:disabled)").forEach(button=>button.onclick=()=>{selectedCategory=button.dataset.taskCategory;renderCategories();render();});
 };
 try{
  // Render the three built-in starter previews immediately. The full lesson
  // content is hydrated from /api/academy as soon as that endpoint responds.
  academyCourses=[
   {key:"digital-skills",title:"Digital Skills & Online Work",category:"Digital Skills",description:"Build the core skills needed to work safely and professionally online.",durationMinutes:35,lessons:[{},{},{},{}],cashReward:{available:false,targetAmount:50},cashAward:null},
   {key:"data-entry",title:"Data Entry & Spreadsheet Skills",category:"Data Operations",description:"Practise accurate data entry, spreadsheet organisation and basic quality checks.",durationMinutes:40,lessons:[{},{},{},{}],cashReward:{available:false,targetAmount:50},cashAward:null},
   {key:"online-research",title:"Online Research & Verification",category:"Research",description:"Learn to find, compare and verify information using reliable online sources.",durationMinutes:40,lessons:[{},{},{},{}],cashReward:{available:false,targetAmount:50},cashAward:null}
  ];
  renderCategories();render();
  const timeoutApi=(path)=>{
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),12000);
   return api(path,{signal:controller.signal}).finally(()=>clearTimeout(timer));
  };
  // Hydrate the starter previews independently so a slow or failed work-board
  // request cannot leave the whole Available assignments area stuck on its loader.
  try{
   const academyData=await timeoutApi("/api/academy");
   academyCourses=Array.isArray(academyData.courses)?academyData.courses:academyCourses;
   renderCategories();render();
  }catch(academyError){
   if(msg)msg.textContent="Live Academy details could not refresh. Starter task previews remain visible; refresh to retry.";
  }
  const [taskResult,participationResult,submissionResult]=await Promise.allSettled([
   timeoutApi("/api/tasks"),
   timeoutApi("/api/my/participations"),
   timeoutApi("/api/my/submissions")
  ]);
  tasks=taskResult.status==="fulfilled"&&Array.isArray(taskResult.value.tasks)?taskResult.value.tasks:[];
  const participations=participationResult.status==="fulfilled"&&Array.isArray(participationResult.value.participations)?participationResult.value.participations:[];
  const submissions=submissionResult.status==="fulfilled"&&Array.isArray(submissionResult.value.submissions)?submissionResult.value.submissions:[];
  joined=new Set([...participations.map(x=>x.task_id),...submissions.map(x=>x.task_id)]);
  if(taskResult.status!=="fulfilled"&&msg)msg.textContent="Published assignments could not refresh. Your Academy starter tasks remain available; try refreshing the assignment list.";
  if(participationResult.status!=="fulfilled"&&msg)msg.textContent="Your joined-task status could not refresh. Available starter tasks are still shown.";
  if(submissionResult.status!=="fulfilled"&&msg)msg.textContent="Your submission history could not refresh. Available starter tasks are still shown.";
  const taskDepartments=new Map(tasks.map(task=>[task.id,task.department]));
  interestCounts=participations.reduce((counts,item)=>{const department=item.department||taskDepartments.get(item.task_id);if(department)counts[department]=(counts[department]||0)+1;return counts;},{});
  renderCategories();render();
  if(search)search.oninput=render;
  if(sort)sort.onchange=render;
 }catch(error){host.innerHTML='<div class="wh-empty">Available assignments could not be loaded: '+esc(error.message)+'</div>';}
}
async function loadWork(){const active=$("#whActiveTasks"),history=$("#whSubmissionHistory");if(!active||!history)return;active.innerHTML='<div class="wh-empty">Loading your active tasks…</div>';history.innerHTML='<div class="wh-empty">Loading submission history…</div>';try{const [p,s]=await Promise.all([api("/api/my/participations"),api("/api/my/submissions")]);const parts=p.participations||[],subs=s.submissions||[];active.innerHTML=parts.length?parts.map(x=>'<article class="wh-card"><div class="wh-row"><span class="wh-pill">'+esc(x.difficulty||"Active")+'</span><b>'+cash(x.reward_amount)+'</b></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><details><summary>Task instructions</summary><p>'+esc(x.business_purpose||x.instructions?.businessPurpose||"Complete the assignment for the stated business purpose.")+"</p><p><b>Acceptance criteria:</b> "+esc(x.instructions?.acceptanceCriteria||"Follow all published task instructions and acceptance criteria.")+'</p><p><b>Deliverable:</b> '+esc(x.deliverable||x.instructions?.deliverable||"As described in the task.")+'</p><p><b>Resources:</b> '+esc(x.resource_description||x.instructions?.resourceDescription||"See task instructions.")+'</p></details><form class="wh-form wh-task-submit" data-task="'+esc(x.task_id)+'"><label>Your completed work<textarea name="content" minlength="20" maxlength="20000" required placeholder="Describe your completed deliverable and how it meets the task requirements (minimum 20 characters)."></textarea></label><label>Evidence URL (optional, HTTPS)<input name="evidenceUrl" type="url" placeholder="https://"></label><details class="wh-submission-checklist"><summary>Submission readiness checklist</summary><p class="wh-muted">Use this quick self-check before sending your work for review.</p><label><input type="checkbox" data-wh-ready-check> I have read and followed the full task instructions.</label><label><input type="checkbox" data-wh-ready-check> My work addresses the stated acceptance criteria and deliverable.</label><label><input type="checkbox" data-wh-ready-check> Any evidence link is correct and accessible to the reviewer.</label><label><input type="checkbox" data-wh-ready-check> My submission is original and contains no passwords, PINs or private personal data.</label><p class="wh-muted" data-wh-ready-count role="status">0 of 4 checks completed. This is a reminder, not an approval guarantee.</p></details><p class="wh-muted">Free to join. The advertised reward is credited only after your submission is reviewed and approved.</p><button type="button" class="wh-secondary" data-hub-iq-check>🤖 Check with HUB IQ</button><p class="wh-muted" data-hub-iq-check-result role="status"></p><button type="submit">Submit work for review</button><p class="wh-muted" data-submit-status role="status"></p></form></article>').join(""):'<div class="wh-empty">You have no active assignments. Visit Find Jobs to join an available task.</div>';const statusNames={pending:"Awaiting review",under_review:"Under review",approved:"Approved · Reward credited",rejected:"Not approved"};const summary=$("#whSubmissionSummary"),filter=$("#whSubmissionFilter");if(summary){const counts={pending:0,under_review:0,approved:0,rejected:0};subs.forEach(x=>{if(Object.prototype.hasOwnProperty.call(counts,x.status))counts[x.status]++;});summary.innerHTML=[["Total submissions",subs.length],["Awaiting review",counts.pending],["Under review",counts.under_review],["Approved",counts.approved],["Not approved",counts.rejected]].map(([label,count])=>'<div class="wh-stat"><small>'+label+'</small><strong>'+count+'</strong></div>').join("");}const search=$("#whSubmissionSearch");const renderHistory=()=>{const chosen=filter?.value||"all",term=(search?.value||"").trim().toLocaleLowerCase(),visible=subs.filter(x=>(chosen==="all"||x.status===chosen)&&(!term||[x.task_title,x.review_notes,x.status].some(v=>String(v||"").toLocaleLowerCase().includes(term))));history.innerHTML=visible.length?visible.map(x=>'<article class="wh-card"><div class="wh-row"><b>'+esc(x.task_title)+'</b><span class="wh-pill">'+esc(statusNames[x.status]||x.status)+'</span></div><p class="wh-muted">Submitted '+esc(new Date(x.submitted_at).toLocaleString("en-KE"))+' · Reward '+cash(x.reward_amount)+'</p>'+(x.review_notes?'<p>'+esc(x.review_notes)+'</p>':"")+'</article>').join(""):'<div class="wh-empty">'+(subs.length?"No submissions match this status filter.":"Your submissions and review decisions will appear here.")+'</div>';};if(filter)filter.onchange=renderHistory;if(search)search.oninput=renderHistory;renderHistory();active.querySelectorAll(".wh-task-submit").forEach(form=>{const checks=[...form.querySelectorAll("[data-wh-ready-check]")],count=form.querySelector("[data-wh-ready-count]");const update=()=>{const done=checks.filter(x=>x.checked).length;if(count)count.textContent=done+" of "+checks.length+" checks completed. This is a reminder, not an approval guarantee.";};checks.forEach(x=>x.addEventListener("change",update));update();});active.querySelectorAll(".wh-task-submit").forEach(form=>form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button[type="submit"]'),status=form.querySelector("[data-submit-status]"),f=Object.fromEntries(new FormData(form));button.disabled=true;button.textContent="Submitting…";try{const r=await api("/api/tasks/"+encodeURIComponent(form.dataset.task)+"/submit",{method:"POST",body:JSON.stringify(f)});status.textContent=r.message;await loadWork();}catch(err){status.textContent=err.message;button.disabled=false;button.textContent="Submit work for review";}});active.querySelectorAll("[data-hub-iq-check]").forEach(button=>button.onclick=async()=>{const form=button.closest("form"),result=form.querySelector("[data-hub-iq-check-result]"),data=Object.fromEntries(new FormData(form));button.disabled=true;button.textContent="Checking…";result.textContent="HUB IQ is checking completeness and formatting…";try{const d=await api("/api/hub-iq/submission-check",{method:"POST",body:JSON.stringify({taskId:form.dataset.task,content:data.content||"",evidenceUrl:data.evidenceUrl||""})});result.textContent=d.answer;result.style.color=d.ready?"#18794e":"#9a5b16";}catch(error){result.textContent=error.message||"HUB IQ could not check this draft.";result.style.color="#9a3412";}finally{button.disabled=false;button.textContent="🤖 Check with HUB IQ";}});}catch(e){active.textContent="Your work could not be loaded: "+e.message;history.textContent="Submission history could not be loaded: "+e.message;}}
async function loadProfile(){
 try{
  const [p,r]=await Promise.all([api("/api/my/profile"),api("/api/my/referrals")]);
  const x=p.profile||{},v=s=>esc(s??"");
  const initial=String(x.full_name||x.username||"M").trim().slice(0,1).toUpperCase();
  const selected=memberAvatar(x.photo_url,x.username||x.full_name||"member").id;
  $("#whProfile").innerHTML='<div class="wh-profile-hero"><div class="wh-profile-photo-frame"><img id="whProfilePhotoPreview" alt="" hidden><span id="whProfilePhotoFallback">'+v(initial)+'</span></div><div class="wh-profile-hero-copy"><strong>Choose your avatar</strong><small>Pick a profile character. Your choice appears in the header and across your WORKHUB account.</small><p id="whProfilePhotoMsg" class="wh-muted" role="status">Your avatar is saved when you save your profile.</p></div></div><div class="wh-avatar-picker" id="whAvatarPicker" role="group" aria-label="Choose your avatar">'+memberAvatars.map(a=>'<button type="button" class="wh-avatar-option" data-avatar="'+a.id+'" aria-label="'+a.label+'" aria-pressed="'+(a.id===selected?'true':'false')+'" title="'+a.label+'" style="--avatar-bg:'+a.bg+';--avatar-color:'+a.color+'"><span>'+a.emoji+'</span><small>'+a.label+'</small></button>').join("")+'</div><form id="whProfileForm" class="wh-form"><label>Full legal name<input name="fullName" value="'+v(x.full_name)+'" required minlength="2" maxlength="120"></label><label>Username<input name="username" value="'+v(x.username)+'" pattern="[a-z0-9_]{3,30}" minlength="3" maxlength="30" required></label><label>Email (read-only)<input value="'+v(x.email)+'" disabled></label><label>Phone number<input value="'+v(x.phone)+'" disabled></label><label>Referral code<input value="'+v(x.referral_code)+'" disabled></label><label>Country<input name="country" value="'+v(x.country||"Kenya")+'" maxlength="80" required></label><label>City<input name="city" value="'+v(x.city)+'" maxlength="100"></label><label>Date of birth<input name="dateOfBirth" type="date" value="'+v(x.date_of_birth?String(x.date_of_birth).slice(0,10):"")+'"></label><label>Gender<select name="gender"><option value="">Prefer not to say</option><option value="female" '+(x.gender==="female"?"selected":"")+'>Female</option><option value="male" '+(x.gender==="male"?"selected":"")+'>Male</option><option value="other" '+(x.gender==="other"?"selected":"")+'>Other</option><option value="prefer_not_to_say" '+(x.gender==="prefer_not_to_say"?"selected":"")+'>Prefer not to say</option></select></label><label>Skills<textarea name="skills" maxlength="1000">'+v(x.skills)+'</textarea></label><label>About you<textarea name="about" maxlength="2000">'+v(x.about)+'</textarea></label><p class="wh-muted">Member since '+v(x.created_at?new Date(x.created_at).toLocaleDateString("en-KE"):"Not available")+' · '+(x.email_verified_at?"Email verified":"Email not verified")+'</p><button type="submit">Save profile and avatar</button><p id="whProfileMsg" class="wh-muted" role="status"></p></form>';
  let selectedAvatar=selected;
  const photoImg=$("#whProfilePhotoPreview"),photoFallback=$("#whProfilePhotoFallback");
  applyMemberPhoto(x.photo_url,photoImg,photoFallback,x.username||x.full_name||"member");
  $("#whAvatarPicker").querySelectorAll("[data-avatar]").forEach(button=>button.onclick=()=>{
   selectedAvatar=button.dataset.avatar;
   $("#whAvatarPicker").querySelectorAll("[data-avatar]").forEach(option=>option.setAttribute("aria-pressed",option===button?"true":"false"));
   applyMemberPhoto("avatar:"+selectedAvatar,photoImg,photoFallback,x.username||x.full_name||"member");
   $("#whProfilePhotoMsg").textContent="Selected "+(memberAvatars.find(a=>a.id===selectedAvatar)?.label||"avatar")+". Save your profile to keep this choice.";
  });
  $("#whProfileForm").onsubmit=async e=>{
   e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));f.photoUrl="avatar:"+selectedAvatar;
   const save=e.currentTarget.querySelector('button[type="submit"]');save.disabled=true;save.textContent="Saving…";
   try{const d=await api("/api/my/profile",{method:"PATCH",body:JSON.stringify(f)});$("#whProfileMsg").textContent=d.message||"Profile and avatar saved.";await loadHeaderAccount();}
   catch(err){$("#whProfileMsg").textContent=err.message;}
   finally{save.disabled=false;save.textContent="Save profile and avatar";}
  };
  $("#whReferral").innerHTML='<p><strong>HUBSTAR</strong> · Referral rewards</p><p class="wh-muted">Earn KSh 20 when someone you refer completes their first eligible partner task. Rewards are paid after a 30-day provider reversal window.</p><strong style="font-size:22px">'+v(r.code||x.referral_code||"Not available")+'</strong><p class="wh-muted">Earned: KSh '+Number(r.totals?.earnedKes||0).toLocaleString("en-KE")+' · Pending: KSh '+Number(r.totals?.pendingKes||0).toLocaleString("en-KE")+' · Invited: '+Number(r.totals?.total||0)+'</p><p class="wh-muted">'+v(r.notice)+'</p><button class="wh-action wh-secondary" id="whCopyRef">Copy referral code</button><div id="whRefList"></div>';
  $("#whCopyRef").onclick=()=>navigator.clipboard?.writeText(r.code||x.referral_code||"");
  $("#whRefList").innerHTML=r.referrals.length?r.referrals.map(x=>'<p>'+v(x.member_name)+' · '+v(x.status)+' · KSh '+Number(x.reward_amount||0).toLocaleString("en-KE")+'</p>').join(""):'<p class="wh-muted">No referred members recorded yet.</p>';
 }catch(e){$("#whProfile").textContent=e.message;}
}


function ensureProviderConsent(anchor,id,name,privacyUrl,description){
 if(!anchor||!anchor.parentNode)return null;
 let input=document.getElementById(id);if(input)return input;
 const box=document.createElement("div");box.className="wh-provider-consent";box.style.cssText="margin:12px 0;padding:12px;border:1px solid #dbe4ec;border-radius:10px;background:#f8fafc";
 const p=document.createElement("p");p.className="wh-muted";p.textContent=description;
 const a=document.createElement("a");a.href=privacyUrl;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Read "+name+" privacy notice";
 const label=document.createElement("label");label.style.cssText="display:flex;gap:9px;align-items:flex-start;margin-top:10px;font-weight:600";
 input=document.createElement("input");input.type="checkbox";input.id=id;input.style.cssText="width:auto;margin:3px 0 0";
 const span=document.createElement("span");span.textContent="I have reviewed the "+name+" privacy notice and consent to the information processing it describes for this activity.";
 label.append(input,span);box.append(p,a,label);anchor.parentNode.insertBefore(box,anchor);return input;
}
async function loadProviders(){
 const host=$("#whMonlixOffers");if(!host)return;
 host.innerHTML='<div class="wh-empty">Loading available offers…</div>';
 const statusHost=$("#whProviderStatus"), bitLabsButton=$("#whBitLabsOpen");
  const bitLabsConsent=ensureProviderConsent(bitLabsButton,"whBitLabsConsent","BitLabs","https://bitlabs.in/privacy-policy","BitLabs collects user information for its platform. Survey partners may separately process survey answers under their own notices.");
  const monlixConsent=ensureProviderConsent(host,"whMonlixConsent","Monlix","https://monlix.com/privacy-policy","Monlix describes its use of cookies and session identifiers. The provider and individual offer operators may process activity information under their own terms.");
  const pubScaleConsent=ensureProviderConsent($("#whPubScaleOffers"),"whPubScaleConsent","PubScale","https://pubscale.com/privacy-policy?tab=global","PubScale describes collection of device, IP, browser, location where enabled, ad interaction and activity data, including sharing with advertising and fraud-prevention partners.");
 try{
  const statusData=await api("/api/my/provider-status"), providers=statusData.providers||{};
  const approved={monlix:providers.monlix?.canLaunch===true,pubscale:providers.pubscale?.canLaunch===true,bitlabs:providers.bitlabs?.canLaunch===true,timewall:providers.timewall?.canLaunch===true};
  const anyApproved=Object.values(approved).some(Boolean);
  const approvedCard=$("#whApprovedPartnersCard"),noApproved=$("#whNoApprovedPartners");
  if(approvedCard)approvedCard.hidden=!anyApproved;
  if(noApproved)noApproved.hidden=anyApproved;
  [["whMonlixCard","monlix"],["whPubScaleCard","pubscale"],["whBitLabsCard","bitlabs"],["whTimeWallCard","timewall"]].forEach(([id,key])=>{const el=$("#"+id);if(el)el.hidden=!approved[key];});
  const earningSummary=$("#whEarningSummary");
  if(earningSummary)earningSummary.innerHTML=[["Connected partners",String(Object.values(approved).filter(Boolean).length)],["Available offers","Loading…"],["Reward status","Verified first"]].map(x=>'<div class="wh-stat"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");
  const labels={monlix:"Monlix",pubscale:"PubScale",bitlabs:"BitLabs",timewall:"TimeWall"};
  if(statusHost)statusHost.innerHTML=Object.entries(labels).filter(([key])=>approved[key]).map(([key,label])=>{
   const p=providers[key]||{};
   return '<div class="wh-row" style="justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #e7edf2"><div><b>'+label+'</b><p class="wh-muted" style="margin:3px 0">'+esc(p.message||"Approved partner connection is active.")+'</p></div><span class="wh-pill">Approved</span></div>';
  }).join("");
  const tw=providers.timewall||{};
  const twStatus=$("#whTimeWallStatus");
  if(twStatus)twStatus.textContent=statusText[tw.status]||"Pending approval";
  if(bitLabsButton){bitLabsButton.disabled=!providers.bitlabs?.canLaunch;bitLabsButton.textContent=providers.bitlabs?.canLaunch?"Open BitLabs":"Unavailable until approved";}
  if(bitLabsButton){const sync=()=>{bitLabsButton.disabled=!providers.bitlabs?.canLaunch||!bitLabsConsent?.checked;};bitLabsConsent?.addEventListener("change",sync);sync();bitLabsButton.onclick=async()=>{const msg=$("#whBitLabsMsg");if(!bitLabsConsent?.checked){msg.textContent="Review the BitLabs privacy notice and tick the consent box first.";return;}const popup=window.open("about:blank","_blank");if(!popup){msg.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;bitLabsButton.disabled=true;try{const d=await api("/api/my/bitlabs-wall",{method:"POST",body:JSON.stringify({consentAccepted:true})});if(!d.url||!/^https:\/\//i.test(d.url))throw Error("BitLabs did not return a secure link.");popup.location.replace(d.url);msg.textContent="BitLabs opened. Provider eligibility and reward decisions apply.";}catch(e){popup.close();msg.textContent="BitLabs could not be opened right now. Please try again later.";}finally{sync();}};}
 }catch(e){
  if(statusHost)statusHost.textContent="Partner connection status could not be checked.";
  if(bitLabsButton){bitLabsButton.disabled=true;bitLabsButton.textContent="Unavailable";}
 }
 try{
  const d=await api("/api/my/provider-offers");
  const earningSummary=$("#whEarningSummary");if(earningSummary){const stat=earningSummary.children[1]?.querySelector("strong");if(stat)stat.textContent=String((d.offers||[]).length);}
  host.innerHTML=(d.offers||[]).map(o=>'<article class="wh-card">'+(o.image?'<img src="'+esc(o.image)+'" alt="" style="width:64px;height:64px;object-fit:contain">':"")+'<h3>'+esc(o.name)+'</h3><p>'+esc(o.description)+'</p><p class="wh-muted">Provider estimate: USD '+Number(o.payoutUsd||0).toFixed(2)+' · '+esc(o.platform||"All devices")+'</p><button type="button" data-launch-offer="'+esc(o.id)+'">Open offer</button></article>').join("")||'<div class="wh-empty"><b>No eligible Monlix offers are available right now.</b><p>Offers depend on provider inventory and your eligibility. Check again later; availability is not guaranteed.</p></div>';
  host.querySelectorAll("[data-launch-offer]").forEach(b=>b.onclick=async()=>{const msg=$("#whMonlixMsg");if(!monlixConsent?.checked){msg.textContent="Review the Monlix privacy notice and tick the consent box first.";return;}const popup=window.open("about:blank","_blank");if(!popup){msg.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;b.disabled=true;try{const x=await api("/api/my/provider-offers/"+encodeURIComponent(b.dataset.launchOffer)+"/launch",{method:"POST",body:JSON.stringify({consentAccepted:true})});if(!x.url||!/^https:\/\//i.test(x.url))throw Error("Monlix did not return a secure link.");popup.location.replace(x.url);msg.textContent="Offer opened. Provider confirmation is required before review.";}catch(e){popup.close();msg.textContent="Monlix offers could not be opened right now. Please try again later.";}finally{b.disabled=false;}});
 }catch(e){host.innerHTML='<div class="wh-empty"><b>Offers could not be loaded right now.</b><p>Please try again. If the problem continues, contact WORKHUB support.</p><button type="button" class="wh-action wh-secondary" id="whMonlixRetry">Try again</button></div>';const retry=$("#whMonlixRetry");if(retry)retry.onclick=loadProviders;}
  // Survey access is integrated into Find Jobs → Browse by category → Surveys.
  const pubHost=$("#whPubScaleOffers");if(!pubHost)return;
 pubHost.innerHTML='<div class="wh-empty">Loading PubScale task centre…</div>';
 try{
  const p=await api("/api/my/pubscale-offers");
  if(p.status!=="ready"){
   pubHost.innerHTML='<div class="wh-pubscale-empty"><span class="wh-pubscale-empty-icon">✦</span><h4>PubScale tasks are not available yet</h4><p>'+esc(p.message||"Offers will appear here when PubScale approves WORKHUB and the connection is enabled.")+'</p><span class="wh-pubscale-status">Awaiting provider approval</span></div>';
   return;
  }
  const offers=p.offers||[];
  if(!offers.length){pubHost.innerHTML='<div class="wh-pubscale-empty"><h4>No tasks available right now</h4><p>PubScale has not returned eligible web offers for Kenya. Check back later.</p></div>';return;}
  const categories=["All tasks",...new Set(offers.flatMap(o=>Array.isArray(o.categories)?o.categories:["Other"]))];
  pubHost.innerHTML='<div class="wh-pubscale-toolbar"><div class="wh-pubscale-search-wrap"><span aria-hidden="true">⌕</span><input id="whPubScaleSearch" type="search" placeholder="Search tasks…" aria-label="Search PubScale tasks"></div><div class="wh-pubscale-count" id="whPubScaleCount"></div></div><div class="wh-pubscale-filters" id="whPubScaleFilters">'+categories.map((c,i)=>'<button type="button" class="wh-pubscale-filter'+(i===0?' active':'')+'" data-pubscale-category="'+esc(c)+'">'+esc(c)+(c==="All tasks"?'':' <span>'+offers.filter(o=>(o.categories||["Other"]).includes(c)).length+'</span>')+'</button>').join("")+'</div><div class="wh-pubscale-grid" id="whPubScaleGrid"></div>';
  const grid=$("#whPubScaleGrid"), search=$("#whPubScaleSearch"), count=$("#whPubScaleCount"), filters=$("#whPubScaleFilters");
  let activeCategory="All tasks";
  const money=(amount,currency)=>Number(amount||0).toLocaleString(undefined,{maximumFractionDigits:4})+" "+String(currency||"").slice(0,24);
  const render=()=>{
   const q=search.value.trim().toLowerCase();
   const shown=offers.filter(o=>(activeCategory==="All tasks"||(o.categories||["Other"]).includes(activeCategory))&&[o.name,o.description,o.type,...(o.categories||[]),...(o.goals||[]).map(g=>g.title+" "+g.instructions)].join(" ").toLowerCase().includes(q));
   count.textContent=shown.length+" of "+offers.length+" tasks";
   grid.innerHTML=shown.map(o=>{
    const tags=(o.categories||["Other"]).map(c=>'<span class="wh-pubscale-tag">'+esc(c)+'</span>').join("");
    const goals=(o.goals||[]).map((g,i)=>'<li class="wh-pubscale-step"><span class="wh-pubscale-step-number">'+(i+1)+'</span><div><strong>'+esc(g.title)+'</strong>'+(g.instructions?'<p>'+esc(g.instructions)+'</p>':"")+(g.payoutAmount>0?'<small>Step reward: '+esc(money(g.payoutAmount,g.payoutCurrency||o.payoutCurrency))+'</small>':"")+'</div></li>').join("");
    return '<article class="wh-pubscale-task">'+
     '<div class="wh-pubscale-task-top">'+(o.image?'<img class="wh-pubscale-icon" src="'+esc(o.image)+'" alt="" loading="lazy">':'<div class="wh-pubscale-icon wh-pubscale-icon-fallback">✦</div>')+
     '<div class="wh-pubscale-task-heading"><span class="wh-pubscale-provider">PUBSCALE PARTNER TASK</span><h4>'+esc(o.name)+'</h4><div class="wh-pubscale-tags">'+tags+'<span class="wh-pubscale-type">'+esc(o.type)+'</span></div></div></div>'+
     (o.description?'<p class="wh-pubscale-description">'+esc(o.description)+'</p>':"")+
     '<div class="wh-pubscale-reward"><div><span>PROVIDER REWARD</span><strong>'+esc(money(o.payoutAmount,o.payoutCurrency||"Provider units"))+'</strong></div>'+(o.appPayoutAmount>0&&o.appPayoutCurrency?'<div class="wh-pubscale-app-reward"><span>APP REWARD VALUE</span><strong>'+esc(money(o.appPayoutAmount,o.appPayoutCurrency))+'</strong></div>':"")+'</div>'+
     '<div class="wh-pubscale-meta"><span>⌁ '+esc(o.platform||"Web")+'</span><span>▤ '+(o.goals||[]).length+' '+((o.goals||[]).length===1?'step':'steps')+'</span><span>Kenya eligible</span></div>'+
     (goals?'<details class="wh-pubscale-details"><summary>View task requirements and steps</summary><ol>'+goals+'</ol></details>':'<p class="wh-pubscale-no-steps">Follow the instructions on the partner page to complete this task.</p>')+
     '<button type="button" class="wh-pubscale-start" data-pubscale-launch="'+esc(o.id)+'">Start task <span aria-hidden="true">→</span></button>'+
     '<p class="wh-pubscale-disclaimer">Reward is provider-reported and is not KSh wallet credit until verified and approved.</p></article>';
   }).join("")||'<div class="wh-pubscale-empty"><h4>No matching tasks</h4><p>Try another category or search term.</p></div>';
   grid.querySelectorAll("[data-pubscale-launch]").forEach(b=>b.onclick=async()=>{const msg=$("#whPubScaleMsg");if(!pubScaleConsent?.checked){msg.textContent="Review the PubScale privacy notice and tick the consent box first.";return;}const popup=window.open("about:blank","_blank");if(!popup){msg.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;b.disabled=true;b.textContent="Opening task…";try{const x=await api("/api/my/pubscale-offers/"+encodeURIComponent(b.dataset.pubscaleLaunch)+"/launch",{method:"POST",body:JSON.stringify({consentAccepted:true})});if(!x.url||!/^https:\/\//i.test(x.url))throw Error("PubScale did not return a secure link.");popup.location.replace(x.url);msg.textContent="Task opened. Provider confirmation is required before review.";}catch(e){popup.close();msg.textContent="PubScale tasks could not be opened right now. Please try again later.";b.disabled=false;b.textContent="Start task";}});
  };
  filters.querySelectorAll("[data-pubscale-category]").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.pubscaleCategory;filters.querySelectorAll(".wh-pubscale-filter").forEach(x=>x.classList.toggle("active",x===b));render();});
  search.addEventListener("input",render);
  render();
 }catch(e){pubHost.innerHTML='<div class="wh-pubscale-empty"><h4>Partner opportunities could not be loaded</h4><p>Please try again. If the problem continues, contact WORKHUB support.</p><button type="button" class="wh-action wh-secondary" id="whPubScaleRetry">Try again</button></div>';const retry=$("#whPubScaleRetry");if(retry)retry.onclick=loadProviders;}
}
async function loadWatch(){
 const host=$("#whWatchOffers"),stats=$("#whWatchStats"),msg=$("#whWatchMsg");if(!host)return;
 host.innerHTML='<div class="wh-empty">Checking approved video inventory…</div>';
 try{
  const [monlix,pubscale]=await Promise.allSettled([api("/api/my/provider-offers"),api("/api/my/pubscale-offers")]);
  const videoMatch=o=>/\b(video|watch|clip|shorts|viewing)\b/i.test([o.name,o.title,o.description,o.type,...(o.categories||[])].filter(Boolean).join(" "));
  const items=[];
  if(monlix.status==="fulfilled")(monlix.value.offers||[]).filter(videoMatch).forEach(o=>items.push({source:"Monlix",id:o.id,name:o.name,description:o.description||"Complete the video activity as described by the provider.",reward:"Provider estimate: USD "+Number(o.payoutUsd||0).toFixed(2),platform:o.platform||"All devices",image:o.image,launch:()=>{if(!document.getElementById("whMonlixConsent")?.checked)throw Error("Review the Monlix privacy notice and consent in Partner offers and surveys first.");return api("/api/my/provider-offers/"+encodeURIComponent(o.id)+"/launch",{method:"POST",body:JSON.stringify({consentAccepted:true})});}}));
  if(pubscale.status==="fulfilled"&&pubscale.value.status==="ready")(pubscale.value.offers||[]).filter(videoMatch).forEach(o=>items.push({source:"PubScale",id:o.id,name:o.name,description:o.description||"Follow the partner's video task instructions.",reward:"Provider reward: "+Number(o.payoutAmount||0).toLocaleString()+" "+String(o.payoutCurrency||"provider units"),platform:o.platform||"Web",image:o.image,launch:()=>{if(!document.getElementById("whPubScaleConsent")?.checked)throw Error("Review the PubScale privacy notice and consent in Partner offers and surveys first.");return api("/api/my/pubscale-offers/"+encodeURIComponent(o.id)+"/launch",{method:"POST",body:JSON.stringify({consentAccepted:true})});}}));
  if(stats)stats.innerHTML=[["Video offers available",String(items.length)],["Tracking","Partner verified"],["Reward status","After approval"]].map(x=>'<div class="wh-stat"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");
  host.innerHTML=items.map((o,i)=>'<article class="wh-card wh-watch-offer"><div class="wh-row" style="align-items:flex-start"><div style="display:flex;gap:12px;min-width:0">'+(o.image?'<img src="'+esc(o.image)+'" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:12px">':'<span class="wh-watch-icon" aria-hidden="true">▶</span>')+'<div><span class="wh-pill">'+esc(o.source)+'</span><h3>'+esc(o.name)+'</h3></div></div><span class="wh-pill">'+esc(o.platform)+'</span></div><p>'+esc(o.description)+'</p><p class="wh-muted">'+esc(o.reward)+'</p><button type="button" data-watch-launch="'+i+'">Start video activity</button></article>').join("")||'<div class="wh-empty"><b>No video offers are available right now.</b><p>Approved partners have not returned any offers clearly identified as video or watch activities for your account. General partner offers remain available under Earning Activities. Check back later.</p></div>';
  host.querySelectorAll("[data-watch-launch]").forEach(b=>b.onclick=async()=>{const item=items[Number(b.dataset.watchLaunch)];try{const consentCheck=item.source==="Monlix"?"whMonlixConsent":"whPubScaleConsent";if(!document.getElementById(consentCheck)?.checked)throw Error("Review the "+item.source+" privacy notice and consent in Partner offers and surveys first.");}catch(e){if(msg)msg.textContent=e.message;return;}const popup=window.open("about:blank","_blank");if(!popup){if(msg)msg.textContent="Allow pop-ups for WORKHUB, then try again.";return;}popup.opener=null;b.disabled=true;b.textContent="Opening activity…";try{const x=await item.launch();if(!x.url||!/^https:\/\//i.test(x.url))throw Error("The partner did not return a secure activity link.");popup.location.replace(x.url);if(msg)msg.textContent="Activity opened. The partner must verify completion before a reward can be reviewed."; }catch(e){popup.close();if(msg)msg.textContent=e.message;b.disabled=false;b.textContent="Start video activity";}});
  if(monlix.status==="rejected"&&pubscale.status==="rejected")throw Error("Video partner inventory could not be checked. Please try again.");
 }catch(e){host.innerHTML='<div class="wh-empty">'+esc(e.message)+'</div>';if(msg)msg.textContent=e.message;}
}
async function loadSocial(){
  const host=$("#whSocialCampaigns"),history=$("#whSocialHistory"),msg=$("#whSocialMsg");if(!host)return;
  host.innerHTML='<div class="wh-empty">Loading TikTok campaigns…</div>';
  try{
   const [d,tiktok]=await Promise.all([api("/api/my/social-campaigns"),api("/api/my/tiktok/status")]),campaigns=d.campaigns||[],subs=d.submissions||[];
   $("#whSocialStats").innerHTML=[["Approved earnings",cash(d.stats?.earned)],["TikTok campaigns",campaigns.length],["Submissions",subs.length]].map(x=>'<div class="wh-stat"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");
   const account=tiktok.connected?'<div class="wh-card" style="margin-bottom:14px"><div class="wh-row"><div><b> TikTok connected</b><p class="wh-muted">'+esc(tiktok.account?.display_name||"Your TikTok account")+'</p></div><button type="button" class="wh-action wh-secondary" id="whTikTokDisconnect">Disconnect</button></div><p class="wh-muted">WORKHUB reads your public videos and view counts through TikTok. It never asks for your TikTok password or posts on your behalf.</p></div>':'<div class="wh-card" style="margin-bottom:14px"><b>Connect your TikTok account</b><p class="wh-muted">Use TikTok’s secure authorization to choose a public video for a funded campaign. WORKHUB verifies video ownership and views through TikTok’s official API.</p><button type="button" class="wh-action" id="whTikTokConnect">Connect TikTok</button></div>';
   host.innerHTML=account+campaigns.map(c=>{
    const media='<div data-social-media="'+esc(c.id)+'" class="wh-social-media">Loading campaign media…</div>';
    return '<article class="wh-card"><span class="wh-pill">TikTok</span><h3>'+esc(c.title)+'</h3>'+media+(c.caption?'<p><b>Suggested caption</b><br>'+esc(c.caption)+'</p>':'')+(c.hashtags?'<p><b>Hashtags</b><br>'+esc(c.hashtags)+'</p>':'')+'<p>'+esc(c.instructions)+'</p><p><b>'+Number(c.required_views).toLocaleString()+' views required</b> · <b>'+cash(c.reward_kes)+'</b> after approval</p><p class="wh-muted">'+Math.max(0,Number(c.capacity)-Number(c.claimed_count))+' places remaining</p>'+(tiktok.connected?'<div class="wh-form"><button type="button" class="wh-action wh-secondary" data-load-tiktok="'+esc(c.id)+'">Load my TikTok videos</button><select name="videoId" data-tiktok-picker="'+esc(c.id)+'" aria-label="Choose your TikTok video" required><option value="">Choose a public video</option></select><button type="button" class="wh-action" data-submit-tiktok="'+esc(c.id)+'">Submit selected video</button></div>':'<p class="wh-muted">Connect TikTok above to submit a video.</p>')+'</article>';
   }).join("")||'<div class="wh-empty"><b>No funded TikTok campaigns are available right now.</b><p>New campaigns appear here after WORKHUB reserves their full reward budgets.</p></div>';
   host.querySelectorAll("[data-social-media]").forEach(async el=>{
    const campaign=campaigns.find(x=>String(x.id)===String(el.dataset.socialMedia));if(!campaign)return;
    if(!campaign.media_upload_id){el.innerHTML='<img src="'+esc(campaign.media_url||campaign.image_url)+'" alt="Campaign content" style="width:100%;max-height:280px;object-fit:contain;border-radius:12px;background:#f2f5f8">';return;}
    try{const response=await fetch(campaign.media_url,{headers:{Authorization:"Bearer "+token}});if(!response.ok)throw Error("Campaign media unavailable.");const blob=await response.blob(),url=URL.createObjectURL(blob);el.innerHTML=blob.type.startsWith("video/")?'<video controls playsinline preload="metadata" style="width:100%;max-height:320px;border-radius:12px;background:#101b29"></video>':'<img alt="Campaign content" style="width:100%;max-height:280px;object-fit:contain;border-radius:12px;background:#f2f5f8">';el.querySelector("video,img").src=url;}catch(error){el.textContent=error.message;}
   });
   const connect=$("#whTikTokConnect");if(connect)connect.onclick=async()=>{connect.disabled=true;connect.textContent="Opening TikTok…";try{const r=await api("/api/my/tiktok/connect");if(!r.authorizationUrl)throw Error(r.error||"Could not connect TikTok.");window.location.href=r.authorizationUrl;}catch(e){msg.textContent=e.message;connect.disabled=false;connect.textContent="Connect TikTok";}};
   const disconnect=$("#whTikTokDisconnect");if(disconnect)disconnect.onclick=async()=>{if(!confirm("Disconnect your TikTok account from WORKHUB?"))return;disconnect.disabled=true;try{const r=await api("/api/my/tiktok/disconnect",{method:"POST",body:"{}"});msg.textContent=r.message;await loadSocial();}catch(e){msg.textContent=e.message;disconnect.disabled=false;}};
   host.querySelectorAll("[data-load-tiktok]").forEach(button=>button.onclick=async()=>{const id=button.dataset.loadTiktok,picker=host.querySelector('[data-tiktok-picker="'+id+'"]');button.disabled=true;button.textContent="Loading videos…";try{const r=await api("/api/my/tiktok/videos");picker.innerHTML='<option value="">Choose a public video</option>'+(r.videos||[]).map(v=>'<option value="'+esc(v.id)+'">'+esc(v.title)+' · '+(v.view_count===null?"Views unavailable":Number(v.view_count).toLocaleString()+" views")+'</option>').join("");if(!r.videos?.length)throw Error("No public videos were returned by TikTok for this account.");button.textContent="Refresh my videos";}catch(e){msg.textContent=e.message;button.textContent="Try loading videos again";}finally{button.disabled=false;}});
   host.querySelectorAll("[data-submit-tiktok]").forEach(button=>button.onclick=async()=>{const id=button.dataset.submitTiktok,picker=host.querySelector('[data-tiktok-picker="'+id+'"]'),videoId=picker?.value;if(!videoId){msg.textContent="Load your TikTok videos and choose one first.";return;}button.disabled=true;button.textContent="Verifying with TikTok…";try{const r=await api("/api/my/social-campaigns/"+encodeURIComponent(id)+"/tiktok-submit",{method:"POST",body:JSON.stringify({videoId})});msg.textContent=r.message;await loadSocial();}catch(e){msg.textContent=e.message;button.disabled=false;button.textContent="Submit selected video";}});
   history.innerHTML=subs.map(s=>{const eligible=s.review_after?new Date(s.review_after):null;return '<article class="wh-card"><b>'+esc(s.title)+' · '+esc(s.platform)+'</b><p>'+esc(s.status)+' · '+Number(s.reported_views||0).toLocaleString()+' verified views · Reward '+cash(s.reward_paid||s.reward_kes||0)+'</p>'+(s.status==="pending"?'<p class="wh-muted">TikTok public-video recheck: '+(eligible?eligible.toLocaleString("en-KE"):"after 24 hours")+'. Expected review window: 24–48 hours from submission.</p>':'')+(s.review_note?'<p class="wh-muted">'+esc(s.review_note)+'</p>':'')+'</article>';}).join("")||'<div class="wh-empty">No submissions yet.</div>';
  }catch(e){host.innerHTML='<div class="wh-empty">'+esc(e.message)+'</div>';}
 }
async function changeSettingsPassword(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),msg=$("#whSettingsPasswordMsg");if(f.newPassword!==f.confirmPassword){msg.textContent="The new passwords do not match.";return;}try{const d=await api("/api/my/password",{method:"POST",body:JSON.stringify({currentPassword:f.currentPassword,newPassword:f.newPassword})});msg.textContent=d.message;e.target.reset();if(d.sessionsRevoked){localStorage.removeItem("workhub_token");token="";user=null;document.body.classList.remove("wh-authenticated");setTimeout(()=>setAuthPage("login"),900);}}catch(err){msg.textContent=err.message;}}
async function createTicket(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/my/tickets",{method:"POST",body:JSON.stringify(f)});$("#whTicketMsg").textContent=d.message;e.target.reset();loadTickets();}catch(err){$("#whTicketMsg").textContent=err.message;}}
async function loadTickets(){try{const [d,submissions]=await Promise.all([api("/api/my/tickets"),api("/api/my/submissions")]);const picker=$("#whTicketSubmission");if(picker)picker.innerHTML='<option value="">No specific submission</option>'+(submissions.submissions||[]).map(s=>'<option value="'+esc(s.id)+'">'+esc(s.task_title)+" · "+esc(s.status)+" · "+esc(new Date(s.submitted_at).toLocaleDateString("en-KE"))+'</option>').join("");$("#whTickets").innerHTML=d.tickets.length?d.tickets.map(t=>'<article class="wh-card"><div class="wh-row"><b>'+esc(t.subject)+'</b><span class="wh-pill">'+esc(t.status.replace("_"," ")) +'</span></div><p class="wh-muted">'+esc(t.category)+' · Updated '+esc(new Date(t.updated_at).toLocaleString("en-KE"))+'</p><button class="wh-action wh-secondary" type="button" data-ticket="'+esc(t.id)+'">View conversation</button></article>').join(""):'<div class="wh-empty">You have not opened a support ticket.</div>';$("#whTickets").querySelectorAll("[data-ticket]").forEach(b=>b.addEventListener("click",()=>viewTicket(b.dataset.ticket)));}catch(e){$("#whTickets").textContent=e.message;}}
async function viewTicket(id){const host=$("#whTickets");host.innerHTML='<div class="wh-empty">Loading conversation…</div>';try{const d=await api("/api/my/tickets/"+encodeURIComponent(id));host.innerHTML='<div class="wh-card"><div class="wh-row"><div><b>'+esc(d.ticket.subject)+'</b><p class="wh-muted">'+esc(d.ticket.status.replace("_"," ")) +'</p></div><button class="wh-action wh-secondary" type="button" id="whTicketBack">Back to tickets</button></div>'+d.messages.map(m=>'<article class="wh-card"><div class="wh-row"><b>'+esc(m.sender)+'</b><small class="wh-muted">'+esc(new Date(m.created_at).toLocaleString("en-KE"))+'</small></div><p>'+esc(m.message).replace(/\\n/g,"<br>") +'</p></article>').join("")+'</div>';$("#whTicketBack").onclick=loadTickets;}catch(e){host.innerHTML='<div class="wh-empty">'+esc(e.message)+'</div><button class="wh-action wh-secondary" id="whTicketBack">Back</button>';$("#whTicketBack").onclick=loadTickets;}}
async function downloadStatement(){try{const d=await api("/api/my/statements");const rows=[["Date","Type","Direction","Amount KES","Bucket","Status","Reference","Description","Balance after"],...d.transactions.map(x=>[x.created_at,x.transaction_type,x.direction,x.amount,x.bucket,x.status,x.reference,x.description,x.balance_after])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");const blob=new Blob([csv],{type:"text/csv"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="workhub-account-statement.csv";a.click();URL.revokeObjectURL(url);}catch(e){alert(e.message);}}
window.addEventListener("popstate",()=>{if(document.body.classList.contains("wh-authenticated"))show(workspaceRouteFromUrl(),{persist:false});});
window.addEventListener("workhub:workspace-ready",()=>{
 const area=$("#memberArea");
 if(area&&!area.classList.contains("hidden")){
  document.body.classList.add("wh-authenticated");
  mount();
  show(workspaceRouteFromUrl(),{replace:true});
  loadUpdates();
  loadHeaderAccount();
  /* Release the bootstrap cover only after the member shell has been mounted and routed. */
  document.documentElement.classList.remove("wh-session-pending");
  window.dispatchEvent(new Event("workhub:session-bootstrap-complete"));
 }
});
if(token&&typeof window.loadWorkspace==="function"){
 window.loadWorkspace().then(()=>{
  const area=$("#memberArea");
  if(area&&!area.classList.contains("hidden"))window.dispatchEvent(new Event("workhub:workspace-ready"));
 }).catch(()=>{});
}
})();
/* Avatar picker styles are injected separately so they cannot break the workspace script parser. */
(()=>{
 const avatarStyle=document.createElement("style");
 avatarStyle.textContent=`
/* Avatar picker: lightweight, accessible and independent of image storage. */
body.wh-authenticated #whShell .wh-avatar-picker{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px;margin:0 0 18px}
body.wh-authenticated #whShell .wh-avatar-option{display:grid;justify-items:center;gap:5px;min-width:0;padding:10px 5px;border:1px solid #dce5ef;border-radius:13px;background:#fff;color:#314a67;box-shadow:none;cursor:pointer}
body.wh-authenticated #whShell .wh-avatar-option>span{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--avatar-bg);color:var(--avatar-color);font-size:25px}
body.wh-authenticated #whShell .wh-avatar-option small{font-size:10px;font-weight:750;color:#53677f}
body.wh-authenticated #whShell .wh-avatar-option[aria-pressed="true"]{border:2px solid #2457a6;background:#f0f5ff;box-shadow:0 0 0 2px rgba(36,87,166,.08)}
body.wh-authenticated #whShell .wh-profile-photo-frame span{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font-size:36px}
body.wh-authenticated #whShell .wh-header-avatar{overflow:hidden}
body.wh-authenticated #whShell #whHeaderAvatarFallback{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font-size:17px}
@media(max-width:600px){body.wh-authenticated #whShell .wh-avatar-picker{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}body.wh-authenticated #whShell .wh-avatar-option{padding:8px 3px}body.wh-authenticated #whShell .wh-avatar-option>span{width:40px;height:40px;font-size:22px}}
`;
 document.head.appendChild(avatarStyle);
})();

/* WORKHUB navigation drawer: hamburger-controlled, bright, grouped and scrollable. */
(()=>{
 const drawerStyle=document.createElement("style");
 drawerStyle.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{
  background:#10243d!important;color:#e4edf7!important;
  border:1px solid #294563!important;border-left:0!important;
  box-shadow:18px 0 48px rgba(4,14,28,.42)!important;
  scrollbar-width:thin!important;scrollbar-color:#456789 #10243d!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav:before{
  content:"WORKHUB  /  NAVIGATION"!important;color:#8fc4ff!important;
  border-bottom:1px solid #294563!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-group{
  border-bottom:1px solid #294563!important;padding:0 0 11px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-heading{
  color:#9fb4ca!important;font-size:10px!important;font-weight:900!important;
  letter-spacing:1.15px!important;padding:5px 10px 7px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button{
  min-height:45px!important;padding:8px 11px!important;border-radius:11px!important;
  color:#e0eaf5!important;background:transparent!important;
  font-size:13px!important;font-weight:750!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button:hover{
  background:#1b3858!important;border-color:#3b5f86!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active{
  background:#2457a6!important;color:#fff!important;
  border-color:#4d86d1!important;box-shadow:inset 3px 0 #55b7e8!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-icon{
  background:#1c3b5c!important;color:#8fc4ff!important;
  width:31px!important;height:31px!important;flex-basis:31px!important;
  border-radius:10px!important;font-size:15px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active .wh-nav-icon{
  background:#d9edff!important;color:#17477e!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.wh-nav-signout{
  margin-top:6px!important;border:1px solid #75434e!important;
  background:#3b2631!important;color:#ffc2c8!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.wh-nav-signout .wh-nav-icon{
  background:#59323e!important;color:#ffd9de!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{
  content:""!important;position:fixed!important;
  inset:calc(env(safe-area-inset-top) + 60px) 0 env(safe-area-inset-bottom)!important;
  background:rgba(18,38,62,.32)!important;z-index:1000!important;
  pointer-events:auto!important;backdrop-filter:blur(2px)!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle{
  background:#edf3ff!important;color:#2457a6!important;
  border:1px solid #d5e3fb!important;font-size:22px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open .wh-menu-toggle{
  background:#e8f7f4!important;color:#087c70!important;border-color:#c5e8df!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{
   top:calc(env(safe-area-inset-top) + 60px)!important;
   max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
   width:min(290px,82vw)!important;
   padding:14px 12px calc(20px + env(safe-area-inset-bottom))!important;
  }
 }
 `;

 /* Mobile section spacing: align page content immediately under the shared header. */
 (()=>{
  const sectionSpacing=document.createElement("style");
  sectionSpacing.textContent=`
  @media(max-width:760px){
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
    grid-template-columns:minmax(0,1fr)!important;
    grid-template-rows:minmax(0,1fr)!important;
    grid-template-areas:"content"!important;
    row-gap:0!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-head{
    display:none!important;grid-area:none!important;min-height:0!important;height:0!important;
    padding:0!important;margin:0!important;border:0!important;overflow:hidden!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content{
    grid-area:content!important;position:relative!important;inset:auto!important;
    height:auto!important;max-height:none!important;min-height:0!important;
    margin:0!important;padding:0 12px max(16px,env(safe-area-inset-bottom))!important;
    align-self:stretch!important;transform:none!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open>.wh-content>.wh-page-context{
    display:block!important;position:relative!important;top:0!important;
    margin:0!important;padding:0 2px 0!important;
   }

   /* Earning Activities, Watch and Earn (shared providers page), and Social Promotion: remove only their heading-to-content gap. */
   body.wh-authenticated #memberArea #whShell:has(#wh-providers.active)>.wh-content>.wh-page-context,
   body.wh-authenticated #memberArea #whShell:has(#wh-social.active)>.wh-content>.wh-page-context{
    margin:0!important;padding:0!important;border:0!important;
   }
   body.wh-authenticated #memberArea #whShell #wh-providers.active,
   body.wh-authenticated #memberArea #whShell #wh-social.active{
    margin:0!important;padding:0!important;
   }
   body.wh-authenticated #memberArea #whShell #wh-providers.active>:first-child,
   body.wh-authenticated #memberArea #whShell #wh-social.active>:first-child{
    margin-top:0!important;
   }
  }

  /* Desktop and tablet: apply the same targeted heading-to-content spacing fix. */
  @media(min-width:761px){
   body.wh-authenticated #memberArea #whShell:has(#wh-providers.active)>.wh-content>.wh-page-context,
   body.wh-authenticated #memberArea #whShell:has(#wh-social.active)>.wh-content>.wh-page-context{
    margin:0!important;padding:0!important;border:0!important;
   }
   body.wh-authenticated #memberArea #whShell #wh-providers.active,
   body.wh-authenticated #memberArea #whShell #wh-social.active{
    margin:0!important;padding:0!important;
   }
   body.wh-authenticated #memberArea #whShell #wh-providers.active>:first-child,
   body.wh-authenticated #memberArea #whShell #wh-social.active>:first-child{
    margin-top:0!important;
   }
  }`;
  document.head.appendChild(sectionSpacing);
 })();
 document.head.appendChild(drawerStyle);
})();


/* WORKHUB: make the open navigation a clean menu view, not an empty dashboard. */
(()=>{
 const menuViewStyle=document.createElement("style");
 menuViewStyle.textContent=`
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-content{
  display:none!important;visibility:hidden!important;opacity:0!important;
  width:0!important;height:0!important;min-height:0!important;
  overflow:hidden!important;pointer-events:none!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head{
  display:flex!important;position:fixed!important;top:env(safe-area-inset-top)!important;
  left:0!important;right:0!important;width:100%!important;height:60px!important;
  min-height:60px!important;max-height:60px!important;box-sizing:border-box!important;
  padding:8px 12px!important;background:#10243d!important;
  border:0!important;box-shadow:none!important;z-index:3010!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head .wh-brand-block,
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head .wh-header-actions{
  display:none!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open .wh-menu-toggle{
  display:inline-flex!important;position:relative!important;z-index:3020!important;
  background:#e8f1fb!important;color:#17477e!important;border:1px solid #b8cee8!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav{
  position:fixed!important;top:calc(env(safe-area-inset-top) + 60px)!important;
  left:0!important;bottom:env(safe-area-inset-bottom)!important;
  width:min(290px,82vw)!important;height:auto!important;
  max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
  z-index:3020!important;transform:translateX(0)!important;
  visibility:visible!important;pointer-events:auto!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open:after{
  content:""!important;position:fixed!important;
  inset:calc(env(safe-area-inset-top) + 60px) 0 env(safe-area-inset-bottom)!important;
  background:rgba(12,28,47,.72)!important;backdrop-filter:blur(2px)!important;
  z-index:3000!important;pointer-events:auto!important;
 }
 `;
 document.head.appendChild(menuViewStyle);
})();


/* WORKHUB: remove the header bar entirely while navigation is open. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head{
  display:block!important;position:static!important;
  width:0!important;height:0!important;min-height:0!important;max-height:0!important;
  margin:0!important;padding:0!important;border:0!important;
  background:transparent!important;box-shadow:none!important;overflow:visible!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head .wh-brand-block,
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head .wh-header-actions{
  display:none!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-head .wh-menu-toggle{
  display:inline-flex!important;position:fixed!important;
  top:calc(env(safe-area-inset-top) + 10px)!important;left:12px!important;
  width:40px!important;height:40px!important;min-width:40px!important;
  margin:0!important;z-index:3040!important;
  align-items:center!important;justify-content:center!important;
  background:#e8f1fb!important;color:#17477e!important;
  border:1px solid #b8cee8!important;border-radius:11px!important;
  box-shadow:0 3px 12px rgba(0,0,0,.2)!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav{
  top:env(safe-area-inset-top)!important;
  max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open:after{
  inset:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)!important;
 }
 `;
 style.textContent += "\n/* WORKHUB member workspace: unified navy, white and restrained orange system. */\n:root{--wh-brand-navy:#102B50;--wh-brand-orange:#F47735;--wh-brand-canvas:#F3F6FA;--wh-brand-line:#DCE5ED}\nbody.wh-authenticated #memberArea{color:#203247!important}\nbody.wh-authenticated #whShell{background:var(--wh-brand-canvas)!important;border:1px solid var(--wh-brand-line)!important;box-shadow:0 16px 42px rgba(16,43,80,.07)!important}\nbody.wh-authenticated #whShell .wh-head{background:#fff!important;border-bottom:1px solid var(--wh-brand-line)!important}\nbody.wh-authenticated #whShell .wh-head h2{color:var(--wh-brand-navy)!important}\nbody.wh-authenticated #whShell .wh-head:before{background:var(--wh-brand-navy)!important;color:#fff!important;box-shadow:inset -4px -4px 0 var(--wh-brand-orange)!important}\nbody.wh-authenticated #whShell .wh-content{background:var(--wh-brand-canvas)!important}\nbody.wh-authenticated #whShell .wh-nav{background:#fff!important;border-color:var(--wh-brand-line)!important}\nbody.wh-authenticated #whShell .wh-nav button{color:#52677d!important}\nbody.wh-authenticated #whShell .wh-nav button:hover{background:#F3F6FA!important;color:var(--wh-brand-navy)!important}\nbody.wh-authenticated #whShell .wh-nav button.active{background:#EAF0F7!important;border-color:#CFDCE9!important;color:var(--wh-brand-navy)!important;box-shadow:inset 3px 0 0 var(--wh-brand-orange)!important}\nbody.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,body.wh-authenticated #whShell .wh-opportunity,body.wh-authenticated #whShell .wh-chart,body.wh-authenticated #whShell .wh-wallet-panel{background:#fff!important;border-color:var(--wh-brand-line)!important;box-shadow:0 4px 16px rgba(16,43,80,.045)!important}\nbody.wh-authenticated #whShell .wh-card h3,body.wh-authenticated #whShell .wh-stat strong,body.wh-authenticated #whShell .wh-wallet-panel h3{color:var(--wh-brand-navy)!important}\nbody.wh-authenticated #whShell .wh-kicker{color:#A34712!important}\nbody.wh-authenticated #whShell .wh-form button,body.wh-authenticated #whShell .wh-action{background:var(--wh-brand-navy)!important;border:1px solid var(--wh-brand-navy)!important;color:#fff!important}\nbody.wh-authenticated #whShell .wh-form button:hover,body.wh-authenticated #whShell .wh-action:hover{background:#1B4778!important}\nbody.wh-authenticated #whShell :where(button,input,select,textarea,a):focus-visible{outline:3px solid rgba(244,119,53,.35)!important;outline-offset:2px!important}\nbody.wh-authenticated #whShell .wh-pill{background:#F3F6FA!important;border-color:var(--wh-brand-line)!important;color:#40566D!important}\n@media(max-width:760px){\n body.wh-authenticated #whShell{border-radius:16px!important}\n body.wh-authenticated #whShell .wh-content{padding:13px!important}\n body.wh-authenticated #whShell .wh-nav{background:#fff!important}\n body.wh-authenticated #whShell .wh-nav button.active{box-shadow:inset 3px 0 0 var(--wh-brand-orange)!important}\n}\n@media(prefers-reduced-motion:reduce){body.wh-authenticated #whShell *{scroll-behavior:auto!important;animation:none!important;transition:none!important}}\n";document.head.appendChild(style);
 const earningLayoutStyle=document.createElement("style");
 earningLayoutStyle.textContent=`
 body.wh-authenticated #whShell .wh-section-intro{margin:0 0 16px;padding:2px 0 8px}
 body.wh-authenticated #whShell .wh-section-intro h2{margin:0 0 7px;font-size:clamp(21px,2.6vw,28px);line-height:1.2;letter-spacing:-.025em;color:#f3f6fb}
 body.wh-authenticated #whShell .wh-section-intro p{max-width:850px;margin:0;color:#aebed0;line-height:1.55}
 body.wh-authenticated #whShell #whEarningSummary,
 body.wh-authenticated #whShell #whWatchStats,
 body.wh-authenticated #whShell #whSocialStats{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 16px}
 body.wh-authenticated #whShell .wh-provider-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
 body.wh-authenticated #whShell .wh-provider-grid>.wh-card{margin:0}
 body.wh-authenticated #whShell .wh-how-earn{margin-top:16px}
 body.wh-authenticated #whShell .wh-how-earn ol,
 body.wh-authenticated #whShell #wh-watch ol{padding-left:22px;color:#b9c7d7}
 body.wh-authenticated #whShell .wh-watch-icon{display:grid;place-items:center;flex:0 0 64px;width:64px;height:64px;border-radius:14px;background:#1b3450;color:#f0c982;font-size:25px}
 body.wh-authenticated #whShell .wh-watch-offer{margin:10px 0}
 @media(max-width:620px){body.wh-authenticated #whShell .wh-provider-grid{grid-template-columns:1fr}body.wh-authenticated #whShell #whEarningSummary,body.wh-authenticated #whShell #whWatchStats,body.wh-authenticated #whShell #whSocialStats{grid-template-columns:1fr 1fr}}
 `;
 document.head.appendChild(earningLayoutStyle);
})();

/* Professional task marketplace: structured categories, clear rewards and responsive task cards. */
(()=>{const s=document.createElement("style");s.textContent=`
body.wh-authenticated #whShell .wh-task-market{display:grid;gap:16px}
body.wh-authenticated #whShell .wh-task-market-hero{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:22px;border:1px solid #dce6f2;border-radius:18px;background:linear-gradient(120deg,#f4f8ff,#f0faf8)}
body.wh-authenticated #whShell .wh-task-market-hero h2{margin:5px 0 7px;font-size:25px;color:#172b45}
body.wh-authenticated #whShell .wh-task-market-hero p{max-width:650px;margin:0;color:#5b6f86;line-height:1.6}
body.wh-authenticated #whShell .wh-task-market-trust{flex:0 0 auto;display:grid;gap:4px;padding:13px 16px;border:1px solid #cce9df;border-radius:13px;background:#fff;color:#087c70}
body.wh-authenticated #whShell .wh-task-market-trust span{font-size:11px;color:#5b6f86}
body.wh-authenticated #whShell .wh-task-controls{padding:17px;border:1px solid #dce6f2;border-radius:16px;background:#fff}
body.wh-authenticated #whShell .wh-task-search-label,body.wh-authenticated #whShell .wh-task-filter-label{display:block;margin-bottom:7px;color:#314a67;font-size:12px;font-weight:850}
body.wh-authenticated #whShell #whTaskSearch{width:100%;box-sizing:border-box;padding:12px 14px}
body.wh-authenticated #whShell .wh-task-control-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0 10px}
body.wh-authenticated #whShell .wh-task-control-row select{width:auto;min-width:165px;padding:8px 10px}
body.wh-authenticated #whShell .wh-task-categories{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
body.wh-authenticated #whShell .wh-task-category-button{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:9px;align-items:center;min-width:0;padding:11px;border:1px solid #e0e8f2;border-radius:13px;background:#fbfcff;color:#29425f;text-align:left;cursor:pointer}
body.wh-authenticated #whShell .wh-task-category-button.active{border-color:#7da2e8;background:#eff5ff;box-shadow:inset 0 0 0 1px #7da2e8}
body.wh-authenticated #whShell .wh-task-category-button-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:#eaf1ff;color:#2864d8;font-size:17px;font-weight:900}
body.wh-authenticated #whShell .wh-task-category-button b{display:block;font-size:12px;color:#1f3856}
body.wh-authenticated #whShell .wh-task-category-button small{display:block;margin-top:3px;color:#6b7d92;font-size:10px;line-height:1.35}
body.wh-authenticated #whShell .wh-task-category-button em{font-style:normal;font-size:11px;font-weight:850;color:#315b9e}
body.wh-authenticated #whShell .wh-task-count{margin:12px 0 0;color:#657991;font-size:12px;font-weight:750}
body.wh-authenticated #whShell .wh-task-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
body.wh-authenticated #whShell .wh-task-list-card{display:flex;flex-direction:column;gap:12px;min-width:0;padding:17px;border:1px solid #dce6f2;border-radius:17px;background:#fff;box-shadow:0 8px 22px rgba(35,69,118,.045)}
body.wh-authenticated #whShell .wh-task-card-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
body.wh-authenticated #whShell .wh-task-category-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:#edf4ff;color:#2864d8;font-size:16px;font-weight:900}
body.wh-authenticated #whShell .wh-task-category{font-size:11px;font-weight:850;color:#315b9e}
body.wh-authenticated #whShell .wh-task-level{margin-left:auto;padding:5px 9px;border:1px solid #dce7f5;border-radius:20px;background:#f7f9fd;color:#536b86;font-size:10px;font-weight:800;text-transform:capitalize}
body.wh-authenticated #whShell .wh-task-card-main h3{margin:0 0 5px;color:#172b45;font-size:17px;line-height:1.35}
body.wh-authenticated #whShell .wh-task-description{margin:0;color:#5b6f86;font-size:13px;line-height:1.55}
body.wh-authenticated #whShell .wh-task-reward-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;border-radius:12px;background:#f3f8ff}
body.wh-authenticated #whShell .wh-task-reward-row small{display:block;color:#61758c;font-size:10px;font-weight:750}
body.wh-authenticated #whShell .wh-task-reward-row strong{display:block;margin-top:3px;color:#0b8176;font-size:21px;font-weight:900}
body.wh-authenticated #whShell .wh-task-free-tag{padding:5px 8px;border:1px solid #cce9df;border-radius:20px;background:#fff;color:#087c70;font-size:10px;font-weight:850}
body.wh-authenticated #whShell .wh-task-meta{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;color:#6b7d92;font-size:11px}
body.wh-authenticated #whShell .wh-task-meta b{color:#314a67}
body.wh-authenticated #whShell .wh-task-details{border-top:1px solid #edf1f6;padding-top:10px}
body.wh-authenticated #whShell .wh-task-details summary{color:#315b9e;font-size:12px;font-weight:850;cursor:pointer}
body.wh-authenticated #whShell .wh-task-detail-body{padding:7px 0 0}
body.wh-authenticated #whShell .wh-task-detail-body p{margin:8px 0;color:#5b6f86;font-size:12px;line-height:1.5}
body.wh-authenticated #whShell .wh-task-detail-body b{display:block;margin-bottom:2px;color:#314a67}
body.wh-authenticated #whShell .wh-task-card-footer{margin-top:auto;padding-top:2px}
body.wh-authenticated #whShell .wh-task-join{width:100%;display:flex;justify-content:space-between;align-items:center}
body.wh-authenticated #whShell .wh-task-joined{display:block;padding:10px 12px;border:1px solid #cce9df;border-radius:10px;background:#f0faf7;color:#087c70;font-size:11px;font-weight:800}
body.wh-authenticated #whShell .wh-task-empty{padding:28px 16px;text-align:center;border:1px dashed #cbd8e8;border-radius:15px;background:#fbfcff;color:#53677f}
body.wh-authenticated #whShell .wh-task-empty b{color:#1e3857;font-size:15px}
body.wh-authenticated #whShell .wh-task-empty p{max-width:460px;margin:8px auto 14px;color:#687c92;font-size:12px;line-height:1.55}
@media(max-width:760px){body.wh-authenticated #whShell .wh-task-market-hero{align-items:flex-start;flex-direction:column;padding:17px}body.wh-authenticated #whShell .wh-task-market-trust{width:100%;box-sizing:border-box}body.wh-authenticated #whShell .wh-task-categories{grid-template-columns:repeat(2,minmax(0,1fr))}body.wh-authenticated #whShell .wh-task-card-grid{grid-template-columns:1fr}body.wh-authenticated #whShell .wh-task-control-row{align-items:flex-start;flex-direction:column}body.wh-authenticated #whShell .wh-task-control-row select{width:100%}}
`;document.head.appendChild(s);})();


/* WORKHUB navigation refresh: compact width and the same bright blue/teal palette as the app. */
(()=>{
 const s=document.createElement("style");
 s.textContent=`
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav{
  width:min(252px,76vw)!important;max-width:252px!important;box-sizing:border-box!important;
  padding:16px 11px calc(18px + env(safe-area-inset-bottom))!important;
  background:#f7faff!important;color:#243f5d!important;
  border:1px solid #dce7f3!important;border-left:0!important;
  border-radius:0 0 16px 0!important;
  box-shadow:12px 0 30px rgba(27,57,91,.16)!important;
  scrollbar-color:#b9cce2 #f1f6fc!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav:before{
  color:#2457a6!important;border-color:#dce7f3!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav .wh-nav-group{
  border-color:#e1eaf4!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav .wh-nav-heading{
  color:#71849b!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button{
  color:#294663!important;background:transparent!important;
  border-color:transparent!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button:hover{
  background:#edf4fc!important;border-color:#dce8f5!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button.active{
  color:#fff!important;background:#2457a6!important;border-color:#2457a6!important;
  box-shadow:inset 3px 0 #0b8588!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav .wh-nav-icon{
  background:#e8f1ff!important;color:#2457a6!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button.active .wh-nav-icon{
  background:#fff!important;color:#2457a6!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button.wh-nav-signout{
  color:#b33b4a!important;background:#fff5f5!important;border-color:#f0d4d8!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav button.wh-nav-signout .wh-nav-icon{
  color:#b33b4a!important;background:#ffe9ec!important;
 }
 body.wh-authenticated #memberArea #whShell.wh-menu-open:after{
  background:rgba(27,57,91,.20)!important;backdrop-filter:blur(1px)!important;
 }
 @media(max-width:760px){
  body.wh-authenticated #memberArea #whShell.wh-menu-open>.wh-nav{
   width:min(252px,76vw)!important;max-width:252px!important;
  }
 }
 `;
 document.head.appendChild(s);
})();

/* Final high-specificity override: legacy drawer rules previously overrode the light palette. */
(()=>{
 const s=document.createElement("style");
 s.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open.wh-menu-open>.wh-nav{
  background:#f7faff!important;background-image:none!important;
  color:#243f5d!important;border:1px solid #dce7f3!important;
  border-left:0!important;box-shadow:12px 0 30px rgba(27,57,91,.16)!important;
  width:min(252px,76vw)!important;max-width:252px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav:before{
  color:#2457a6!important;border-color:#dce7f3!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav .wh-nav-group{
  border-color:#e1eaf4!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav .wh-nav-heading{
  color:#71849b!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav button{
  color:#294663!important;background:#fff!important;background-image:none!important;
  border:1px solid #e1eaf4!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav button:hover{
  background:#edf4fc!important;border-color:#dce8f5!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav button.active{
  color:#fff!important;background:#2457a6!important;border-color:#2457a6!important;
  box-shadow:inset 3px 0 #0b8588!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav .wh-nav-icon{
  background:#e8f1ff!important;color:#2457a6!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav button.active .wh-nav-icon{
  background:#fff!important;color:#2457a6!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav button.wh-nav-signout{
  color:#b33b4a!important;background:#fff5f5!important;border-color:#f0d4d8!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{
  background:rgba(27,57,91,.16)!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav{
   width:min(252px,76vw)!important;max-width:252px!important;
  }
 }
 `;
 document.head.appendChild(s);
})();

/* Compact, polished header notification control and final-position profile link. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications{
  flex:0 0 36px!important;width:36px!important;min-width:36px!important;
  height:36px!important;min-height:36px!important;padding:0!important;
  gap:0!important;border:1px solid #d8e4f1!important;border-radius:11px!important;
  background:#f3f7fc!important;color:#2457a6!important;
  box-shadow:0 1px 2px rgba(25,55,90,.05)!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications>span:first-child{
  font-size:16px!important;line-height:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications>span:nth-child(2){
  display:none!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications:hover{
  background:#eaf2fc!important;border-color:#c7d9ed!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications:active{
  transform:translateY(1px)!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav .wh-nav-group:last-child>button[data-wh="profile"]{
  margin-top:5px!important;border-top:1px solid #e4edf6!important;
  padding-top:12px!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications{
   width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;flex-basis:34px!important;
  }
 }
 `;
 document.head.appendChild(style);
})();


/* Keep notification and profile controls pinned to the far-right edge of the header. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  position:relative!important;justify-content:flex-start!important;
  padding-right:12px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-actions{
  position:absolute!important;right:12px!important;top:50%!important;
  transform:translateY(-50%)!important;margin:0!important;
  margin-left:0!important;flex:0 0 auto!important;
  width:auto!important;justify-content:flex-end!important;
  z-index:3!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-account-identity{
  min-width:0!important;max-width:calc(100% - 100px)!important;
  margin-right:0!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-actions{
   right:10px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-account-identity{
   max-width:calc(100% - 88px)!important;
  }
 }
 `;
 document.head.appendChild(style);
})();


/* Ensure WORKHUB assignment category cards keep readable text on blue surfaces. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button{
  background:#eaf2ff!important;background-image:none!important;
  color:#183653!important;border:1px solid #d3e2f5!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button b,
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button small,
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button em,
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button>span{
  color:#183653!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button small{
  color:#526b86!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button em{
  color:#2457a6!important;font-weight:900!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button .wh-task-category-button-icon{
  background:#d8e8ff!important;color:#2457a6!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button.active{
  background:#dceaff!important;border-color:#8eb3e8!important;
  box-shadow:inset 0 0 0 1px #8eb3e8!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button.active b,
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button.active small,
 body.wh-authenticated main.wrap>#memberArea>#whShell #whTaskCategories .wh-task-category-button.active em{
  color:#183653!important;
 }
 `;
 document.head.appendChild(style);
})();


/* Keep the signed-in member identity anchored on the left on every workspace destination. */
(()=>{
 const s=document.createElement("style");
 s.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  display:flex!important;flex-direction:row!important;align-items:center!important;
  justify-content:flex-start!important;position:relative!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-menu-toggle{
  order:0!important;flex:0 0 auto!important;margin:0 10px 0 0!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
  order:1!important;display:flex!important;flex:1 1 auto!important;
  min-width:0!important;max-width:calc(100% - 100px)!important;
  margin:0 auto 0 0!important;padding:0!important;
  position:static!important;left:auto!important;right:auto!important;
  transform:none!important;float:none!important;text-align:left!important;
  align-items:flex-start!important;justify-content:center!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whGreeting{
  display:block!important;width:100%!important;margin:0!important;
  text-align:left!important;white-space:nowrap!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
  order:2!important;position:absolute!important;right:12px!important;left:auto!important;
  top:50%!important;transform:translateY(-50%)!important;margin:0!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-brand-block,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-header-actions{
  display:none!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{max-width:calc(100% - 88px)!important;}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{right:10px!important;}
 }
 `;
 document.head.appendChild(s);
})();


/* Final responsive header alignment: keep navigation toggle anchored left on desktop and mobile. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  position:relative!important;display:flex!important;flex-direction:row!important;
  align-items:center!important;justify-content:flex-start!important;
  box-sizing:border-box!important;padding-left:66px!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-menu-toggle{
  display:inline-flex!important;position:absolute!important;
  left:12px!important;right:auto!important;top:50%!important;
  transform:translateY(-50%)!important;order:0!important;
  flex:0 0 40px!important;width:40px!important;height:40px!important;
  min-width:40px!important;margin:0!important;z-index:6!important;
  align-self:auto!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
  position:static!important;left:auto!important;right:auto!important;
  transform:none!important;order:1!important;flex:1 1 auto!important;
  min-width:0!important;max-width:calc(100% - 112px)!important;
  margin:0!important;padding:0!important;text-align:left!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
  position:absolute!important;left:auto!important;right:12px!important;
  top:50%!important;transform:translateY(-50%)!important;
  order:2!important;flex:0 0 auto!important;margin:0!important;
  width:auto!important;z-index:5!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-menu-toggle{
  left:12px!important;right:auto!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-brand-block,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-header-actions{
  display:none!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
   min-height:60px!important;padding:7px 10px 7px 58px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-menu-toggle{
   left:10px!important;flex-basis:38px!important;width:38px!important;
   height:38px!important;min-width:38px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
   max-width:calc(100% - 92px)!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
   right:10px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-menu-toggle{
   left:10px!important;
  }
 }
 `;
 document.head.appendChild(style);
})();


/* Keep the same account header visible on every in-workspace destination. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  display:flex!important;visibility:visible!important;opacity:1!important;
  grid-area:head!important;min-width:0!important;width:100%!important;
  box-sizing:border-box!important;z-index:2010!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-menu-toggle{
  display:inline-flex!important;visibility:visible!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
  display:flex!important;visibility:visible!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
  display:flex!important;visibility:visible!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-notifications,
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head .wh-header-profile{
  display:inline-flex!important;visibility:visible!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
  grid-template-areas:"head head" "nav content"!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-section-open{
   grid-template-columns:minmax(0,1fr)!important;
   grid-template-areas:"head" "content"!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
   min-height:60px!important;
  }
 }
 `;
 document.head.appendChild(style);
})();


/* Restore the member identity in the header while the drawer is open, and keep
   the drawer below the complete header so it never covers the WORKHUB identity. */
(()=>{
 const style=document.createElement("style");
 style.textContent=`
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
  position:relative!important;z-index:4010!important;isolation:isolate!important;
  min-height:68px!important;overflow:visible!important;
  background:#fff!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-brand-block{
  display:flex!important;visibility:visible!important;opacity:1!important;
  flex-direction:column!important;align-items:flex-start!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whGreeting{
  display:block!important;visibility:visible!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whVerificationStatus{
  display:inline-flex!important;visibility:visible!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-header-actions{
  display:flex!important;visibility:visible!important;opacity:1!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav,
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav{
  top:calc(env(safe-area-inset-top) + 68px)!important;
  z-index:3990!important;
  max-height:calc(100dvh - 68px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
 }
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-head>.wh-menu-toggle{
  z-index:4020!important;
 }
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
   min-height:68px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
   max-width:calc(100% - 100px)!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whGreeting{
   max-width:100%!important;font-size:14px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whVerificationStatus{
   max-width:100%!important;font-size:9px!important;white-space:nowrap!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav,
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav{
   top:calc(env(safe-area-inset-top) + 68px)!important;
   max-height:calc(100dvh - 68px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
  }
 }
 `;
 document.head.appendChild(style);
})();


/* FINAL WORKHUB SECTION SPACING AUTHORITY
   Appended after every legacy/dynamic style block so earlier drawer and page
   rules cannot reintroduce the gap above earning and social campaign content. */
(()=> {
 const style=document.createElement("style");
 style.id="wh-final-section-spacing-authority";
 style.textContent=`
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{
   padding-top:0!important;
   row-gap:0!important;
   gap:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page-context{
   display:block!important;
   position:static!important;
   top:auto!important;
   height:auto!important;
   min-height:0!important;
   margin:0!important;
   padding:0!important;
   border:0!important;
   box-shadow:none!important;
   background:transparent!important;
   transform:none!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page-context+ .wh-page{
   margin:0!important;
   padding:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content>.wh-page.active{
   margin:0!important;
   padding:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>.wh-card:first-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>.wh-card:first-child{
   margin-top:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>:first-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>:first-child{
   margin-block-start:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell .wh-page-context h1{
   margin-top:0!important;
  }
  /* Zero the final title-to-card gap on the three requested earning pages only. */
  body.wh-authenticated main.wrap>#memberArea>#whShell:has(#wh-providers.active)>.wh-content>.wh-page-context h1,
  body.wh-authenticated main.wrap>#memberArea>#whShell:has(#wh-social.active)>.wh-content>.wh-page-context h1{
   margin-bottom:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>.wh-card:first-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>.wh-card:first-child{
   margin-top:0!important;
   margin-block-start:0!important;
  }
 `;
 document.head.appendChild(style);
})();


/* Align the actual nested content with the former page-heading position. */
(()=>{
 const style=document.createElement("style");
 style.id="wh-earning-content-top-alignment";
 style.textContent=`
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>.wh-card:first-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>.wh-card:first-child{
   margin-block-start:0!important;
   padding-block-start:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>.wh-card:first-child>:first-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>.wh-card:first-child>:first-child{
   margin-block-start:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-providers.active>.wh-card:first-child>.wh-card:first-of-type,
  body.wh-authenticated main.wrap>#memberArea>#whShell #wh-social.active>.wh-card:first-child>.wh-card:first-of-type{
   margin-top:0!important;
  }
 `;
 document.head.appendChild(style);
})();

/* Final header alignment: keep member identity truly centred between the menu
   control and the right-side notification/profile actions on every viewport. */
(()=>{
 const style=document.createElement("style");
 style.id="wh-centred-member-identity";
 style.textContent=`
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
   position:relative!important;
   display:flex!important;
   align-items:center!important;
   justify-content:space-between!important;
   gap:12px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-menu-toggle{
   position:relative!important;
   z-index:2!important;
   flex:0 0 42px!important;
   margin:0!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
   position:absolute!important;
   left:50%!important;
   top:50%!important;
   transform:translate(-50%,-50%)!important;
   display:flex!important;
   flex-direction:column!important;
   align-items:center!important;
   justify-content:center!important;
   width:max-content!important;
   max-width:calc(100% - 190px)!important;
   min-width:0!important;
   margin:0!important;
   text-align:center!important;
   pointer-events:none!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whGreeting{
   width:100%!important;
   margin:0!important;
   text-align:center!important;
   overflow:hidden!important;
   text-overflow:ellipsis!important;
   white-space:nowrap!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whVerificationStatus{
   justify-content:center!important;
   width:100%!important;
   margin:0!important;
   text-align:center!important;
   white-space:nowrap!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
   position:relative!important;
   z-index:2!important;
   display:flex!important;
   flex:0 0 auto!important;
   align-items:center!important;
   justify-content:flex-end!important;
   gap:8px!important;
   margin-left:auto!important;
  }
  @media(max-width:600px){
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{
    min-height:68px!important;
    padding-left:9px!important;
    padding-right:9px!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block{
    max-width:calc(100% - 150px)!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whGreeting{
    font-size:13px!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-brand-block #whVerificationStatus{
    font-size:9px!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head>.wh-header-actions{
    gap:5px!important;
   }
  }
 `;
 document.head.appendChild(style);
})();

/* Compact mobile drawer: expose every member destination without an inner scroll area. */
(()=>{
 const style=document.createElement("style");
 style.id="wh-mobile-drawer-scroll-authority";
 style.textContent=`
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav{
   display:grid!important;position:fixed!important;
   top:calc(env(safe-area-inset-top) + 68px)!important;
   right:0!important;bottom:auto!important;left:0!important;
   width:100vw!important;height:auto!important;
   max-height:calc(100dvh - 68px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
   min-height:0!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
   grid-auto-flow:row!important;align-content:start!important;gap:2px 8px!important;
   padding:8px 12px 14px!important;overflow:hidden!important;
   overscroll-behavior:none!important;touch-action:manipulation!important;
   pointer-events:auto!important;visibility:visible!important;
   z-index:5000!important;transform:translateX(0)!important;
   background:#fff!important;box-shadow:0 16px 30px rgba(16,43,80,.16)!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav>.wh-nav-group{display:contents!important;}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav .wh-nav-heading{
   grid-column:1/-1!important;margin:4px 0 1px!important;padding:2px 3px!important;
   font-size:10px!important;line-height:1.15!important;letter-spacing:.08em!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav button,
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav a{
   display:flex!important;align-items:center!important;gap:6px!important;
   min-width:0!important;min-height:32px!important;height:32px!important;
   padding:4px 6px!important;border-radius:8px!important;font-size:11.5px!important;
   line-height:1.15!important;white-space:normal!important;touch-action:manipulation!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav .wh-nav-icon{
   width:22px!important;height:22px!important;min-width:22px!important;flex-basis:22px!important;font-size:13px!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav button>span:last-child,
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav a>span:last-child{
   min-width:0!important;overflow-wrap:anywhere!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{pointer-events:none!important;z-index:3000!important;}
  body.wh-authenticated.wh-nav-open{overflow:hidden!important;overscroll-behavior:none!important;}
 `;
 style.textContent=style.textContent.replace(/\\n/g,"");
 document.head.appendChild(style);
})();

/* Partner provider picker: provider wordmarks first; consent appears only after selection. */
(()=>{
 const style=document.createElement("style");style.id="wh-provider-logo-picker";
 style.textContent=`
  #whProviderPicker.wh-provider-picker{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:14px 0 22px}
  #whProviderPicker .wh-provider-logo-tile{min-height:116px;display:flex;align-items:center;justify-content:center;padding:18px;border:1px solid #dce5ed;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(16,43,80,.06);cursor:pointer}
  #whProviderPicker .wh-provider-wordmark{display:block;font-size:clamp(18px,4vw,25px);font-weight:900;letter-spacing:-.045em}
  #whProviderPicker .wh-provider-cta{display:block;margin-top:9px;color:#102b50;font-size:13px;font-weight:800}
  #whProviderPicker .wh-wordmark-theorem{color:#173d68}
  #whProviderPicker .wh-wordmark-torox{color:#e66a2c;letter-spacing:.12em}
  #whProviderPicker .wh-provider-logo-tile:focus-visible,.wh-provider-back:focus-visible{outline:3px solid rgba(244,119,53,.4);outline-offset:3px}
  .wh-provider-back{display:inline-flex;align-items:center;margin:0 0 16px;padding:8px 12px;border:1px solid #dce5ed;border-radius:9px;background:#f3f6fa;color:#102b50;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
  @media(max-width:420px){#whProviderPicker.wh-provider-picker{gap:9px}#whProviderPicker .wh-provider-logo-tile{min-height:92px;padding:12px}}
 `;
 document.head.appendChild(style);
})();
/* WORKHUB 2026 brand-system polish: presentation only; member features and workflows remain unchanged. */
(()=> {
 const style=document.createElement("style");
 style.id="wh-2026-member-brand-system";
 style.textContent=`
  :root{
   --wh-brand-navy:#102B50;
   --wh-brand-orange:#F47735;
   --wh-brand-canvas:#F3F6FA;
   --wh-brand-line:#DCE5ED;
   --wh-brand-muted:#64748B;
  }
  body.wh-authenticated #memberArea{background:var(--wh-brand-canvas)!important;color:#20344d!important}
  body.wh-authenticated #memberArea>.toolbar h2{color:var(--wh-brand-navy)!important}
  body.wh-authenticated #memberArea>.toolbar .eyebrow{color:#526b88!important}
  body.wh-authenticated #whShell{
   background:var(--wh-brand-canvas)!important;
   border:1px solid var(--wh-brand-line)!important;
   border-radius:20px!important;
   box-shadow:0 14px 42px rgba(16,43,80,.08)!important;
  }
  body.wh-authenticated #whShell>.wh-head{
   background:#fff!important;border-bottom:1px solid var(--wh-brand-line)!important;
  }
  body.wh-authenticated #whShell>.wh-head:before{
   background:var(--wh-brand-navy)!important;color:#fff!important;box-shadow:none!important;
  }
  body.wh-authenticated #whShell .wh-head h2,
  body.wh-authenticated #whShell .wh-account-identity,
  body.wh-authenticated #whShell .wh-account-identity strong{color:var(--wh-brand-navy)!important}
  body.wh-authenticated #whShell .wh-head p,
  body.wh-authenticated #whShell .wh-account-identity small{color:var(--wh-brand-muted)!important}
  body.wh-authenticated #whShell .wh-head .wh-pill{
   background:#F3F6FA!important;border-color:var(--wh-brand-line)!important;color:var(--wh-brand-navy)!important;
  }
  body.wh-authenticated #whShell>.wh-content{background:var(--wh-brand-canvas)!important;color:#20344d!important}
  body.wh-authenticated #whShell .wh-stat,
  body.wh-authenticated #whShell .wh-card,
  body.wh-authenticated #whShell .wh-opportunity,
  body.wh-authenticated #whShell .wh-chart,
  body.wh-authenticated #whShell .wh-wallet-panel{
   background:#fff!important;border:1px solid var(--wh-brand-line)!important;
   border-radius:15px!important;box-shadow:0 4px 16px rgba(16,43,80,.045)!important;color:#20344d!important;
  }
  body.wh-authenticated #whShell .wh-stat small,
  body.wh-authenticated #whShell .wh-card p,
  body.wh-authenticated #whShell .wh-muted,
  body.wh-authenticated #whShell .wh-opportunity-copy small{color:var(--wh-brand-muted)!important}
  body.wh-authenticated #whShell .wh-stat strong,
  body.wh-authenticated #whShell .wh-card h3,
  body.wh-authenticated #whShell .wh-wallet-panel h2,
  body.wh-authenticated #whShell .wh-wallet-panel h3{color:var(--wh-brand-navy)!important}
  body.wh-authenticated #whShell .wh-nav{
   background:var(--wh-brand-navy)!important;border-color:#29466b!important;
  }
  body.wh-authenticated #whShell .wh-nav-heading{color:#b9c9dc!important}
  body.wh-authenticated #whShell .wh-nav-group button,
  body.wh-authenticated #whShell .wh-nav button{
   color:#e7eef7!important;border-color:transparent!important;background:transparent!important;
  }
  body.wh-authenticated #whShell .wh-nav-group button:hover,
  body.wh-authenticated #whShell .wh-nav button:hover{
   background:#1b3b63!important;color:#fff!important;border-color:#34577e!important;
  }
  body.wh-authenticated #whShell .wh-nav-group button.active,
  body.wh-authenticated #whShell .wh-nav button.active{
   position:relative!important;background:#24466f!important;color:#fff!important;border-color:#3d628d!important;
  }
  body.wh-authenticated #whShell .wh-nav-group button.active:after,
  body.wh-authenticated #whShell .wh-nav button.active:after{
   content:"";position:absolute;left:0;top:8px;bottom:8px;width:3px;border-radius:0 4px 4px 0;background:var(--wh-brand-orange);
  }
  body.wh-authenticated #whShell .wh-nav-icon{
   background:#1b3b63!important;color:#ffb184!important;
  }
  body.wh-authenticated #whShell .wh-nav-group button.active .wh-nav-icon{
   background:#34577e!important;color:#fff!important;
  }
  body.wh-authenticated #whShell .wh-form button,
  body.wh-authenticated #whShell .wh-action,
  body.wh-authenticated #whShell .wh-pubscale-start,
  body.wh-authenticated #whShell .wh-wallet-panel form.task button{
   background:var(--wh-brand-orange)!important;border-color:var(--wh-brand-orange)!important;color:#1b2b3c!important;
   border-radius:10px!important;font-weight:800!important;box-shadow:0 5px 14px rgba(244,119,53,.16)!important;
  }
  body.wh-authenticated #whShell .wh-form button:hover,
  body.wh-authenticated #whShell .wh-action:hover,
  body.wh-authenticated #whShell .wh-pubscale-start:hover{
   background:#e96726!important;border-color:#e96726!important;
  }
  body.wh-authenticated #whShell .wh-secondary{
   background:#edf2f7!important;border:1px solid #d7e1eb!important;color:var(--wh-brand-navy)!important;
  }
  body.wh-authenticated #whShell input:focus-visible,
  body.wh-authenticated #whShell select:focus-visible,
  body.wh-authenticated #whShell textarea:focus-visible,
  body.wh-authenticated #whShell button:focus-visible,
  body.wh-authenticated #whShell a:focus-visible{
   outline:3px solid rgba(244,119,53,.35)!important;outline-offset:2px!important;
  }
  body.wh-authenticated #whShell .wh-pill,
  body.wh-authenticated #whShell .wh-opportunity-status.live{
   background:#fff1e9!important;border-color:#ffd3bd!important;color:#98451e!important;
  }
  body.wh-authenticated #whShell .wh-wallet-intro,
  body.wh-authenticated #whShell .wh-wallet-panel form#withdrawForm{
   background:#fff!important;border-color:var(--wh-brand-line)!important;
  }
  body.wh-authenticated #whShell .wh-kicker{color:#b95320!important}
  body.wh-authenticated #whShell .wh-chart-legend .credit{background:var(--wh-brand-navy)!important}
  body.wh-authenticated #whShell .wh-chart-legend .debit{background:var(--wh-brand-orange)!important}
  body.wh-authenticated #whShell .wh-menu-toggle{
   background:#edf2f7!important;border:1px solid #d7e1eb!important;color:var(--wh-brand-navy)!important;
  }
  @media(max-width:760px){
   body.wh-authenticated #whShell>.wh-nav{
    background:var(--wh-brand-navy)!important;border-color:#29466b!important;
    box-shadow:18px 0 50px rgba(16,43,80,.24)!important;
   }
   body.wh-authenticated #whShell .wh-nav #logout{
    color:#ffd2bd!important;border-color:#34577e!important;
   }
   body.wh-authenticated #whShell>.wh-content{background:var(--wh-brand-canvas)!important}
  }
  /* Compact two-column member drawer: expose the complete tool set without a long scroll. */
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{
   width:min(360px,92vw)!important;
   max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
   padding:12px 10px!important;
   display:grid!important;
   grid-template-columns:repeat(2,minmax(0,1fr))!important;
   align-content:start!important;
   align-items:stretch!important;
   gap:6px!important;
   overflow-x:hidden!important;
   overflow-y:auto!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav>.wh-nav-group{display:contents!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-heading{
   grid-column:1/-1!important;
   margin:8px 2px 2px!important;
   padding:5px 7px!important;
   font-size:10px!important;
   line-height:1.2!important;
   letter-spacing:.08em!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav>button,
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav>.wh-nav-group>button{
   display:flex!important;
   align-items:center!important;
   justify-content:flex-start!important;
   gap:7px!important;
   width:100%!important;
   min-width:0!important;
   min-height:38px!important;
   padding:7px 8px!important;
   border-radius:9px!important;
   font-size:11px!important;
   line-height:1.2!important;
   white-space:normal!important;
   text-align:left!important;
  }
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav .wh-nav-icon{
   flex:0 0 25px!important;width:25px!important;height:25px!important;
   display:inline-flex!important;align-items:center!important;justify-content:center!important;
  }
  @media(max-width:390px){
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{width:94vw!important;gap:5px!important;padding:10px 8px!important}
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav>button,
   body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav>.wh-nav-group>button{font-size:10px!important;padding:6px!important;gap:5px!important}
  }
  @media(prefers-reduced-motion:reduce){
   body.wh-authenticated #whShell *,
   body.wh-authenticated #whShell *:before,
   body.wh-authenticated #whShell *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
  }
 `;
 document.head.appendChild(style);
})();


/* Ensure the compact member grid wins over the higher-specificity mobile drawer layout. */
(()=>{
 const style=document.createElement("style");
 style.id="wh-member-drawer-grid-specificity-fix";
 style.textContent=`
  @media(max-width:760px){
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav{
    display:grid!important;
    grid-template-columns:repeat(2,minmax(0,1fr))!important;
    grid-auto-flow:row!important;
    align-content:start!important;
    align-items:stretch!important;
    gap:6px!important;
    width:min(360px,92vw)!important;
    max-height:calc(100dvh - 68px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
    overflow-x:hidden!important;
    overflow-y:auto!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav>.wh-nav-group{
    display:contents!important;
    flex:initial!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav .wh-nav-heading{
    grid-column:1/-1!important;
   }
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav>button,
   body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>nav#whNavigation.wh-nav>.wh-nav-group>button{
    min-width:0!important;
    min-height:38px!important;
    width:100%!important;
    white-space:normal!important;
   }
  }
 `;
 document.head.appendChild(style);
})();


/* WORKHUB dark workspace theme: consistent contrast across every member page and provider flow. */
(()=>{
 const style=document.createElement("style");style.id="wh-dark-workspace-theme";
 style.textContent=`
  body.wh-authenticated #memberArea,body.wh-authenticated #whShell,
  body.wh-authenticated #whShell>.wh-content,body.wh-authenticated #whShell .wh-page{
   background:#0b1422!important;color:#e8eef7!important
  }
  body.wh-authenticated #whShell>.wh-head{background:#101f33!important;border-color:#263b54!important}
  body.wh-authenticated #whShell .wh-head h2,body.wh-authenticated #whShell .wh-head p,
  body.wh-authenticated #whShell .wh-account-identity,body.wh-authenticated #whShell .wh-account-identity strong{color:#f2f6fb!important}
  body.wh-authenticated #whShell .wh-account-identity small,body.wh-authenticated #whShell .wh-muted,
  body.wh-authenticated #whShell .wh-card p,body.wh-authenticated #whShell .wh-stat small{color:#b7c5d6!important}
  body.wh-authenticated #whShell .wh-card,body.wh-authenticated #whShell .wh-stat,
  body.wh-authenticated #whShell .wh-opportunity,body.wh-authenticated #whShell .wh-chart,
  body.wh-authenticated #whShell .wh-wallet-panel,body.wh-authenticated #whShell .wh-provider-logo-tile{
   background:#142338!important;color:#edf3fa!important;border:1px solid #304761!important;
   box-shadow:0 8px 24px rgba(0,0,0,.22)!important
  }
  body.wh-authenticated #whShell .wh-card h1,body.wh-authenticated #whShell .wh-card h2,
  body.wh-authenticated #whShell .wh-card h3,body.wh-authenticated #whShell .wh-stat strong,
  body.wh-authenticated #whShell .wh-provider-wordmark{color:#f4f7fb!important}
  body.wh-authenticated #whShell .wh-kicker{color:#ff9a65!important}
  body.wh-authenticated #whShell .wh-nav{background:#081321!important;border-color:#263b54!important}
  body.wh-authenticated #whShell .wh-nav button,body.wh-authenticated #whShell .wh-nav-group button{
   color:#dbe6f2!important
  }
  body.wh-authenticated #whShell .wh-nav button.active,body.wh-authenticated #whShell .wh-nav-group button.active{
   background:#24466f!important;color:#fff!important;border-color:#456b98!important
  }
  body.wh-authenticated #whShell input:not([type=checkbox]):not([type=radio]),
  body.wh-authenticated #whShell select,body.wh-authenticated #whShell textarea{
   background:#0c1929!important;color:#f1f5f9!important;border:1px solid #405873!important
  }
  body.wh-authenticated #whShell input::placeholder,body.wh-authenticated #whShell textarea::placeholder{color:#9aabc0!important}
  body.wh-authenticated #whShell input[type=checkbox]{accent-color:#f47735}
  body.wh-authenticated #whShell a{color:#8fc8ff!important}
  body.wh-authenticated #whShell .wh-secondary,body.wh-authenticated #whShell .wh-provider-back{
   background:#20354e!important;color:#f1f5f9!important;border-color:#405873!important
  }
  body.wh-authenticated #whShell .wh-action,body.wh-authenticated #whShell button.wh-action{
   background:#f47735!important;color:#101b2a!important;border-color:#f47735!important
  }
  body.wh-authenticated #whShell #whProviderPicker .wh-provider-logo-tile{
   background:#142338!important;border-color:#3a526e!important
  }
  body.wh-authenticated #whShell #whProviderPicker .wh-provider-cta{color:#ffb184!important}
  body.wh-authenticated #whShell .wh-provider-back{color:#f1f5f9!important}
  body.wh-authenticated #whShell table,body.wh-authenticated #whShell th,body.wh-authenticated #whShell td{
   color:#e8eef7!important;border-color:#344a63!important
  }
  body.wh-authenticated #whShell .wh-empty,body.wh-authenticated #whShell .wh-alert,
  body.wh-authenticated #whShell .wh-panel{background:#142338!important;color:#e8eef7!important;border-color:#344a63!important}
  body.wh-authenticated #whShell button:disabled{opacity:.55!important}
  @media(prefers-reduced-motion:reduce){body.wh-authenticated #whShell *{transition:none!important}}
 `;
 document.head.appendChild(style);
})();
