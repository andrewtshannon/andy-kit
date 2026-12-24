/*DB:v1 start. The one database helper for every CRM page: D1 podvc through the Cloudflare connector's execute tool (Andy 20 Dec 2026: "one source"; pages can't fetch a Worker, so the connector is the only route). Change it once in andy-kit (db.js), then sync every page that carries it (Firms, Outreach, Sequences, Inbox, Intros, Sweeps, Home).
Use: kitDB.setup({mcp:()=>mcp}) once (a getter, since the connector loads later).
 kitDB.q(sql,params) -> rows of the first statement (reads; 30s time limit).
 kitDB.batch([[sql,params],...],kind) -> rows per statement. One D1 batch = one transaction: all saved or none (15s time limit). One call however many statements, so a save is one round trip (about 0.8s) instead of one per statement.
 kitDB.GUARD goes right after a guarded UPDATE (... WHERE id=? AND COALESCE(col,'')=<value the page showed>): if that UPDATE changed nothing, GUARD fails on purpose and D1 undoes the whole batch, so two tabs or chats never overwrite each other unseen.
 kitDB.log(who,entity,id,field,old,new,why) -> a changes row as a batch statement, written only if the firm or person exists.
 Errors have a short plain message (shown to Andy as is), e.detail = the raw answer, and e.timeout=1 (no answer in time: the save may still land, re-read before saying it failed) or e.conflict=1 (a GUARD fired: nothing was saved).
 kitDB.withT(promise,ms) rejects with e.timeout after ms. kitDB.stats = the last 200 calls {k,n,ms,ok,at}; kitDB.onStat(fn) hears each one.
 kitDB.pref: the page_prefs table (one JSON value per key; view settings, sync progress, hand-offs between pages), the one copy of its SQL (Andy 20 Dec 2026: eight copies on three pages). get(k) -> value or null; read(k) -> {v,age} (age in seconds by the database's clock, so a fast device clock can't make it look old) or null; set(k,v) saves; st(k,v) is the same save as a batch statement; del(k).
  Hand-off between pages: send(k,o) saves o with at=now; take(k,since,win) returns it once, only to a page loaded after the send (since = that page's load time, win = how old it may be, default 30s), and clears it.
 kitDB.firmUrl({id,pid,n}) -> the link that opens one firm on Firms (Andy 22 Dec 2026: Firms showed the last firm viewed for 2-3s until the hand-off came back). The firm travels in the address (#firm-<id>-<person id>, or #name-<firm name> when the page has no id), so Firms knows it before its first draw. Pages still send the open_firm hand-off on click, for places where the address isn't passed on (eg beside a chat).
 kitDB.outbox: the one copy of the outbox client (Andy 20-21 Dec 2026: every email a page sends goes through the podvc.com Worker, which threads replies for the recipient and shares the playbook sender's spacing, checks and kill switch; spec PodVC doc claude/playbook-sender.md). on() -> true when page_prefs 'outbox' is {on:true}. send({to:[],cc:[],subject,body,replyThreadId,src}) writes one row (dedupe = hash of to, cc, subject, body and thread, so a second click or retry never makes a second email; a held row re-queues; the same email again over 10 minutes after it was sent is a new send; then pushed to the Worker's queue so it sends in seconds, the 1-minute run as backstop) and waits for the Worker: 'sent' returns {id,threadId,viewUrl} like Gmail; 'held' or 'failed' throws the reason; still queued after 8 minutes throws with e.queued=1 (it still goes out; don't send again). input.onRow(dd) hears the row's key once it is written; find(input,dd) -> {dd,state} of a row already there, wait(dd) waits for it (a page that reloaded mid-send, 24 Dec 2026). body is plain text, [words](https://..) for links.
 kitDB.errText(e,what) -> the one wording for a failed save, shown to Andy as is (Andy 21 Dec 2026: Firms, Home and Outreach each worded it their own way): a GUARD conflict -> "Changed elsewhere: reload to see it"; no answer in time -> "No answer in time: reload to check before trying again"; else "Couldn't save: <reason>". what (optional) replaces "save", eg "undo".
 kitDB.checks({force}) -> Map of D1 person_checks rows (every column) by lowercase key, kept 2 minutes (Outreach send gate, Sweeps; one query, one copy).
 kitDB.lists: the pipeline stages and segments, names and order (D1 crm_lists; Andy 23 Dec 2026: edited on Firms, Settings > Stages and segments). A stage's key is the text saved in firms.stage and never changes, so code that looks for a stage uses the key; every page SHOWS name("stage",key). A segment's key is its name (a rename updates the firms). Each belongs to one pipeline, crm_lists.pipe = firms.kind: LP, PM or Friend (Andy 23 Dec 2026). keys(kind,pipe?) -> keys in Andy's order, of one pipeline when given; pipe(kind,key) -> its pipeline; rank(kind,key) -> its place (unlisted last); load() reads it (a copy in this browser shows first); on(fn) runs after a load that changed something.
 No setup needed: with no kitDB.setup and no page global mcp, the block asks claude.use("mcp") itself (once, 6s limit).
 Params: null and undefined stay NULL; everything else is sent as text (as the Cloudflare API expects).*/
