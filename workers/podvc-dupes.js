/* Deployed as Cloudflare Worker podvc-dupes (module worker.js; D1 binding DB = podvc 57c46aad-85e3-4a5f-8096-d7c83566f6e5; cron "13 6 * * 1"; no workers.dev URL; logs on). This file is the one home of its source: change it here, then deploy this file as the Worker. Rules: PodVC project doc claude/people-data-model.md, Duplicate finder. */
// Duplicate finder (Andy 21 Dec 2026: "lets build the dup finder"). Pure function: firms, people and identities in, candidate review cards out.
const MAIL=new Set(['gmail.com','googlemail.com','yahoo.com','yahoo.co.uk','hotmail.com','hotmail.co.uk','outlook.com','live.com','msn.com','icloud.com','me.com','mac.com','aol.com','proton.me','protonmail.com','gmx.com','gmx.de','web.de','linkedin.com','btinternet.com','comcast.net','verizon.net','att.net','qq.com','163.com']);
const GENERIC_DOM=new Set(['singlefamilyoffices.com','familyoffice.com','familyofficehub.io']);   // directory sites, not firms
const govDom=d=>/(^|\.)gov(\.[a-z]{2})?$|\.gc\.ca$|\.mil$/.test(d);   // one government domain covers many separate funds (eg texas.gov)
const STOP=new Set(['the','llc','ltd','limited','inc','plc','gmbh','ag','sa','bv','nv','lp','llp','co','corp','corporation','and']);   // legal endings only: FO, MFO, Group, Holdings carry meaning here
const GENERIC=/^(private |single |multi )?(family offices?|fo|mfo|sfo)( \(|$)/;   // catch-all firms (eg "Private Family Office (Osvaldo Saucedo)") never pair
const deacc=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function normFirm(n){n=deacc(n).toLowerCase().replace(/&/g,' and ');const br=(n.match(/\(([^)]*)\)/)||[])[1]||'';n=n.replace(/\([^)]*\)/g,' ');
 n=n.replace(/multi[ -]?family office/g,' mfo ').replace(/single family office/g,' sfo ').replace(/family offices?/g,' fo ');const w=n.replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(x=>x&&!STOP.has(x));return (w.join(' ')+(br?' ('+br.replace(/[^a-z0-9 ]/g,'').trim()+')':'')).trim()}
