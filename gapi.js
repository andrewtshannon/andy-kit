/*GAPI:v1 start. The one way CRM pages call Gmail, Google Calendar, Google Docs and other connector tools (Andy 20 Dec 2026: code ready to move off claude.ai with nothing changed on screen). Change it once in andy-kit (gapi.js), then sync every page that carries it (Inbox, Firms, Home, Outreach). Moving the pages to their own site later means rewriting this block only.
Use: kitG.call(server,tool,args[,opts]) -> the same answer mcp.callTool gives. It uses the page's own global mcp, or kitG.setup({mcp:()=>x}) to point it elsewhere.
 Reads (search, get, list, read) get a time limit (45s; opts.ms to change), so a slow Google never leaves a page waiting forever: e.timeout=1, message "no answer from <server> in 45s".
 Writes (send, create, delete, label, trash and the rest) have no time limit, so a slow send is never reported as failed and sent again.
 Errors keep their own message. kitG.stats = the last 200 calls {s,t,ms,ok,at}.
 kitG.doc(id,{ms,min,ttl}) -> a Google Doc as plain text (Markdown links, "## " headings, table rows as "a | b"), the one Doc reader for every page (Messaging Templates, Writing Guide, Comms Guide; Andy 20 Dec 2026: four copies drifted). Kept in memory for ttl (default 10 min), one read at a time per Doc, and after a failure it waits 60s before asking Google again (that wait throws at once). Throws "doc looked empty" when the text is shorter than min. ms = time limit (default 30s).
 kitG.docText(doc) turns a read_doc answer into that text.
 Sender names, one way on every page (Andy 21 Dec 2026: Inbox, Firms and Home each guessed names their own way, so one page showed "(unknown)" where another showed the name). kitG.who(message,email,{guess}) -> "Andy" for Andy's own addresses (kitG.ME); else the display name Gmail gave for that address ("Last, First" turned round, a name that is an email ignored); else one learned from an earlier message (kitG.learn(messages) remembers every display name in them, kitG.names holds them by lowercase email); else, unless guess:false, a name from the address ("john.smith@x" -> "John Smith"). Returns "" when nothing fits.
 Names are shared between pages (Andy 21 Dec 2026: Home showed "Sorr" where Inbox showed "Sian Orr", since Gmail search gives no display names): every name learned is saved to D1 page_prefs 'gmail-names' (3s after the last one, merged with what is there), and kitG.namesLoad() fills kitG.names from it (one read per page load, started when the block loads; await it before a first render that shows names; fires window event 'kit-names').
 kitG.mail(kind,threadId): kind "arch" (out of the Inbox), "unarch" (back to the Inbox), "del" (to Trash), "undel" (out of Trash); the one copy of these Gmail calls for Home and Inbox, so Undo always reverses exactly what was done.
 kitG.mailDone(kind,who) -> the one "Archived: <who> / Moved to Trash: <who>" line with its Undo button (data-undo=kind) for a row just archived or trashed; kitG.UNDO_FAIL is the one wording when Undo fails.
 kitG.watch(server,tool,args,handler,opts) -> unsubscribe: a live read that refreshes itself (the connector's watchTool); with no connector it calls handler({type:"error"}) once. kitG.invalidate(server,tool) asks that read to refresh now (Andy 21 Dec 2026: Home and Inbox called the connector's watch and refresh directly, outside this block).
 No setup needed: with no kitG.setup and no page global mcp, the block asks claude.use("mcp") itself (once, 6s limit).*/
