(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cash=n=>"KSh "+Number(n||0).toLocaleString("en-KE");
let current="tasks";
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
.wh-header-membership{margin-left:auto;display:flex;align-items:center;gap:10px;min-width:0;padding:7px 11px;border:1px solid #354b64;border-radius:14px;background:linear-gradient(135deg,#172a40,#101d2e)}.wh-header-membership-main{display:grid;gap:3px;min-width:0}.wh-header-membership-meta{display:flex;gap:8px;align-items:center;flex-wrap:wrap;color:#aebed0;font-size:10px}.wh-header-membership .wh-level-badge{font-size:11px;padding:5px 9px}.wh-header-progress{width:96px;height:6px;border-radius:99px;background:#304158;overflow:hidden}.wh-header-progress span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#b58b4d,#f0cf91)}.wh-header-loading{font-size:11px;color:#aebed0}@media(max-width:600px){.wh-head{gap:8px!important}.wh-header-membership{order:3;width:100%;margin:0 0 0 50px;justify-content:space-between;padding:6px 9px}.wh-header-progress{width:72px}.wh-header-membership-meta{font-size:9px}}.wh-level-badge{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border:1px solid;border-radius:999px;font-size:12px;font-weight:850;white-space:nowrap}.wh-level-badge.starter{background:#243244;border-color:#60748c;color:#e4edf7}.wh-level-badge.bronze{background:#3b2a20;border-color:#a66b45;color:#f0c09a}.wh-level-badge.silver{background:#303943;border-color:#aeb9c5;color:#f0f4f8}.wh-level-badge.gold{background:#3c321d;border-color:#d7ad68;color:#ffe0a0}.wh-level-badge.elite{background:#252044;border-color:#a997ed;color:#ded5ff}.wh-rules-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.wh-rule-tier{padding:15px;border:1px solid #30445b;border-radius:15px;background:#101f31;display:grid;gap:9px;align-content:start}.wh-rule-tier.current{border-color:#d7ad68;box-shadow:inset 0 0 0 1px #d7ad68}.wh-rule-tier strong{font-size:18px}.wh-rule-tier small{color:#aab9ca}.wh-dashboard-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(220px,.8fr);gap:12px;margin-bottom:12px}.wh-dashboard-panel{padding:16px;border:1px solid #30445b;border-radius:15px;background:linear-gradient(145deg,#14263b,#0e1b2b)}.wh-dashboard-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.wh-dashboard-actions button{border-radius:10px;padding:9px 12px;font-weight:800}.wh-progress-track{height:9px;border-radius:99px;background:#29394d;overflow:hidden;margin:10px 0}.wh-progress-track span{display:block;height:100%;background:linear-gradient(90deg,#b58b4d,#f0cf91);border-radius:99px}@media(max-width:700px){.wh-dashboard-top{grid-template-columns:1fr}.wh-rules-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}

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

`;
function mount(){
 const area=$("#memberArea");if(!area||$("#whShell"))return;
 const theme=document.createElement("link");theme.rel="stylesheet";theme.href="/workspace-theme.css";document.head.appendChild(theme);
 const brand=document.createElement("link");brand.rel="stylesheet";brand.href="/brand-system.css";document.head.appendChild(brand);
 // Keep the member-app layout rules after both shared stylesheets so older
 // mobile-menu and viewport rules cannot hide or collapse the active page.
 const st=document.createElement("style");
 st.textContent=css+`
 body.wh-authenticated{width:100%!important;height:100dvh!important;min-height:100dvh!important;max-height:100dvh!important;margin:0!important;overflow:hidden!important}
 body.wh-authenticated>header,body.wh-authenticated main.wrap>.hero,body.wh-authenticated main.wrap>.grid,body.wh-authenticated main.wrap>#authPanel,body.wh-authenticated main.wrap>.section:not(#memberArea),body.wh-authenticated main.wrap>.notice,body.wh-authenticated main.wrap>footer{display:none!important}
 body.wh-authenticated main.wrap{display:flex!important;position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;min-height:0!important;max-height:100dvh!important;max-width:none!important;margin:0!important;padding:0!important;overflow:hidden!important}
 body.wh-authenticated main.wrap>#memberArea{display:flex!important;flex:1 1 0!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important}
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
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-head{position:relative!important;z-index:42!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell .wh-menu-toggle{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 42px!important;width:42px!important;height:42px!important;padding:0!important;border:1px solid #3a5068!important;border-radius:11px!important;background:#142338!important;color:#f5f7fb!important;font-size:22px!important;cursor:pointer!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{display:flex!important;position:fixed!important;top:calc(env(safe-area-inset-top) + 60px)!important;left:0!important;bottom:env(safe-area-inset-bottom)!important;z-index:1002!important;width:min(300px,86vw)!important;height:auto!important;max-height:calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;min-height:0!important;box-sizing:border-box!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:7px!important;padding:14px 12px 18px!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;background:#0d1a2a!important;border:1px solid #2b4058!important;border-left:0!important;border-radius:0 16px 16px 0!important;box-shadow:16px 0 40px rgba(0,0,0,.38)!important;transform:translateX(-110%)!important;visibility:hidden!important;pointer-events:none!important;transition:transform .22s ease,visibility .22s ease!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open>.wh-nav{transform:translateX(0)!important;visibility:visible!important;pointer-events:auto!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{content:"";position:fixed;inset:calc(env(safe-area-inset-top) + 60px) 0 env(safe-area-inset-bottom);background:rgba(2,8,16,.58);z-index:1001!important;pointer-events:auto!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button{display:flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-height:44px!important;padding:11px 13px!important;text-align:left!important;white-space:normal!important;font-size:14px!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav button.active{background:#d7ad68!important;color:#101722!important;border-color:#d7ad68!important}
 body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-content{grid-column:1/-1!important;grid-area:content!important}
 @media(max-width:760px){
  body.wh-authenticated main.wrap>#memberArea>#whShell>.wh-nav{top:calc(env(safe-area-inset-top) + 56px)!important;width:min(320px,88vw)!important;max-height:calc(100dvh - 56px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important}
  body.wh-authenticated main.wrap>#memberArea>#whShell.wh-menu-open:after{inset:calc(env(safe-area-inset-top) + 56px) 0 env(safe-area-inset-bottom)!important}
 }
 `;
 document.head.appendChild(st);
 const shell=document.createElement("section");shell.id="whShell";shell.className="wh-shell";
 shell.innerHTML=`<div class="wh-head"><button class="wh-menu-toggle" id="whMenuToggle" type="button" aria-label="Open navigation" aria-controls="whNavigation" aria-expanded="false">☰</button><div><h2 id="whGreeting">Welcome</h2><p id="whWelcomeSub">Your tasks and opportunities are here.</p></div></div>
 <nav class="wh-nav" id="whNavigation" aria-label="Member navigation">
 <button data-wh="overview" class="active">Home</button><button data-wh="tasks">Tasks</button><button data-wh="wallet">Wallet</button><button data-wh="work">My work</button><button data-wh="updates">Updates <span class="wh-nav-count" id="whUnreadCount" aria-label="unread notifications"></span></button><button data-wh="rules">Rules</button><button data-wh="profile">Profile</button><button data-wh="support">Help & support</button>
 </nav><div class="wh-content">
 <section class="wh-page" id="wh-overview"><div class="wh-dashboard-top"><div class="wh-dashboard-panel" style="grid-column:1/-1"><span class="wh-kicker">TASK ACCESS</span><h3 style="margin:8px 0">Task participation</h3><strong style="font-size:24px">No daily cap</strong><p class="wh-muted" style="margin:5px 0 0">Join as many tasks as you want while places are available.</p><div class="wh-dashboard-actions"><button type="button" data-wh="tasks">Browse tasks</button><button type="button" class="wh-secondary" data-wh="wallet">Open wallet</button></div></div></div><div class="wh-grid" id="whStats"></div><div class="wh-card"><div class="wh-row"><h3>Account activity</h3><span class="wh-muted">Recent transactions</span></div><div id="whTrend" class="wh-chart"></div><div id="whActivity"></div></div></section><section class="wh-page" id="wh-rules"><div class="wh-card"><span class="wh-kicker">MEMBERSHIP & WITHDRAWAL RULES</span><h3>Progress through the WORKHUB milestones</h3><p>Your membership is earned through lifetime approved task rewards. Each level has its own badge and minimum withdrawal amount.</p><div class="wh-rules-grid" id="whMembershipRules"></div></div><div class="wh-card"><h3>How you move up a level</h3><p>WORKHUB levels are based on the total value of your task rewards that have been reviewed and approved over time. Every approved reward adds to your lifetime progress.</p><ol><li><b>Complete a task:</b> submit your work and wait for the provider or WORKHUB to approve it.</li><li><b>Earn approved rewards:</b> only rewards marked approved count toward your level. Pending, rejected or unverified tasks do not count.</li><li><b>Reach the next milestone:</b> once your lifetime approved rewards reach a level target, your membership moves up automatically.</li><li><b>Keep your level:</b> withdrawing your money does not erase lifetime progress or move you down a level.</li></ol><p><b>Example:</b> If you are Starter and have KSh 2,500 in lifetime approved task rewards, you are KSh 500 away from Bronze. When another KSh 500 is approved, you reach Bronze. Your Wallet balance is separate from this lifetime total.</p><p class="wh-muted">Your level also sets the minimum amount you can request to withdraw. You still need that amount in available, approved Wallet earnings; pending rewards and service credits cannot be withdrawn.</p></div><div class="wh-card"><h3>How membership works</h3><ul><li>Only confirmed, approved task rewards count toward your lifetime milestone.</li><li>Withdrawing money does not reduce lifetime approved rewards or lower your membership level.</li><li>Your minimum withdrawal amount is determined by your current membership level.</li><li>Withdrawals use available approved earnings only. Pending rewards and service credits are not withdrawable.</li><li>All tasks must be free to access and complete. Never pay to unlock a task.</li></ul></div></section>
 <section class="wh-page active" id="wh-tasks"></section>
 <section class="wh-page" id="wh-wallet"><div class="wh-card" id="whWalletMembership" aria-live="polite"></div><div id="whWalletMount"></div><div class="wh-card"><div class="wh-row"><div><h3>Account statement</h3><p>Download a record of your wallet activity.</p></div><button class="wh-action" id="whStatement">Download CSV</button></div></div></section>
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
  if(taskPane){taskPane.classList.remove("hidden");$("#wh-tasks").append(taskPane);}
  if(walletPane){walletPane.classList.remove("hidden");walletPane.classList.add("wh-wallet-panel");$("#whWalletMount").append(walletPane);}
  if(historyPane){historyPane.classList.remove("hidden");$("#wh-work").append(historyPane);}
  legacy.remove();
  const oldStats=area.querySelector(":scope > .grid");if(oldStats)oldStats.style.display="none";
 }
 shell.querySelectorAll("[data-wh]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.wh);shell.classList.remove("wh-menu-open");$("#whMenuToggle").setAttribute("aria-expanded","false");$("#whMenuToggle").textContent="☰";$("#whMenuToggle").setAttribute("aria-label","Open navigation");}));const menu=$("#whMenuToggle");menu?.addEventListener("click",()=>{const open=shell.classList.toggle("wh-menu-open");menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");menu.textContent=open?"×":"☰";});const logout=$("#logout");if(logout&&!shell.querySelector("#logout")){logout.textContent="Sign out";logout.classList.add("wh-nav-signout");logout.setAttribute("aria-label","Sign out of WORKHUB");shell.querySelector("#whNavigation").appendChild(logout);}document.addEventListener("keydown",e=>{if(e.key==="Escape"){shell.classList.remove("wh-menu-open");menu?.setAttribute("aria-expanded","false");if(menu){menu.textContent="☰";menu.setAttribute("aria-label","Open navigation");}}});document.addEventListener("click",e=>{if(shell.classList.contains("wh-menu-open")&&!e.target.closest("#whNavigation")&&!e.target.closest("#whMenuToggle")){shell.classList.remove("wh-menu-open");menu?.setAttribute("aria-expanded","false");if(menu){menu.textContent="☰";menu.setAttribute("aria-label","Open navigation");}}});

 $("#whStatement").addEventListener("click",downloadStatement);
 $("#whPassword").addEventListener("submit",changePassword);$("#logout")?.addEventListener("click",()=>document.body.classList.remove("wh-authenticated"));
 $("#whTicket").addEventListener("submit",createTicket);
}
function show(name){current=name;const shell=$("#whShell");if(!shell)return;const content=shell.querySelector(".wh-content");if(content){content.hidden=false;content.style.display="block";content.style.visibility="visible";}shell.querySelectorAll("[data-wh]").forEach(b=>b.classList.toggle("active",b.dataset.wh===name));shell.querySelectorAll(".wh-page").forEach(p=>{const active=p.id==="wh-"+name;p.classList.toggle("active",active);p.hidden=!active;p.style.display=active?"block":"none";p.style.visibility=active?"visible":"hidden";});if(name==="overview")loadOverview();if(name==="rules")loadMembershipRules();if(name==="updates")loadUpdates();if(name==="profile")loadProfile();if(name==="support")loadTickets();if(name==="wallet")window.loadWallet?.();if(name==="work")window.loadHistory?.();}
async function loadOverview(){if(!token)return;try{const [d,m]=await Promise.all([api("/api/my/overview"),api("/api/me")]);document.body.classList.add("wh-authenticated");const x=d.stats||{};const greeting=$("#whGreeting");if(greeting)greeting.textContent="Welcome, "+(m.user?.name||"member");$("#whStats").innerHTML=[["Available earnings",cash(m.user.earnings_balance)],["Pending earnings",cash(m.user.pending_earnings)],["Lifetime approved rewards",cash(x.lifetime_earned)],["Tasks joined",x.joined||0],["Approved submissions",x.approved||0],["Service balance",cash(m.user.service_balance)]].map(([a,b])=>'<div class="wh-stat"><small>'+a+'</small><strong>'+b+'</strong></div>').join("");renderMemberChart(d.activity||[]);$("#whActivity").innerHTML=d.activity.length?d.activity.slice(0,6).map(a=>'<p>'+esc(a.created_at)+' · '+esc(a.description||a.transaction_type)+' · '+cash((a.direction==="debit"?-1:1)*Number(a.amount))+' · '+esc(a.status)+'</p>').join(""):'<div class="wh-empty">Your account activity will appear here.</div>';}catch(e){$("#whStats").textContent=e.message;}}
function levelBadge(level){const name=String(level||"Starter"),key=name.toLowerCase(),icons={starter:"🌱",bronze:"🥉",silver:"🥈",gold:"🥇",elite:"💎"};return '<span class="wh-level-badge '+(icons[key]?key:"starter")+'">'+(icons[key]||"🏅")+' '+esc(name)+(key==="elite"?" · PREMIUM":"")+'</span>';}
function renderWalletMembership(m){const host=$("#whWalletMembership");if(!host)return;const level=m||{},earned=Number(level.lifetimeEarned||0),min=Number(level.minimumWithdrawal||1300),progress=Math.min(100,Math.max(0,Number(level.progressPercent||0))),target=level.nextTarget?Number(level.nextTarget):null;host.innerHTML='<div class="wh-wallet-membership"><div class="wh-header-membership-main">'+levelBadge(level.level||"Starter")+'<div class="wh-header-membership-meta"><span>Min. withdrawal <b>'+cash(min)+'</b></span>'+(target?'<span>Next: '+esc(level.nextLevel||"next level")+'</span>':'<span>Top membership level</span>')+'</div></div><div style="display:grid;gap:4px;justify-items:end"><strong style="font-size:12px;color:#f4f7fb">'+cash(earned)+'</strong><div class="wh-header-progress" role="progressbar" aria-label="Progress to next membership level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progress+'"><span style="width:'+progress+'%"></span></div><small style="font-size:9px;color:#aebed0">'+(target?progress.toFixed(0)+'% to next':'MAX LEVEL')+'</small></div></div>';}

function loadMembershipRules(){const host=$("#whMembershipRules");if(!host||host.dataset.loaded)return;host.dataset.loaded="1";api("/api/me").then(d=>{const m=d.user?.membership||{},levels=m.levels||[{name:"Starter",lifetimeTarget:0,minimumWithdrawal:1300},{name:"Bronze",lifetimeTarget:3000,minimumWithdrawal:800},{name:"Silver",lifetimeTarget:12000,minimumWithdrawal:500},{name:"Gold",lifetimeTarget:20000,minimumWithdrawal:300},{name:"Elite",lifetimeTarget:50000,minimumWithdrawal:50}];const current=m.level||"Starter";host.innerHTML=levels.map(v=>'<article class="wh-rule-tier '+(v.name===current?"current":"")+'">'+levelBadge(v.name)+(v.name===current?'<span class="wh-pill">YOUR CURRENT LEVEL</span>':'')+'<strong>'+(Number(v.lifetimeTarget)===0?"Starting level":cash(v.lifetimeTarget)+" lifetime rewards")+'</strong><small>Minimum withdrawal</small><strong>'+cash(v.minimumWithdrawal)+'</strong></article>').join("");}).catch(()=>{host.dataset.loaded="";host.innerHTML='<div class="wh-empty">Membership rules could not load. Please try again.</div>';});}
function renderMemberChart(rows){const el=$("#whTrend");if(!el)return;const items=rows.slice(0,6).reverse();if(!items.length){el.innerHTML="<div class=wh-empty>No recent transactions to chart.</div>";return;}const vals=items.map(x=>Number(x.amount||0)*(x.direction==="debit"?-1:1));const max=Math.max(1,...vals.map(Math.abs));const w=640,h=150,base=72,gap=18,bw=Math.min(54,(w-40)/items.length-gap);let x=28;const bars=items.map((it,i)=>{const v=vals[i],height=Math.max(3,Math.abs(v)/max*54),y=v>=0?base-height:base;const rect="<rect x=\""+x+"\" y=\""+y+"\" width=\""+bw+"\" height=\""+height+"\" rx=\"5\" fill=\""+(v>=0?"#d7ad68":"#6f91b8")+"\"/>";const label="<text x=\""+(x+bw/2)+"\" y=\"139\" text-anchor=\"middle\" fill=\"#91a6bd\" font-size=\"10\">"+esc(new Date(it.created_at).toLocaleDateString("en-KE",{day:"2-digit",month:"short"}))+"</text>";x+=bw+gap;return rect+label;}).join("");el.innerHTML="<div class=wh-chart-head><span>Credits and debits</span><span>Last "+items.length+" transactions</span></div><svg viewBox=\"0 0 "+w+" "+h+"\" role=\"img\" aria-label=\"Recent wallet transactions chart\"><line x1=\"12\" y1=\""+base+"\" x2=\""+(w-12)+"\" y2=\""+base+"\" stroke=\"#344a63\"/>"+bars+"</svg><div class=wh-chart-legend><span><i class=credit></i>Credit</span><span><i class=debit></i>Debit</span></div>";}
async function loadUpdates(){try{const [n,a]=await Promise.all([api("/api/my/notifications"),api("/api/my/announcements")]);const unread=n.notifications.filter(x=>!x.read_at).length;const count=$("#whUnreadCount");if(count){count.textContent=unread?String(unread):"";count.hidden=!unread;}$("#whNotifications").innerHTML=n.notifications.length?n.notifications.map(x=>'<article class="wh-card"><div class="wh-row"><b>'+esc(x.title)+'</b><span class="wh-pill">'+(x.read_at?"Read":"New")+'</span></div><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small>'+(x.read_at?"":' <button class="wh-action wh-secondary" data-read="'+x.id+'">Mark read</button>')+'</article>').join(""):'<div class="wh-empty">No notifications yet.</div>';$("#whNotifications").querySelectorAll("[data-read]").forEach(b=>b.onclick=async()=>{await api("/api/my/notifications/"+b.dataset.read+"/read",{method:"POST",body:"{}"});loadUpdates();});$("#whAnnouncements").innerHTML=a.announcements.length?a.announcements.map(x=>'<article class="wh-card"><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p><small class="wh-muted">'+esc(x.created_at)+'</small></article>').join(""):'<div class="wh-empty">There are no announcements at the moment.</div>';}catch(e){$("#whNotifications").textContent=e.message;}}
async function loadProfile(){try{const [p,r]=await Promise.all([api("/api/my/profile"),api("/api/my/referrals")]);const x=p.profile;$("#whProfile").innerHTML='<form id="whProfileForm" class="wh-form"><label>Full name<input name="name" value="'+esc(x.full_name)+'" required minlength="2" maxlength="80"></label><label>Email<input value="'+esc(x.email||"")+'" disabled></label><label>Phone<input value="'+esc(x.phone||"")+'" disabled></label><label>Member since<input value="'+esc(new Date(x.created_at).toLocaleDateString())+'" disabled></label><p class="wh-muted">Contact details are read-only until verification and secure change flows are available.</p><button>Save profile</button><p id="whProfileMsg" class="wh-muted"></p></form>';$("#whProfileForm").onsubmit=async e=>{e.preventDefault();try{const d=await api("/api/my/profile",{method:"PATCH",body:JSON.stringify({name:new FormData(e.target).get("name")})});$("#whProfileMsg").textContent=d.message;}catch(err){$("#whProfileMsg").textContent=err.message;}};$("#whReferral").innerHTML='<p>Your referral code</p><strong style="font-size:22px">'+esc(r.code||"Not available")+'</strong><p class="wh-muted">'+esc(r.notice)+'</p><button class="wh-action wh-secondary" id="whCopyRef">Copy referral code</button><div id="whRefList"></div>';$("#whCopyRef").onclick=()=>navigator.clipboard?.writeText(r.code||"");$("#whRefList").innerHTML=r.referrals.length?r.referrals.map(x=>'<p>'+esc(x.member_name)+' · '+esc(x.status)+'</p>').join(""):'<p class="wh-muted">No referred members recorded yet.</p>';}catch(e){$("#whProfile").textContent=e.message;}}
async function changePassword(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/my/password",{method:"POST",body:JSON.stringify(f)});$("#whPasswordMsg").textContent=d.message;e.target.reset();}catch(err){$("#whPasswordMsg").textContent=err.message;}}
async function createTicket(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/my/tickets",{method:"POST",body:JSON.stringify(f)});$("#whTicketMsg").textContent=d.message;e.target.reset();loadTickets();}catch(err){$("#whTicketMsg").textContent=err.message;}}
async function loadTickets(){try{const d=await api("/api/my/tickets");$("#whTickets").innerHTML=d.tickets.length?d.tickets.map(t=>'<article class="wh-card"><div class="wh-row"><b>'+esc(t.subject)+'</b><span class="wh-pill">'+esc(t.status.replace("_"," ")) +'</span></div><p class="wh-muted">'+esc(t.category)+' · Updated '+esc(new Date(t.updated_at).toLocaleString("en-KE"))+'</p><button class="wh-action wh-secondary" type="button" data-ticket="'+esc(t.id)+'">View conversation</button></article>').join(""):'<div class="wh-empty">You have not opened a support ticket.</div>';$("#whTickets").querySelectorAll("[data-ticket]").forEach(b=>b.addEventListener("click",()=>viewTicket(b.dataset.ticket)));}catch(e){$("#whTickets").textContent=e.message;}}
async function viewTicket(id){const host=$("#whTickets");host.innerHTML='<div class="wh-empty">Loading conversation…</div>';try{const d=await api("/api/my/tickets/"+encodeURIComponent(id));host.innerHTML='<div class="wh-card"><div class="wh-row"><div><b>'+esc(d.ticket.subject)+'</b><p class="wh-muted">'+esc(d.ticket.status.replace("_"," ")) +'</p></div><button class="wh-action wh-secondary" type="button" id="whTicketBack">Back to tickets</button></div>'+d.messages.map(m=>'<article class="wh-card"><div class="wh-row"><b>'+esc(m.sender)+'</b><small class="wh-muted">'+esc(new Date(m.created_at).toLocaleString("en-KE"))+'</small></div><p>'+esc(m.message).replace(/\\n/g,"<br>") +'</p></article>').join("")+'</div>';$("#whTicketBack").onclick=loadTickets;}catch(e){host.innerHTML='<div class="wh-empty">'+esc(e.message)+'</div><button class="wh-action wh-secondary" id="whTicketBack">Back</button>';$("#whTicketBack").onclick=loadTickets;}}
async function downloadStatement(){try{const d=await api("/api/my/statements");const rows=[["Date","Type","Direction","Amount KES","Bucket","Status","Reference","Description","Balance after"],...d.transactions.map(x=>[x.created_at,x.transaction_type,x.direction,x.amount,x.bucket,x.status,x.reference,x.description,x.balance_after])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");const blob=new Blob([csv],{type:"text/csv"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="workhub-account-statement.csv";a.click();URL.revokeObjectURL(url);}catch(e){alert(e.message);}}
window.addEventListener("workhub:workspace-ready",()=>{
 const area=$("#memberArea");
 if(area&&!area.classList.contains("hidden")){
  document.body.classList.add("wh-authenticated");
  mount();
  show("overview");
  api("/api/me").then(d=>{renderWalletMembership(d.user?.membership||{});const g=$("#whGreeting");if(g)g.textContent="Welcome, "+(d.user?.name||"member");}).catch(()=>{});
 }
});
if(token&&typeof window.loadWorkspace==="function"){
 window.loadWorkspace().then(()=>{
  const area=$("#memberArea");
  if(area&&!area.classList.contains("hidden"))window.dispatchEvent(new Event("workhub:workspace-ready"));
 }).catch(()=>{});
}
})();