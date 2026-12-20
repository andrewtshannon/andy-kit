/*RTSYNC:v1 start. Gmail sync status on every CRM page that shows replies (Firms, Outreach; Andy 20 Dec 2026: replies must reach the CRM within about a minute, and the copied pill needed two fixes). Gmail -> Apps Script "PodVC Gmail sync" (every minute) -> Worker podvc-gmail-sync -> D1 (touches, rt_events, reminders, enrolments; heartbeat page_prefs 'gmail-rt'). Change it once in andy-kit (rtsync.js), then sync every page.
Use: kitRT.start({host:"<id of the header row>",after:async()=>{...}}) once. It adds a "Gmail sync" line to the Settings menu (#setm, "Last synced 22:03") and a red "Gmail sync stale" pill in the header row when the last sync is over 10 minutes old, checks 3s after load, then every minute while the page is visible and on return to it; after (optional) runs after each check (eg a page refreshing its own data); card updates from rt_events are made by the Worker in D1. Needs DB:v1 (kitDB.pref).
 Age comes from the database's clock: a device clock that runs fast showed 'stale' on a 1-minute-old sync. The time since the last good reading counts for 2 minutes at most, so a status read that fails or waits (eg behind another tool's prompt) never shows 'stale' on a working sync (Andy 20 Dec 2026, 21:24). The pill hides with style.display, since .badge sets display and overrides the hidden attribute (Andy 20 Dec 2026, 22:03).*/
(function(){
 const RT={at:null,age:null,got:0,loaded:false},O={host:"bar",after:null},STALE=6e5;
 const tm=iso=>{const d=new Date(iso),t=d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});return (Date.now()-d<864e5&&d.getDate()===new Date().getDate())?t:d.getDate()+" "+d.toLocaleString("en-GB",{month:"short"})+" "+t;};
 function ui(){
  const d=document,m=d.getElementById("setm");
  if(m&&!d.getElementById("rtsw")){const w=d.createElement("div");w.id="rtsw";w.innerHTML='<div class="kh-sh">Gmail sync</div><div id="rts" style="padding:0 var(--s2) var(--s1);font-size:var(--min-fs);color:var(--mut)">Checking…</div>';m.appendChild(w);}
  let p=d.getElementById("rtpill");
  if(!p){const h=d.getElementById(O.host);if(h){p=d.createElement("span");p.id="rtpill";p.className="badge";p.style.color="var(--err)";h.appendChild(p);}}
  const age=RT.age!=null?RT.age*1e3+Math.min(Date.now()-RT.got,12e4):Infinity,stale=age>STALE,t=RT.at?tm(RT.at):"never";
  const s=d.getElementById("rts");if(s){s.textContent=RT.loaded?"Last synced "+t+(stale?" (over 10 min ago)":""):"Checking…";s.style.color=stale&&RT.loaded?"var(--err)":"var(--mut)";}
  if(p){const show=RT.loaded&&stale;p.hidden=!show;p.style.display=show?"":"none";p.textContent="Gmail sync stale · "+t;p.title="Replies may be missing from the CRM. Last Gmail sync: "+(RT.at||"never")+". The Apps Script \"PodVC Gmail sync\" in Andy's Google account runs every minute.";}
 }
 async function status(){try{const r=await kitDB.pref.read("gmail-rt"),j=(r&&r.v)||{};RT.at=j.at||null;RT.age=r&&r.age!=null?r.age:null;RT.got=Date.now();RT.loaded=true;}catch(e){}ui();}
 async function tick(){if(document.visibilityState==="hidden"&&RT.loaded)return;await status();if(O.after){try{await O.after();}catch(e){}}}
 let on=false;
 window.kitRT={RT,status,ui,start(o){Object.assign(O,o||{});if(on)return;on=true;setTimeout(tick,3000);setInterval(tick,6e4);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")tick();});}};
})();
/*RTSYNC:end*/