(function(){
 const CFA="b33a83bc90e96f89cacaf79cd5031edd",CFD="57c46aad-85e3-4a5f-8096-d7c83566f6e5",PATH="/accounts/"+CFA+"/d1/database/"+CFD+"/query",QPATH="/accounts/"+CFA+"/queues/182e7f88c32d419c9d06f41e56f883f2/messages";
 let X={};const stats=[],subs=[];
 const withT=(p,ms)=>{let t;return Promise.race([p,new Promise((_,j)=>{t=setTimeout(()=>j(Object.assign(new Error("no answer from the database in "+Math.round(ms/1000)+"s"),{timeout:1})),ms)})]).finally(()=>clearTimeout(t))};
 const stat=(k,n,ms,ok)=>{stats.push({k,n,ms:Math.round(ms),ok,at:Date.now()});if(stats.length>200)stats.shift();subs.forEach(f=>{try{f(stats)}catch(e){}})};
 const pageMcp=()=>{try{return typeof mcp!=="undefined"?mcp:null}catch(e){return null}};
 let auto=null;const own=()=>auto||(auto=(window.claude&&window.claude.use?withT(window.claude.use("mcp"),6000):Promise.resolve(null)).catch(()=>null));
 const P=a=>(a||[]).map(v=>v==null?null:String(v));
 const parse=r=>{let p=r&&r.payload;if(!p&&r&&r.content)p=(r.content.find(x=>x.type==="text")||{}).text;if(typeof p==="string"){try{p=JSON.parse(p)}catch(e){p=null}}if(p&&!Array.isArray(p)&&Array.isArray(p.result))p=p.result;return p};
 const conflict=()=>Object.assign(new Error("it changed elsewhere first, nothing saved"),{conflict:1});
 async function call(body,ms,k,n,exact){
  const m=(X.mcp&&X.mcp())||pageMcp()||await own();if(!m)throw new Error("The database isn't connected");
  const code="async () => { const r = await cloudflare.request({method:\"POST\", path:\""+PATH+"\", body:"+JSON.stringify(body)+"}); return r.result; }";
  const t0=performance.now();let r;
  try{r=await withT(m.callTool("Cloudflare","execute",{account_id:CFA,code,truncate:false}),ms)}
  catch(e){stat(k,n,performance.now()-t0,0);if(!e.timeout&&/integer overflow/i.test(String(e&&e.message)))throw conflict();throw e}
  const p=parse(r);
  if(!Array.isArray(p)||!p.length||(exact&&p.length!==n)||p.some(x=>!x||x.success===false)){stat(k,n,performance.now()-t0,0);const msg=JSON.stringify((r&&r.payload)||"").slice(0,400);if(/integer overflow/i.test(msg))throw conflict();throw Object.assign(new Error("the database didn't take it"),{detail:msg})}
  stat(k,n,performance.now()-t0,1);return p.map(x=>x.results||[]);
 }
 window.kitDB={
  setup(o){X=Object.assign({},X,o||{})},
  async q(sql,params){return (await call({sql,params:P(params)},30000,"call",1,false))[0]},
  batch(st,k){st=(st||[]).filter(Boolean);if(!st.length)return Promise.resolve([]);return call({batch:st.map(([sql,params])=>({sql,params:P(params)}))},15000,k||"save",st.length,true)},
  GUARD:["SELECT abs(CASE WHEN changes()=0 THEN -9223372036854775808 ELSE 1 END) ok",[]],
  log:(who,entity,id,field,old,nw,why)=>["INSERT INTO changes (at,who,entity,entity_id,field,old,new,why) SELECT datetime('now'),?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM "+(entity==="person"?"people":"firms")+" WHERE id=?)",[who,entity,id,field,old==null?null:String(old),nw==null?null:String(nw),why,id]],
  withT,stats,onStat(f){subs.push(f)},
  errText(e,what){return e&&e.conflict?"Changed elsewhere: reload to see it":e&&e.timeout?"No answer in time: reload to check before trying again":"Couldn't "+(what||"save")+": "+String((e&&e.message)||e||"no answer")},
  async checks(o){if(CK&&!(o&&o.force)&&Date.now()-CK.at<12e4)return CK.m;const rs=await kitDB.q("SELECT * FROM person_checks",[]);const m=new Map();(rs||[]).forEach(x=>m.set(String(x.key||"").toLowerCase(),x));CK={m,at:Date.now()};return m}
 };
 let CK=null;
 const UP="INSERT INTO page_prefs (key,json,at) VALUES (?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET json=excluded.json,at=excluded.at";
 const J=s=>{try{return JSON.parse(s==null?"null":s)}catch(e){return null}};
 kitDB.pref={
  async read(k){const r=await kitDB.q("SELECT json,(strftime('%s','now')-strftime('%s',at)) age FROM page_prefs WHERE key=?",[k]);return r&&r[0]?{v:J(r[0].json),age:r[0].age==null?null:+r[0].age}:null},
  async get(k){const r=await kitDB.pref.read(k);return r?r.v:null},
  sel:k=>["SELECT json FROM page_prefs WHERE key=?",[k]],   /* one read to put in a batch */
  st:(k,v)=>[UP,[k,JSON.stringify(v==null?null:v)]],
  set(k,v){return kitDB.q(UP,[k,JSON.stringify(v==null?null:v)])},
  del(k){return kitDB.q("DELETE FROM page_prefs WHERE key=?",[k])},
  send(k,o){return kitDB.pref.set(k,Object.assign({},o,{at:Date.now()}))},
  async take(k,since,win){const o=await kitDB.pref.get(k);if(!o||!(o.at<=since+2000&&since-o.at<(win||3e4)))return null;await kitDB.pref.del(k);return o}
 };
 {const LK="kit:lists2",none=()=>({stage:[],segment:[]}),subs=[];let D=none();try{D=Object.assign(none(),JSON.parse(localStorage.getItem(LK)||"{}"))}catch(e){}
  kitDB.lists={
   get data(){return D},on(f){subs.push(f)},
   keys:(k,p)=>(D[k]||[]).filter(x=>!p||(x[2]||"LP")===p).map(x=>x[0]),
   pipe:(k,key)=>{const x=(D[k]||[]).find(x=>x[0]===key);return x?x[2]||"LP":""},
   name:(k,key)=>{const x=(D[k]||[]).find(x=>x[0]===key);return x?x[1]:String(key||"")},
   rank:(k,key)=>{const i=(D[k]||[]).findIndex(x=>x[0]===key);return i<0?999:i},
   async load(){const r=await kitDB.q("SELECT kind,key,label,pipe FROM crm_lists WHERE archived_at IS NULL ORDER BY kind,CASE pipe WHEN 'LP' THEN 1 WHEN 'PM' THEN 2 ELSE 3 END,pos,label",[]);if(!r||!r.length)return D;const n=none();r.forEach(x=>(n[x.kind]||(n[x.kind]=[])).push([x.key,x.label,x.pipe||"LP"]));
    const j=JSON.stringify(n),was=JSON.stringify(D);try{localStorage.setItem(LK,j)}catch(e){}if(j!==was){D=n;subs.forEach(f=>{try{f(D)}catch(e){}})}return D}
  }}
 kitDB.firmUrl=o=>{o=o||{};const id=x=>String(x||'').replace(/^[fp]_/,'').replace(/[^0-9A-Za-z]/g,''),f=id(o.id),p=id(o.pid),n=String(o.n||'').toLowerCase().replace(/\(.*?\)/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return 'https://claude.ai/artifact/KMcDTRMx5RT8ddCNv6GpZF'+(f?'#firm-'+f+(p?'-'+p:''):n?'#name-'+n:'')};
 const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 kitDB.outbox={
  async on(){try{const r=await kitDB.q("SELECT json FROM page_prefs WHERE key='outbox'",[]);return !!(r&&r[0]&&J(r[0].json)&&J(r[0].json).on)}catch(e){return false}},
  sum:input=>sha([(input.to||[]).join(', '),(input.cc||[]).join(', '),input.subject||'',input.body||'',input.replyThreadId||''].concat(input.attach?[input.attach]:[]).join('\n')),
  async find(input,dd){dd=dd||await kitDB.outbox.sum(input);const r=(await kitDB.q("SELECT state FROM outbox WHERE dedupe=?",[dd]))[0];return r?{dd,state:r.state}:null},
  async wait(dd){const t0=Date.now();
   while(Date.now()-t0<8*60e3){const r=(await kitDB.q("SELECT state,why,gmail_id,thread_id FROM outbox WHERE dedupe=?",[dd]))[0];
    if(r&&r.state==='sent')return {id:r.gmail_id,threadId:r.thread_id,viewUrl:r.thread_id?"https://mail.google.com/mail/?authuser=andrewtshannon@gmail.com#all/"+r.thread_id:""};
    if(r&&(r.state==='held'||r.state==='failed'))throw new Error((r.state==='held'?'Held by the sender: ':'Send failed: ')+(r.why||r.state));
    await new Promise(z=>setTimeout(z,1500))}
   throw Object.assign(new Error("Queued in the outbox, not sent yet: it goes out on its own within a few minutes, so don't send again"),{queued:1})},
  async send(input){
   const to=(input.to||[]).join(', '),cc=(input.cc||[]).join(', '),th=input.replyThreadId||'';
   const at=input.attach||null; // a deck slug (eg 'deck'): the Worker attaches the live deck PDF (Andy 22 Dec 2026)
   let dd=await kitDB.outbox.sum(input);
   /* The same email again more than 10 minutes after it went out is a deliberate resend, not a double click: it gets its own row (it would otherwise return the old row's 'sent' without sending; CRM code check 21 Dec 2026) */
   const pr=(await kitDB.q("SELECT state,(strftime('%s','now')-strftime('%s',COALESCE(sent_at,created_at))) age FROM outbox WHERE dedupe=?",[dd]))[0];
   if(pr&&pr.state==='sent'&&+pr.age>600)dd=await sha(dd+'\n'+Date.now());
   await kitDB.batch([["INSERT OR IGNORE INTO outbox (dedupe, src, to_email, cc, subject, body, reply_thread_id, state, created_by, created_at, attach) VALUES (?,?,?,?,?,?,?,'queued','page',datetime('now'),?)",[dd,input.src||'page',to,cc,input.subject||'',input.body||'',th||null,at]],
    ["UPDATE outbox SET state='queued', why=NULL WHERE dedupe=? AND state='held'",[dd]]],"outbox");if(input.onRow)input.onRow(dd);
   /* Push (Andy 21 Dec 2026: sends in seconds, not on the next minute): one connector call reads the row's id and puts {outbox_id} on the Cloudflare Queue "outbox-now"; the podvc.com Worker sends it at once. A failed push is only logged: the row stays queued and the Worker's 1-minute run sends it */
   let pushed=false;
   try{const m=(X.mcp&&X.mcp())||pageMcp()||await own();
    const code="async () => { const r = await cloudflare.request({method:\"POST\", path:\""+PATH+"\", body:"+JSON.stringify({sql:"SELECT id FROM outbox WHERE dedupe=? AND state='queued'",params:[dd]})+"}); const id = r.result[0].results[0] && r.result[0].results[0].id; if (!id) return 0; await cloudflare.request({method:\"POST\", path:\""+QPATH+"\", body:{body:{outbox_id:id}}}); return id; }";
    const t1=performance.now(),r=await withT(m.callTool("Cloudflare","execute",{account_id:CFA,code,truncate:false}),15000);stat("push",1,performance.now()-t1,1);pushed=!!+parse(r)}
   catch(e){console.warn("Outbox push failed, the 1-minute run will send it:",e&&e.message)}
   kitDB.outbox.pushed=pushed;
   return kitDB.outbox.wait(dd)}
 };
})();
/*DB:end*/