(function(){
 let X={};const stats=[],docs={},names={},fresh={},NK="gmail-names";let saveT=0,loadP=null;
 /* browser copy of the names (Andy 22 Dec 2026: Home showed short names for a few seconds until the database copy came back) */
 const LK="kit_gmail_names",keep=()=>{try{localStorage.setItem(LK,JSON.stringify(names))}catch(e){}};
 try{const v=JSON.parse(localStorage.getItem(LK)||"null");if(v&&typeof v==="object")Object.assign(names,v)}catch(e){}
 const saveNames=async()=>{const add=Object.assign({},fresh);if(!Object.keys(add).length||!window.kitDB||!kitDB.pref)return;try{const v=(await kitDB.pref.get(NK))||{};Object.assign(v,add);await kitDB.pref.set(NK,v);Object.keys(add).forEach(k=>{if(fresh[k]===add[k])delete fresh[k]})}catch(e){}};
 const ME=["andrewtshannon@gmail.com","atshannon1@gmail.com","andy@podvc.com"];
 const turn=n=>{n=String(n||"").trim();let m=n.match(/^(.+?),\s*(.+?)\s*\((.+)\)$/);if(m)return (m[3]+" "+m[1]).trim();m=n.match(/^([^,@]+),\s*([^,@]+)$/);return m?(m[2]+" "+m[1]).trim():n};
 const READ=/^(search_|get_|list_|read_)/;
 const pageMcp=()=>{try{return typeof mcp!=="undefined"?mcp:null}catch(e){return null}};
 let auto=null;const own=()=>auto||(auto=(window.claude&&window.claude.use?withT(window.claude.use("mcp"),6000,"the connector"):Promise.resolve(null)).catch(()=>null));
 const getMcp=async()=>(X.mcp?X.mcp():pageMcp())||await own();
 const withT=(p,ms,s)=>{let t;return Promise.race([p,new Promise((_,j)=>{t=setTimeout(()=>j(Object.assign(new Error("no answer from "+s+" in "+Math.round(ms/1000)+"s"),{timeout:1})),ms)})]).finally(()=>clearTimeout(t))};
 let busy=0;const waitQ=[];
 window.kitG={
  setup(o){X=Object.assign({},X,o||{})},
  async call(s,t,args,opts){
   // Reads run 4 at a time across the page (Andy 22 Dec 2026: 25 at once made the connector drop calls); writes never wait
   if(READ.test(t)&&!(opts&&opts.noQueue)){while(busy>=4)await new Promise(z=>waitQ.push(z));busy++;try{return await kitG.call(s,t,args,Object.assign({},opts,{noQueue:1}))}finally{busy--;const n=waitQ.shift();if(n)n()}}
   if(opts&&opts.noQueue){opts=Object.assign({},opts);delete opts.noQueue}
   const m=await getMcp();if(!m)throw new Error(s+" isn't connected");
   const o=Object.assign({},opts||{}),ms=o.ms||(READ.test(t)?45000:0),again=READ.test(t)||o.again;delete o.ms;delete o.again;
   // Reads retry twice on a passing connector hiccup (server_unavailable / upstream_error), 1.5s then 4s apart; writes never retry, so nothing sends or saves twice (Andy 22 Dec 2026: Inbox said "Gmail didn't answer" while Gmail was fine). opts.again:1 lets a write that is harmless twice retry too: archive, trash and their undo (his Archive failed on one blip, 22 Dec 2026)
   for(let a=0;;a++){
    const p=Object.keys(o).length?m.callTool(s,t,args,o):m.callTool(s,t,args);
    const t0=performance.now();let ok=0;
    try{const r=await(ms?withT(p,ms,s):p);ok=1;return r}
    catch(e){const c=e&&e.code;if(again&&a<2&&(c==="server_unavailable"||c==="upstream_error")){await new Promise(z=>setTimeout(z,a?4000:1500));continue}throw e}
    finally{stats.push({s,t,ms:Math.round(performance.now()-t0),ok,try:a,at:Date.now()});if(stats.length>200)stats.shift()}
   }
  },
  docText(doc){
   const out=[],d=(doc&&doc.content)||doc||{};
   const runs=p=>(p.elements||[]).map(e=>{const tr=e.textRun;if(!tr)return "";const u=tr.textStyle&&tr.textStyle.link&&tr.textStyle.link.url,c=tr.content||"";return u&&c.trim()?"["+c.replace(/\n$/,"")+"]("+u+")"+(c.endsWith("\n")?"\n":""):c}).join("");
   const walk=c=>(c||[]).forEach(el=>{
    if(el.paragraph){const st=(el.paragraph.paragraphStyle||{}).namedStyleType||"";out.push((st.startsWith("HEADING")?"## ":"")+runs(el.paragraph))}
    if(el.table)(el.table.tableRows||[]).forEach(r=>out.push((r.tableCells||[]).map(cell=>(cell.content||[]).filter(x=>x.paragraph).map(x=>runs(x.paragraph).trim()).join(" ")).join(" | ")+"\n"))});
   (d.tabs||[]).forEach(t=>walk(t.documentTab&&t.documentTab.body&&t.documentTab.body.content));
   if(!d.tabs&&d.body)walk(d.body.content);
   return out.join("");
  },
  doc(id,o){
   o=o||{};const ttl=o.ttl||6e5,c=docs[id]||(docs[id]={});
   if(c.t&&Date.now()-c.at<ttl)return Promise.resolve(c.t);
   if(c.busy)return c.busy;
   if(c.fail&&Date.now()-c.fail<6e4)return Promise.reject(new Error("Google Docs failed under a minute ago"));
   c.busy=(async()=>{
    try{
     const r=await kitG.call("Google Docs","read_doc",{documentId:id},{ms:o.ms||3e4,cache:{staleTime:ttl,gcTime:ttl*3}});
     let p=r&&r.payload;if(!p&&r&&r.content)p=(r.content.find(x=>x.type==="text")||{}).text;if(typeof p==="string")p=JSON.parse(p);
     const t=kitG.docText(p||{});if(t.length<(o.min||1))throw new Error("doc looked empty");
     c.t=t;c.at=Date.now();c.fail=0;return t;
    }catch(e){c.fail=Date.now();throw e}
    finally{c.busy=null}
   })();
   return c.busy;
  },
  stats,
  ME,names,
  learn(ms){let nu=0;(ms||[]).forEach(m=>((m&&m.addressDisplayNames)||[]).forEach(d=>{const n=String(d.displayName||"").trim(),k=String(d.emailAddress||"").toLowerCase();if(n&&!n.includes("@")&&k&&!ME.includes(k)&&names[k]!==n){names[k]=n;fresh[k]=n;nu=1}}));if(nu){keep();clearTimeout(saveT);saveT=setTimeout(saveNames,3000)}},
  namesLoad(){return loadP||(loadP=(async()=>{try{const v=window.kitDB&&kitDB.pref?await kitDB.pref.get(NK):null;if(v&&typeof v==="object")Object.keys(v).forEach(k=>{if(!names[k])names[k]=v[k]});keep();window.dispatchEvent(new Event("kit-names"))}catch(e){}return names})())},
  // watch: a passing error is retried twice (1.5s, 4s) before the page hears of it; once data has shown, an error comes with stale:true so the page keeps what it has (Andy 22 Dec 2026: Home said "Couldn't load Gmail" while Inbox loaded)
  watch(s,t,args,h,o){const m=X.mcp?X.mcp():pageMcp();if(!m||!m.watchTool){try{h({type:"error",error:new Error(s+" isn't connected")})}catch(e){}return ()=>{}}
   let tries=0,had=false,tm=null;const w=ev=>{if(ev&&ev.type==="data"){tries=0;had=true;return h(ev)}
    if(ev&&ev.type==="error"&&tries<2&&m.invalidate){const d=tries++?4000:1500;clearTimeout(tm);tm=setTimeout(()=>{Promise.resolve(m.invalidate(s,t)).catch(()=>{})},d);return}
    return h(ev&&ev.type==="error"?Object.assign({},ev,{stale:had}):ev)};
   const u=o?m.watchTool(s,t,args,w,o):m.watchTool(s,t,args,w);return ()=>{clearTimeout(tm);if(typeof u==="function")u()}},
  invalidate(s,t){const m=X.mcp?X.mcp():pageMcp();return m&&m.invalidate?Promise.resolve(m.invalidate(s,t)).catch(()=>{}):Promise.resolve()},
  UNDO_FAIL:"Couldn't undo. Find it in Gmail.",
  mailDone(k,who){const E=window.kitEsc||(x=>String(x));return '<span>'+(k==="arch"?"Archived":"Moved to Trash")+': '+E(who)+'</span><button data-undo="'+E(k)+'">Undo</button>'},
  async mail(k,id){const A={arch:["unlabel_thread",{labelIds:["INBOX"]}],unarch:["label_thread",{labelIds:["INBOX"]}],del:["trash_thread",{}],undel:["untrash_thread",{}]}[k];if(!A)throw new Error("unknown mail action "+k);return kitG.call("Gmail",A[0],Object.assign({threadId:id},A[1]),{again:1})},
  who(m,email,o){
   const e=String(email||"").trim(),l=e.toLowerCase();if(!e)return "";
   if(ME.includes(l))return "Andy";
   const d=((m&&m.addressDisplayNames)||[]).find(x=>String(x.emailAddress||"").toLowerCase()===l),n=d&&String(d.displayName||"").trim();
   if(n&&!n.includes("@"))return turn(n);
   if(names[l])return turn(names[l]);
   if(o&&o.guess===false)return "";
   const w=l.split("@")[0].replace(/[0-9]+/g,"").split(/[._-]+/).filter(Boolean);
   return w.map(x=>x[0].toUpperCase()+x.slice(1)).join(" ");
  }
 };
})();
setTimeout(()=>kitG.namesLoad(),0);
/*GAPI:end*/