const normPerson=n=>deacc(n).toLowerCase().replace(/\([^)]*\)/g,' ').replace(/[^a-z ]/g,' ').split(/\s+/).filter(x=>x.length>1).join(' ');
const liSlug=u=>{const m=String(u||'').toLowerCase().match(/linkedin\.com\/in\/([^/?#]+)/);return m?decodeURIComponent(m[1]).replace(/\/$/,''):''};
const dom=d=>String(d||'').toLowerCase().replace(/^www\./,'').trim();
function findDupes(firms,people,ids){
 const F=new Map(firms.map(f=>[f.id,f])),pc=new Map(),out=[];firms=firms.filter(f=>!GENERIC.test(deacc(f.name).toLowerCase().trim()));
 for(const p of people){pc.set(p.firm_id,(pc.get(p.firm_id)||0)+1)}
 const score=f=>(pc.get(f.id)||0)*10+(f.touches||0)+(/^Met|Dilig|Pod|LI/.test(f.stage||'')?1000:0);
 const keepOf=(a,b)=>score(a)>score(b)||(score(a)===score(b)&&String(a.created_at||'')<=String(b.created_at||''))?[b,a]:[a,b];   // [goes, stays]
 const pairs=new Map();const add=(a,b,why,conf)=>{if(a.id===b.id)return;const k=[a.id,b.id].sort().join('|');const e=pairs.get(k)||{a,b,why:[],conf:'L'};e.why.push(why);if('HML'.indexOf(conf)<'HML'.indexOf(e.conf))e.conf=conf;pairs.set(k,e)};
 const group=(key,cb)=>{const g=new Map();for(const f of firms){const k=key(f);if(!k)continue;(g.get(k)||g.set(k,[]).get(k)).push(f)}for(const [k,l] of g)if(l.length>1&&l.length<=4)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)cb(l[i],l[j],k)};
 const first=f=>normFirm(f.name).split(' ')[0]||'';
 group(f=>{const d=dom(f.domain);return d&&!MAIL.has(d)&&!GENERIC_DOM.has(d)&&!govDom(d)&&d.includes('.')?d:''},(a,b,d)=>{if(first(a)&&first(a)===first(b))add(a,b,'Same email domain: '+d,'M')});   // a shared domain alone is often two arms of one group (eg NatWest Pension / NatWest C&I): only with the same first name word
 group(f=>{const s=String(f.li_url||'').toLowerCase().match(/linkedin\.com\/company\/([^/?#]+)/);return s?s[1]:''},(a,b,s)=>add(a,b,'Same LinkedIn company page: '+s,'H'));
 group(f=>{const n=normFirm(f.name);return n.length>=4?n:''},(a,b)=>add(a,b,'Same name once punctuation, "Family Office" vs "FO" and LLC, Ltd and the like are set aside','M'));
 for(const e of pairs.values()){if(e.why.every(w=>w.startsWith('Same email domain')))continue;   /* a shared domain alone is two arms of one group too often (NatWest Pension / NatWest C&I): only a boost */
  if(e.why.length>1)e.conf='H';const [go,stay]=keepOf(e.a,e.b);
  out.push({id:'rv_dupf_'+[go.id,stay.id].sort().join('_'),kind:'dup_firm',conf:e.conf,firm_id:go.id,to_firm_id:stay.id,title:`${go.name}: looks like the same firm as ${stay.name}`,
   call:`Same firm as ${stay.name} > Move info to ${stay.name}`,suggestion:`Move info to ${stay.name}`,action:{op:'merge_firm',from:go.id,to:stay.id},
   evidence:[...e.why,`${go.name}: ${pc.get(go.id)||0} contacts, stage ${go.stage_name||'none'}${go.city?', '+go.city:''}`,`${stay.name}: ${pc.get(stay.id)||0} contacts, stage ${stay.stage_name||'none'}${stay.city?', '+stay.city:''} (kept: more contacts and history)`].map(t=>({t}))})}
 // people: same LinkedIn profile anywhere, or same name at the same firm
 const byP=new Map(people.map(p=>[p.id,p])),pp=new Map();
 const addP=(a,b,why,conf)=>{if(a.id===b.id)return;const k=[a.id,b.id].sort().join('|');const e=pp.get(k)||{a,b,why:[],conf};e.why.push(why);if(e.why.length>1)e.conf='H';pp.set(k,e)};
 const li=new Map();for(const i of ids){if(i.kind!=='li')continue;const s=liSlug(i.value);const p=byP.get(i.person_id);if(!s||!p)continue;(li.get(s)||li.set(s,[]).get(s)).push(p)}
 for(const [s,l] of li)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)addP(l[i],l[j],'Same LinkedIn profile: '+s,'H');
 const nm=new Map();for(const p of people){const n=normPerson(p.name);if(n.split(' ').length<2)continue;const k=p.firm_id+'|'+n;(nm.get(k)||nm.set(k,[]).get(k)).push(p)}
 for(const l of nm.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)addP(l[i],l[j],'Same name at the same firm','H');
 const pscore=p=>(p.ids||0)*10+(p.touches||0)+(p.rank!=null?5:0);
 for(const e of pp.values()){const [go,stay]=pscore(e.a)>pscore(e.b)?[e.b,e.a]:[e.a,e.b];const fs=F.get(stay.firm_id),fg=F.get(go.firm_id);if(!fs||!fg)continue;
  out.push({id:'rv_dupp_'+[go.id,stay.id].sort().join('_'),kind:'dup_person',conf:e.conf,person_id:go.id,firm_id:go.firm_id,to_firm_id:stay.firm_id,title:`${go.name}: looks like the same person as ${stay.name}`,
   call:`Same person as ${stay.name}${fs.id!==fg.id?' ('+fs.name+')':''} > Move info to ${stay.name}`,suggestion:`Move info to ${stay.name}`,action:{op:'merge_person',from:go.id,to:stay.id},
   evidence:[...e.why,`${go.name}${go.role?', '+go.role:''} at ${fg.name}: ${go.ids||0} emails/LinkedIn, ${go.touches||0} emails/touches`,`${stay.name}${stay.role?', '+stay.role:''} at ${fs.name}: ${stay.ids||0} emails/LinkedIn, ${stay.touches||0} emails/touches (kept: more history)`].map(t=>({t}))})}
 return out.sort((x,y)=>'HML'.indexOf(x.conf)-'HML'.indexOf(y.conf));
}


/* podvc-dupes Worker (21 Dec 2026, Andy: "yes lets build the dup finder"). Weekly: finds likely duplicate firms and contacts in D1 podvc and adds Move info cards to the Firms Review tab.
   A card id is the sorted pair (rv_dupf_/rv_dupp_), written with INSERT OR IGNORE, so a pair Andy has decided (done or left) never comes back. At most CAP new cards a run. No public URL. Doc: claude/people-data-model.md, Duplicate finder. */
const CAP=25;
async function run(env){
 const q=async s=>(await env.DB.prepare(s).all()).results;
 const firms=await q("SELECT f.id,f.name,f.domain,f.li_url,f.stage,COALESCE((SELECT label FROM crm_lists l WHERE l.kind='stage' AND l.key=f.stage),f.stage) stage_name,f.city,f.created_at,(SELECT count(*) FROM touches t WHERE t.firm_id=f.id) touches FROM firms f WHERE f.merged_into IS NULL AND f.archived_at IS NULL");
 const people=await q("SELECT p.id,p.name,p.firm_id,p.role,p.rank,(SELECT count(*) FROM identities i WHERE i.person_id=p.id) ids,(SELECT count(*) FROM touch_people tp WHERE tp.person_id=p.id) touches FROM people p WHERE p.merged_into IS NULL AND p.archived_at IS NULL");
 const ids=await q("SELECT kind,value,person_id FROM identities WHERE kind='li'");
 const seen=new Set((await q("SELECT id FROM review_items WHERE id LIKE 'rv_dup%'")).map(x=>x.id));
 const all=findDupes(firms,people,ids),fresh=all.filter(x=>!seen.has(x.id)).slice(0,CAP);
 const st=fresh.map(x=>env.DB.prepare("INSERT OR IGNORE INTO review_items (id,kind,title,conf,person_id,firm_id,to_firm_id,evidence,suggestion,action,status,src,created_at,call) VALUES (?,?,?,?,?,?,?,?,?,?,'open','dupes',datetime('now'),?)")
  .bind(x.id,x.kind,x.title,x.conf,x.person_id||null,x.firm_id,x.to_firm_id,JSON.stringify(x.evidence),x.suggestion,JSON.stringify(x.action),x.call));
 const sum={at:new Date().toISOString(),firms:firms.length,people:people.length,found:all.length,added:fresh.length,ids:fresh.map(x=>x.id)};
 st.push(env.DB.prepare("INSERT OR REPLACE INTO page_prefs (key,json,at) VALUES ('dupes-run',?,datetime('now'))").bind(JSON.stringify(sum)));
 if(fresh.length)st.push(env.DB.prepare("INSERT INTO changes (who,entity,entity_id,field,old,new,why,at) VALUES ('dupes','review_items','dupes','added','',?,?,datetime('now'))").bind(JSON.stringify(sum.ids),'Weekly duplicate finder added '+fresh.length+' Move info card(s). Undo: DELETE FROM review_items WHERE id IN (those ids) AND status=\'open\''));
 await env.DB.batch(st);return sum;
}
export default{async scheduled(ev,env,ctx){ctx.waitUntil(run(env))}};
