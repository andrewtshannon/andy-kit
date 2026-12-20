/*DB:v1 start. The one database helper for every CRM page: D1 podvc through the Cloudflare connector's execute tool (Andy 20 Dec 2026: "one source"; pages can't fetch a Worker, so the connector is the only route). Change it once in andy-kit (db.js), then sync every page that carries it (Firms, Outreach, Sequences, Inbox, Intros, Sweeps, Home).
Use: kitDB.setup({mcp:()=>mcp}) once (a getter, since the connector loads later).
 kitDB.q(sql,params) -> rows of the first statement (reads; 30s time limit).
 kitDB.batch([[sql,params],...],kind) -> rows per statement. One D1 batch = one transaction: all saved or none (15s time limit). One call however many statements, so a save is one round trip (about 0.8s) instead of one per statement.
 kitDB.GUARD goes right after a guarded UPDATE (... WHERE id=? AND COALESCE(col,'')=<value the page showed>): if that UPDATE changed nothing, GUARD fails on purpose and D1 undoes the whole batch, so two tabs or chats never overwrite each other unseen.
 kitDB.log(who,entity,id,field,old,new,why) -> a changes row as a batch statement, written only if the firm or person exists.
 Errors have a short plain message (shown to Andy as is), e.detail = the raw answer, and e.timeout=1 (no answer in time: the save may still land, re-read before saying it failed) or e.conflict=1 (a GUARD fired: nothing was saved).
 kitDB.withT(promise,ms) rejects with e.timeout after ms. kitDB.stats = the last 200 calls {k,n,ms,ok,at}; kitDB.onStat(fn) hears each one.
 Params: null and undefined stay NULL; everything else is sent as text (as the Cloudflare API expects).*/
(function(){
 const CFA="b33a83bc90e96f89cacaf79cd5031edd",CFD="57c46aad-85e3-4a5f-8096-d7c83566f6e5",PATH="/accounts/"+CFA+"/d1/database/"+CFD+"/query";
 let X={};const stats=[],subs=[];
 const withT=(p,ms)=>{let t;return Promise.race([p,new Promise((_,j)=>{t=setTimeout(()=>j(Object.assign(new Error("no answer from the database in "+Math.round(ms/1000)+"s"),{timeout:1})),ms)})]).finally(()=>clearTimeout(t))};
 const stat=(k,n,ms,ok)=>{stats.push({k,n,ms:Math.round(ms),ok,at:Date.now()});if(stats.length>200)stats.shift();subs.forEach(f=>{try{f(stats)}catch(e){}})};
 const P=a=>(a||[]).map(v=>v==null?null:String(v));
 const parse=r=>{let p=r&&r.payload;if(!p&&r&&r.content)p=(r.content.find(x=>x.type==="text")||{}).text;if(typeof p==="string"){try{p=JSON.parse(p)}catch(e){p=null}}if(p&&!Array.isArray(p)&&Array.isArray(p.result))p=p.result;return p};
 const conflict=()=>Object.assign(new Error("it changed elsewhere first, nothing saved"),{conflict:1});
 async function call(body,ms,k,n,exact){
  const m=X.mcp&&X.mcp();if(!m)throw new Error("The database isn't connected");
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
  withT,stats,onStat(f){subs.push(f)}
 };
})();
/*DB:end*/
