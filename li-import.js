/* LI-IMPORT:v1 (andy-kit li-import.js; Andy 25 Dec 2026: "have them saved in our database just in case we ever get cut off"). Loads LinkedIn's own data export into D1 podvc: every message to li_messages (raw copy), and the ones with a CRM person to touches, so Firms shows them. A file beside Firms, loaded only from Settings > LinkedIn messages, so it costs nothing on a normal open. Spec: PodVC doc claude/crm-sync-and-playbooks.md, LinkedIn messages. Test: tests/li-import.mjs (runs all of it on a local SQLite copy).
 kitLi.open()        the dialog: choose the export zip, Check (reads only), Import.
 kitLi.read(file)    -> {rows, conns} from the zip or messages.csv.
 kitLi.plan(rows,conns,state) -> what an import would write. No database calls.
 kitLi.steps(plan)   -> [[label, statements]], run in order; each step is one D1 batch and safe to run again.
 kitLi.FILE(stamp)   the statements that turn li_messages rows into touches; the daily LinkedIn run uses the same ones.
 Matching: a person by LinkedIn address only. By name only when LeadLoft already had that chat at the person's firm, or when the contact has no LinkedIn address saved; the address is then saved on them. Anything less sure is a question on Home, never a guess. */
(function(){
 const ME="atshannon1",DAY=864e5;
 const slug=u=>{const m=String(u||"").match(/\/in\/([^\/?#]+)/);return m?m[1].toLowerCase():""};
 const url=u=>{const s=slug(u);return s?"https://www.linkedin.com/in/"+s+"/":""};
 const dec=u=>{try{return decodeURIComponent(u)}catch(e){return u}};
 const plain=n=>String(n||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().split(",")[0].replace(/[^a-z ]/g," ").replace(/\s+/g," ").trim();
 const key=s=>String(s||"").replace(/[^\p{L}\p{N}]+/gu,"").toLowerCase().slice(0,120);
 const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return (4294967296*(2097151&b)+(a>>>0)).toString(36)};
 const evAt=id=>{const m=String(id).match(/,2-(.+)\)$/);if(!m)return NaN;try{return +atob(m[1]).slice(0,13)}catch(e){return NaN}};
 const sum=q=>`substr(trim(replace(replace(${q},char(13),' '),char(10),' ')),1,80)`;

 function csv(t){t=t.replace(/^\ufeff/,"");const R=[];let r=[],f="",q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===","){r.push(f);f=""}else if(c==="\n"){r.push(f);f="";if(r.length>1||r[0])R.push(r);r=[]}else if(c!=="\r")f+=c}if(f||r.length){r.push(f);R.push(r)}return R}
 const objs=R=>{const h=R[0].map(x=>x.trim().toUpperCase());return R.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]==null?"":r[i]])))};
 async function unzip(buf,names){const d=new DataView(buf),u=new Uint8Array(buf),out={};let e=buf.byteLength-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error("That file isn't a zip");
  let p=d.getUint32(e+16,true);for(let n=d.getUint16(e+10,true);n--;){const m=d.getUint16(p+10,true),cs=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),off=d.getUint32(p+42,true),nm=new TextDecoder().decode(u.subarray(p+46,p+46+nl)),b=nm.split("/").pop();
   if(names.includes(b)){const s=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true),z=u.slice(s,s+cs);out[b]=m===0?new TextDecoder().decode(z):await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()}
   p+=46+nl+xl+cl}return out}
 async function read(file){const buf=await file.arrayBuffer(),zip=new Uint8Array(buf)[0]===0x50&&new Uint8Array(buf)[1]===0x4b;const f=zip?await unzip(buf,["messages.csv","Connections.csv"]):{"messages.csv":new TextDecoder().decode(buf)};
  if(!f["messages.csv"])throw new Error("No messages.csv in that file: LinkedIn's first, fast file has no messages; wait for the second one");
  const rows=objs(csv(f["messages.csv"]));if(!rows.length||!("CONVERSATION ID" in rows[0])||!("SENDER PROFILE URL" in rows[0]))throw new Error("messages.csv doesn't have the columns LinkedIn used in Nov 2026");
  let conns=[];const c=f["Connections.csv"];if(c&&c.indexOf("First Name")>=0)conns=objs(csv(c.slice(c.indexOf("First Name"))));
  return {rows,conns}}

 /* one export row -> one li_messages row. other = the other person: the sender of a message to Andy, or who he wrote to (first known one in a group) */
 function norm(r,known){const out=slug(r["SENDER PROFILE URL"])===ME,at=String(r.DATE).slice(0,19).replace(" ","T")+"Z",us=String(r["RECIPIENT PROFILE URLS"]||"").split(/[,;]/).map(url).filter(Boolean),ns=String(r.TO||"").split(",").map(x=>x.trim());
  let i=0;if(out&&us.length>1){i=us.findIndex(known);if(i<0)i=0}
  const content=String(r.CONTENT||"").trim();
  return {conv:r["CONVERSATION ID"]||"",title:r["CONVERSATION TITLE"]||"",sn:r.FROM||"",su:url(r["SENDER PROFILE URL"]),rn:r.TO||"",ru:r["RECIPIENT PROFILE URLS"]||"",at,ms:Date.parse(at),subject:r.SUBJECT||"",content,h:hash(content),folder:r.FOLDER||"",att:r.ATTACHMENTS||"",draft:r["IS MESSAGE DRAFT"]||"",dir:out?"out":"in",ou:out?us[i]||"":url(r["SENDER PROFILE URL"]),on:out?(us.length>1?ns[i]||"":String(r.TO||"")):r.FROM||""}}

 /* state: {ids:[{value,person_id}],people:[{id,name,firm_id,merged_into,archived_at}],touches:[{id,at,dir,src,quote,thread_id,firm_id}] not tied to a message yet, have:[{conversation_id,at,content_hash}],run:[{id,conversation_id,at,dir,content,touch_id}] rows the daily run saved, since} */
 function plan(rows,conns,S){
  const P=new Map(S.people.map(p=>[p.id,p])),root=i=>{for(let n=0;n<9&&P.get(i)&&P.get(i).merged_into;n++)i=P.get(i).merged_into;return i};
  const ID=new Map(),has=new Set();S.ids.forEach(x=>{const p=root(x.person_id);has.add(p);ID.set(url(x.value),p);ID.set(url(dec(x.value)),p)});
  const pid=u=>ID.get(u)||ID.get(url(dec(u)))||null,known=u=>!!pid(u);
  const NM=new Map();S.people.forEach(p=>{if(p.merged_into||p.archived_at)return;const k=plain(p.name);if(k.includes(" "))NM.set(k,(NM.get(k)||[]).concat(p.id))});
  const bad=rows.filter(r=>!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/.test(r.DATE));
  let M=rows.filter(r=>!bad.includes(r)).map(r=>norm(r,known));const total=M.length,newestInFile=M.reduce((a,m)=>m.at>a&&m.draft!=="Yes"?m.at:a,"");
  const seen=new Set((S.have||[]).map(x=>x.conversation_id+"|"+x.at+"|"+x.content_hash));
  M=M.filter(m=>{if(S.since&&m.at<S.since)return false;const k=m.conv+"|"+m.at+"|"+m.h;if(seen.has(k))return false;seen.add(k);return true});
  /* the saved address may be the %-coded or plain form: keep the form identities holds */
  const form=new Map();S.ids.forEach(x=>{form.set(url(x.value),x.value);form.set(url(dec(x.value)),x.value)});M.forEach(m=>{const f=form.get(m.ou)||form.get(url(dec(m.ou)));if(f)m.ou=f});
  const by=new Map();M.forEach(m=>{if(!by.has(m.conv))by.set(m.conv,[]);by.get(m.conv).push(m)});
  /* rows the daily run already saved: same chat, direction and words within a day. The export's exact time replaces the page's */
  const upd=[];(S.run||[]).forEach(x=>{const h=(by.get(x.conversation_id)||[]).filter(m=>!m.id&&m.dir===x.dir&&key(m.content)===key(x.content)&&Math.abs(m.ms-Date.parse(x.at))<DAY).sort((a,b)=>Math.abs(a.ms-Date.parse(x.at))-Math.abs(b.ms-Date.parse(x.at)))[0];if(h){h.id=x.id;h.tid=x.touch_id;upd.push(h)}});
  /* touches already here (LeadLoft's): same chat, then same words, else the same second. LeadLoft kept 200 characters and sometimes the wrong direction */
  const LF=new Map(),st={matched:0,longer:0,flipped:0,unmatched:0};
  S.touches.forEach(t=>{const conv=String(t.thread_id||"").replace(/^li_/,"");if(!LF.has(conv))LF.set(conv,t.firm_id);const e=Date.parse(t.at),v=evAt(t.id),q=key(t.quote),c=(by.get(conv)||[]).filter(m=>!m.tid&&!m.id).map(m=>{const k=key(m.content);return {m,dt:Math.min(Math.abs(m.ms-e),isNaN(v)?Infinity:Math.abs(m.ms-v)),same:!!q&&(q.length<120?k.startsWith(q):k===q)}});
   const near=a=>a.sort((x,y)=>(x.m.dir===t.dir?0:1)-(y.m.dir===t.dir?0:1)||x.dt-y.dt)[0],b=near(c.filter(x=>x.same&&x.dt<=2000))||near(c.filter(x=>x.same&&x.m.dir===t.dir))||near(c.filter(x=>x.dt<=2000&&x.m.dir===t.dir));
   if(!b){st.unmatched++;return}b.m.tid=t.id;st.matched++;if(b.m.content.length>String(t.quote||"").length+2)st.longer++;if(b.m.dir!==t.dir)st.flipped++});
  /* people by name, only where it is safe; the rest are questions */
  const newId=[],ask=new Set();{const done=new Set();M.forEach(m=>{if(!m.ou||known(m.ou)||done.has(m.ou))return;done.add(m.ou);const h=NM.get(plain(m.on))||[];if(h.length!==1)return;const p=P.get(h[0]);
   if(!has.has(p.id)||LF.get(m.conv)===p.firm_id){newId.push({u:m.ou,p:p.id,why:has.has(p.id)?"LeadLoft had this chat at the same firm":"same full name, no LinkedIn address saved"});ID.set(m.ou,p.id);has.add(p.id)}else ask.add(m.ou)})}
  /* Suggested contacts: not in the CRM, both sides wrote, last word within a year; spam folder left out */
  const K=new Map(conns.map(c=>[url(c.URL),c])),G=new Map();M.forEach(m=>{if(!m.ou||known(m.ou)||m.folder==="SPAM"||m.draft==="Yes"||!m.content)return;const g=G.get(m.ou)||{u:m.ou,n:m.on};if(!g[m.dir]||g[m.dir].at<m.at)g[m.dir]=m;G.set(m.ou,g)});
  const newest=M.reduce((a,m)=>m.at>a?m.at:a,""),lim=newest?new Date(Date.parse(newest)-365*DAY).toISOString():"",sugg=[...G.values()].filter(g=>g.in&&g.out&&(g.in.at>lim||g.out.at>lim)&&plain(g.n)&&!/\bshannon\b/i.test(g.n)).map(g=>{const c=K.get(g.u)||{};return {u:g.u,n:g.n,firm:c.COMPANY||"",role:c.POSITION||"",in:g.in,out:g.out}});
  const file=M.filter(m=>!m.tid&&m.draft!=="Yes"&&m.content&&known(m.ou));
  return {total,bad:bad.length,rows:M,upd,newId,ask:ask.size,sugg,st:Object.assign(st,{toFile:file.length,chats:new Set(file.map(m=>m.conv)).size,first:M.reduce((a,m)=>!a||m.at<a?m.at:a,""),last:newest,newestInFile})}}

 const J=JSON.stringify,V=n=>`json_extract(j.value,'$[${n}]')`;
 const chunk=(a,max)=>{const o=[];let c=[],n=0;a.forEach(x=>{const l=J(x).length;if(c.length&&n+l>max){o.push(c);c=[];n=0}c.push(x);n+=l});if(c.length)o.push(c);return o};
 const log=(field,nw,why)=>["INSERT INTO changes (at,who,entity,entity_id,field,old,new,why) VALUES (datetime('now'),'li-import','touches','li',?,NULL,?,?)",[field,nw,why]];

 /* li_messages -> touches, for every message whose person is in the CRM and that isn't in touches yet */
 const FILE=stamp=>[
  [`INSERT OR IGNORE INTO touches (id,at,channel,dir,firm_id,summary,quote,url,src,src_id,thread_id,status,created_at) SELECT 'li_m'||m.id,m.at,'li',m.dir,p.firm_id,${sum("m.content")},m.content,'',CASE m.src WHEN 'li-run' THEN 'li-run' ELSE 'li-export' END,'li_m'||m.id,'li_'||m.conversation_id,'ok',? FROM li_messages m JOIN identities i ON i.kind='li' AND i.value=m.other_url JOIN people p ON p.id=i.person_id WHERE m.touch_id IS NULL AND COALESCE(m.is_draft,'')<>'Yes' AND m.content<>''`,[stamp]],
  ["INSERT OR IGNORE INTO touch_people (touch_id,person_id,role) SELECT t.id,i.person_id,CASE m.dir WHEN 'in' THEN 'from' ELSE 'to' END FROM li_messages m JOIN identities i ON i.kind='li' AND i.value=m.other_url JOIN touches t ON t.id='li_m'||m.id WHERE m.touch_id IS NULL",[]],
  ["UPDATE li_messages SET touch_id='li_m'||id WHERE touch_id IS NULL AND EXISTS (SELECT 1 FROM touches t WHERE t.id='li_m'||li_messages.id)",[]]];

 function steps(p,stamp){const S=[],ins=p.rows.filter(m=>!m.id),n=ins.length;
  /* what only the file knows goes first; from the raw copy on, every step reads the database, so an import that stopped can be finished */
  if(p.newId.length)S.push(["LinkedIn addresses for name matches",[["INSERT INTO changes (at,who,entity,entity_id,field,old,new,why) SELECT datetime('now'),'li-import','person',"+V(1)+",'li',NULL,"+V(0)+",'LinkedIn export, matched by name: '||"+V(2)+"||'. Undo: DELETE FROM identities WHERE kind=''li'' AND value=<new>' FROM json_each(?) j WHERE NOT EXISTS (SELECT 1 FROM identities i WHERE i.kind='li' AND i.value="+V(0)+")",[J(p.newId.map(x=>[x.u,x.p,x.why]))]],["INSERT OR IGNORE INTO identities (kind,value,person_id,is_primary,src,added_at) SELECT 'li',"+V(0)+","+V(1)+",CASE WHEN EXISTS (SELECT 1 FROM identities i WHERE i.kind='li' AND i.person_id="+V(1)+") THEN 0 ELSE 1 END,'li-import',datetime('now') FROM json_each(?) j",[J(p.newId.map(x=>[x.u,x.p]))]]]]);
  if(p.sugg.length)S.push(["Suggested contacts on Home",[["INSERT OR IGNORE INTO contact_sugg (email,name,domain,firm_id,firm_guess,status,created_at,updated_at) SELECT "+[0,1].map(V).join(",")+",NULL,(SELECT id FROM firms WHERE lower(name)=lower("+V(2)+") AND "+V(2)+"<>'' AND merged_into IS NULL AND archived_at IS NULL LIMIT 1),"+V(2)+",'open',datetime('now'),datetime('now') FROM json_each(?) j",[J(p.sugg.map(g=>[g.u,g.n,g.firm]))]],
   ["INSERT OR IGNORE INTO contact_sugg_msgs (msg_id,email,dir,at,subject,known) SELECT "+[0,1,2,3,4].map(V).join(",")+",0 FROM json_each(?) j",[J(p.sugg.flatMap(g=>["in","out"].map(d=>["li_"+g[d].conv+"_"+d,g.u,d,g[d].at,[g.role,g.firm].filter(Boolean).join(", ")||null])))]]]]);
  chunk(ins.map(m=>[m.conv,m.title,m.sn,m.su,m.rn,m.ru,m.at,m.subject,m.content,m.h,m.folder,m.att,m.draft,m.dir,m.ou,m.on,m.tid||null]),180000).forEach((c,i,a)=>S.push([`Raw copy ${i+1} of ${a.length}`,[[`INSERT OR IGNORE INTO li_messages (conversation_id,conversation_title,sender_name,sender_url,recipient_names,recipient_urls,at,subject,content,content_hash,folder,attachments,is_draft,dir,other_url,other_name,touch_id,src,imported_at) SELECT ${[...Array(17).keys()].map(V).join(",")},'export',? FROM json_each(?) j`,[stamp,J(c)]]]]));
  if(p.upd.length)S.push(["Daily-run rows made exact",[[`UPDATE OR IGNORE li_messages SET at=j.a,content=j.c,content_hash=j.h,sender_url=j.s,src='export' FROM (SELECT ${V(0)} i,${V(1)} a,${V(2)} c,${V(3)} h,${V(4)} s FROM json_each(?) j) j WHERE li_messages.id=j.i`,[J(p.upd.map(m=>[m.id,m.at,m.content,m.h,m.su]))]],["UPDATE touches SET at=m.at FROM li_messages m WHERE m.touch_id=touches.id AND touches.src='li-run' AND m.src='export' AND touches.at<>m.at",[]]]]);
  S.push(["Full text and direction on LeadLoft's copies",[[`UPDATE touches SET quote=m.content,dir=m.dir,summary=${sum("m.content")} FROM li_messages m WHERE m.touch_id=touches.id AND touches.channel='li' AND touches.src='ll' AND m.content<>'' AND (COALESCE(touches.quote,'')<>m.content OR touches.dir<>m.dir)`,[]],log("text and direction",p.st.longer+" longer, "+p.st.flipped+" direction fixed","LinkedIn export "+stamp+": LeadLoft kept 200 characters. Undo: UPDATE touches SET quote=(SELECT litext FROM ll_ms WHERE pid=src_id), dir=(SELECT CASE incoming WHEN 1 THEN 'in' ELSE 'out' END FROM ll_ms WHERE pid=src_id) WHERE src='ll' AND channel='li', then summary = first 80 characters of quote")]]);
  const UN="SELECT t.id tid,t.thread_id th,t.firm_id f,i.person_id pid,p.firm_id pf,m.dir dir FROM li_messages m JOIN touches t ON t.id=m.touch_id JOIN identities i ON i.kind='li' AND i.value=m.other_url JOIN people p ON p.id=i.person_id WHERE t.src='ll' AND NOT EXISTS (SELECT 1 FROM touch_people x WHERE x.touch_id=t.id)";
  S.push(["People on LeadLoft's unlinked chats",[["INSERT INTO changes (at,who,entity,entity_id,field,old,new,why) SELECT datetime('now'),'li-import','touches','li','linked to a person',json_group_array(json_array(th,f)),json_group_array(json_array(th,pid)),'LinkedIn export "+stamp+": chats that had no person. old = [chat, firm], new = [chat, person]. Undo: DELETE FROM touch_people for touches with those thread_ids; set firm_id back from old' FROM (SELECT DISTINCT th,f,pid FROM ("+UN+")) HAVING COUNT(*)>0",[]],
   ["UPDATE touches SET firm_id=u.pf FROM ("+UN+") u WHERE u.tid=touches.id AND u.pf IS NOT NULL AND touches.firm_id<>u.pf",[]],
   ["INSERT OR IGNORE INTO touch_people (touch_id,person_id,role) SELECT tid,pid,CASE dir WHEN 'in' THEN 'from' ELSE 'to' END FROM ("+UN+")",[]]]]);
  S.push(["New messages on Firms",[...FILE(stamp),log("new messages",p.st.toFile+" in "+p.st.chats+" chats","LinkedIn export "+stamp+". Undo: DELETE FROM touch_people WHERE touch_id IN (SELECT id FROM touches WHERE src='li-export' AND created_at='"+stamp+"'); UPDATE li_messages SET touch_id=NULL WHERE touch_id IN (the same); DELETE FROM touches WHERE src='li-export' AND created_at='"+stamp+"'")]]);
  S.push(["Done",[["INSERT INTO changes (at,who,entity,entity_id,field,old,new,why) VALUES (datetime('now'),'li-import','table','li_messages','import',NULL,?,?)",[n+" messages, "+(p.st.first?p.st.first.slice(0,10)+" to "+p.st.last.slice(0,10):"nothing new"),"LinkedIn export "+stamp+". Undo: DELETE FROM li_messages WHERE imported_at='"+stamp+"' (undo the touches rows first)"]],["INSERT INTO page_prefs (key,json,at) VALUES ('li-import',?,datetime('now')) ON CONFLICT(key) DO UPDATE SET json=excluded.json,at=excluded.at",[J({at:stamp,file:p.total,saved:n,last:p.st.newestInFile,filed:p.st.toFile})]]]]);
  return S}

 const STATE=[["SELECT value,person_id FROM identities WHERE kind='li'",[]],["SELECT id,name,firm_id,merged_into,archived_at FROM people",[]],["SELECT t.id,t.at,t.dir,t.src,t.quote,t.thread_id,t.firm_id FROM touches t LEFT JOIN li_messages m ON m.touch_id=t.id WHERE t.channel='li' AND m.id IS NULL",[]],["SELECT id,conversation_id,at,dir,content,touch_id FROM li_messages WHERE src='li-run'",[]],["SELECT json_extract(json,'$.last') last FROM page_prefs WHERE key='li-import'",[]]];
 async function state(){const [ids,people,touches,run,mx]=await kitDB.batch(STATE,"read");const S={ids,people,touches,run,have:[]};/* since: only after a finished import, so one that stopped half way picks up everything it missed */
  if(mx[0]&&mx[0].last)S.since=new Date(Date.parse(mx[0].last)-60*DAY).toISOString();S.have=await kitDB.q("SELECT conversation_id,at,content_hash FROM li_messages WHERE at>=?",[S.since||""]);return S}

 async function open(){const E=window.kitEsc,d=document.createElement("dialog");d.id="lii";d.setAttribute("aria-label","LinkedIn messages");
  d.innerHTML='<h3>LinkedIn messages</h3><p class="mut">Choose the zip LinkedIn sends (Settings > Data privacy > Get a copy of your data). Check reads it and saves nothing.</p><input type="file" id="liif" accept=".zip,.csv" aria-label="LinkedIn export file"><div id="liio" role="status"></div><div class="xp"><button class="btn" id="liic" disabled>Check</button><button class="btn" id="liig" hidden>Import</button><button class="btn ghost" id="liix">Close</button></div>';
  if(!document.getElementById("lii-css")){const c=document.createElement("style");c.id="lii-css";c.textContent="#lii{width:min(var(--pop-w-lg),calc(100vw - 2*var(--s3)));box-sizing:border-box;padding:var(--s3);border:1px solid var(--line);border-radius:var(--radius-card);background:var(--card);color:var(--fg);font:inherit}#lii::backdrop{background:var(--scrim)}#lii>*{margin:0 0 var(--s3)}#lii>:last-child{margin-bottom:0}#lii h3{font-size:var(--fs-md)}#lii #liio:empty{display:none}#lii ul{margin:0;padding-left:var(--s3);display:grid;gap:var(--s2)}#lii input{font:inherit;max-width:100%}#lii .xp{padding:0;display:flex;gap:var(--s2);justify-content:flex-end}#lii .btn{width:auto}#lii .btn:disabled{opacity:.55}#lii [hidden]{display:none}";document.head.appendChild(c)}
  document.body.appendChild(d);d.showModal();const $=i=>d.querySelector("#"+i),say=t=>{$("liio").textContent=t};let p=null,busy=0;
  const shut=()=>{if(busy)return;d.close();d.remove()};$("liix").onclick=shut;d.addEventListener("cancel",e=>{e.preventDefault();shut()});
  $("liif").onchange=()=>{p=null;$("liig").hidden=true;$("liic").classList.remove("ghost");$("liic").disabled=!$("liif").files.length;say("")};
  $("liic").onclick=async()=>{$("liic").disabled=true;say("Reading the file and the CRM…");try{const f=await read($("liif").files[0]);p=plan(f.rows,f.conns,await state());const s=p.st,F=n=>Number(n).toLocaleString("en-GB");
   $("liio").innerHTML="<ul>"+[F(p.total)+" messages in the file, "+F(p.rows.length)+" not saved yet"+(p.rows.length?" ("+s.first.slice(0,10)+" to "+s.last.slice(0,10)+")":""),F(s.matched)+" already on Firms from LeadLoft: "+F(s.longer)+" get their full text, "+F(s.flipped)+" their right direction",F(s.toFile)+" new on Firms, in "+F(s.chats)+" chats",F(p.newId.length)+" contacts matched by name, "+F(p.ask)+" names too unsure to match",F(p.sugg.length)+" people for Suggested contacts on Home"].concat(p.bad?[F(p.bad)+" rows with no readable date left out"]:[]).map(x=>"<li>"+E(x)+"</li>").join("")+"</ul>";$("liig").hidden=false;$("liic").classList.add("ghost")}catch(e){say("Not read: "+((e&&e.message)||e))}$("liic").disabled=false};
  $("liig").onclick=async()=>{if(busy||!p)return;busy=1;["liig","liic","liif","liix"].forEach(i=>$(i).disabled=true);const stamp=new Date().toISOString().slice(0,19).replace("T"," "),S=steps(p,stamp);let i=0;
   try{for(;i<S.length;i++){say("Saving: "+S[i][0]+" ("+(i+1)+"/"+S.length+")");for(let k=0;;k++){try{await kitDB.batch(S[i][1],"li-import");break}catch(e){if(k>=2||!(e&&e.timeout)||!/^Raw/.test(S[i][0]))throw e}}}say("Saved: "+p.rows.length.toLocaleString("en-GB")+" messages. Firms shows them the next time a firm is opened.");$("liig").hidden=true}
   catch(e){say("Stopped at \""+S[i][0]+"\": "+((e&&e.message)||e)+". Everything before it is saved. Click Check, then Import, to carry on.")}
   busy=0;["liig","liic","liif","liix"].forEach(x=>$(x).disabled=false)}}
 const X={open,read,plan,steps,FILE,csv,objs,STATE,url,hash};if(typeof window!=="undefined")window.kitLi=X;if(typeof module!=="undefined")module.exports=X;
})();
