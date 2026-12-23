/*COMPOSE:v1 start. Shared email compose for Andy's tool pages (Andy 19 Dec 2026: "as much shared code as possible"; lifted from the Outreach page's learning loop). Change it once in andy-kit (compose.js), then sync every page that carries it (Outreach, People).
Pages call kitCompose.setup({mcp:()=>mcp, d1:(sql,params)=>d1(sql,params), sampler:()=>sampler, src:'outreach'}) once (src names the page on outbox rows); getters, because mcp and sample load later.
Needs KIT-MSG (kit-msg.js): the body box shows links as words. With KIT-STYLE (kit-style.js) the last look skips Andy's own wording.
Parts:
 - pairs: the draft_pairs learning loop in D1 podvc (same table as Inbox and Outreach). Claude's draft is stored next to what Andy sends; recent edits feed every new draft. pairs.out(key,o) when Claude writes a draft, pairs.edit(key,o) when Andy edits, pairs.final(key,o,status) on send ('sent') or Gmail draft ('saved'), pairs.recent({key,proj,channel,label}) -> prompt text with Andy's recent edits and sends, pairs.last(key,proj) -> newest unsent row (to restore a draft). o = {proj, recipient, subject, text, channel}. key = the page's id for the recipient (card id on Outreach, person id on People). All silent: a failure never blocks writing or sending.
 - checks: mech(body,name) -> flags for placeholders, doubled words, broken links, wrong first name; lastLook(body,{name,firm,context}) -> flags from a quick Claude read (typos, wrong person, unfinished text, claims the context contradicts); checks(body,o) = both.
 - bounced(addrs) -> list of addresses marked bounced in D1 identities; gmail('send') refuses any send to one (Andy 20 Dec 2026), and the first Send click shows it as a note.
 - gmail(action,input): 'send' -> the podvc.com outbox when page_prefs 'outbox' is on (see Outbox below), else send_message; 'draft' -> create_draft, input {to:[],cc:[],subject,body,replyThreadId}; returns the Gmail payload ({id,threadId,viewUrl}).
 - Guidance row (Andy 23 Dec 2026: Firms had nowhere to tell Claude the coffee with Jess never happened): one line under the message, like the Inbox page. Enter or Rewrite uses it; it beats the history and the current draft, and stays in force for later rewrites of the same email. Every prompt also gets today's date and the rule that an invite is not a meeting.
 - Laid out like the Inbox reply box (Andy 23 Dec 2026: "maybe we have the same as that"): one box that first takes guidance (Enter or Draft writes the email from it) or his own text; once Claude has drafted, a "Changes to draft" line and Revise. Send sits on the right and shows once there is an email to send; saving to Gmail drafts is the small icon beside it. A reply has no Subject row (the thread has one).
 - Reply or new email (Andy 23 Dec 2026: he couldn't tell from the panel, and writing mid-stream would be odd too): with replyThreadId the heading says "Reply to <name>" with a link to the thread, the button says "Send reply", and o.last {who,when,text} shows the message being answered in one line. Otherwise "New email to <name>".
 - open(host,o): the compose panel (To, Cc, Subject, body, guidance, Write/Rewrite with Claude, Save draft, Send with a check and a confirm click). o = {key,name,firm,proj,channel:'email',state (page keeps it so a re-render restores the panel),to:[],subject,prompt:async(rough)->prompt string (page-specific context), onSent(res,{to,cc,subject,body}), onClose()}. The draft text saves to D1 draft_pairs as Andy types (pairs.edit, 800ms after typing stops), so it follows him to every device.*/
window.kitCompose=(function(){
 const X={mcp:()=>null,d1:null,sampler:()=>null},ids={};
 const E=s=>window.kitEsc(s);   /* KIT-UTIL / KIT-TABLE: one escape for every page */
 const now=()=>new Date().toISOString();
 function setup(o){Object.assign(X,o)}
 const db=(s,p)=>X.d1?X.d1(s,p):Promise.resolve([]);
 const ok=()=>!!(X.mcp()&&X.d1);
 /* ---- learning loop (draft_pairs) ---- */
 const pairs={
  async out(key,o){try{if(!ok()||!o.text)return;const t=now(),old=ids[key];
   if(old&&old.channel===o.channel){await db("UPDATE draft_pairs SET claude_text=?, final_text=?, subject=?, updated=? WHERE id=?",[o.text,o.text,o.subject||'',t,old.id]);return}
   const id="out-"+key+"-"+Date.now();ids[key]={id,channel:o.channel};
   await db("INSERT INTO draft_pairs (id, thread_id, ts, updated, recipient, project, subject, claude_text, final_text, status, channel) VALUES (?,?,?,?,?,?,?,?,?,?,?)",[id,key,t,t,o.recipient||'',o.proj,o.subject||'',o.text,o.text,"drafted",o.channel||'email']);
  }catch(e){}},
  async edit(key,o){try{if(!ok()||o.text==null)return;let p=ids[key];
   if(!p){const rs=await db("SELECT id FROM draft_pairs WHERE thread_id=? AND project=? AND status!='sent' ORDER BY ts DESC LIMIT 1",[key,o.proj]);
    if(!rs[0]){const t=now(),nid="hand-"+key+"-"+Date.now();ids[key]={id:nid,channel:o.channel};await db("INSERT INTO draft_pairs (id, thread_id, ts, updated, recipient, project, subject, claude_text, final_text, status, channel) VALUES (?,?,?,?,?,?,?,?,?,?,?)",[nid,key,t,t,o.recipient||'',o.proj,o.subject||'',"",o.text,"edited",o.channel||'email']);return}
    p=ids[key]={id:rs[0].id,channel:o.channel}}
   await db("UPDATE draft_pairs SET final_text=?, subject=COALESCE(NULLIF(?,''),subject), status=CASE WHEN claude_text=? THEN status ELSE 'edited' END, updated=? WHERE id=?",[o.text,o.subject||'',o.text,now(),p.id]);
  }catch(e){}},
  async final(key,o,status){try{if(!ok())return;let p=ids[key];
   if(!p){const rs=await db("SELECT id FROM draft_pairs WHERE thread_id=? AND project=? AND status!='sent' ORDER BY ts DESC LIMIT 1",[key,o.proj]);if(!rs[0]){if(o.text)await pairs.edit(key,o);p=ids[key];if(!p)return}else p={id:rs[0].id}}
   await db("UPDATE draft_pairs SET final_text=?, subject=COALESCE(NULLIF(?,''),subject), status=?, updated=? WHERE id=?",[o.text||"",o.subject||'',status,now(),p.id]);
   if(status==="sent")delete ids[key];
  }catch(e){}},
  async last(key,proj){try{if(!ok())return null;const r=await db("SELECT id,subject,claude_text,final_text,status,channel FROM draft_pairs WHERE thread_id=? AND project=? AND status!='sent' ORDER BY updated DESC LIMIT 1",[key,proj]);if(r[0])ids[key]={id:r[0].id,channel:r[0].channel};return r[0]||null}catch(e){return null}},
  async recent(o){try{if(!ok())return "";const label=o.label||"ON THIS TRIP",pj=o.proj,ch=o.channel||'email';
   const rows=await db("SELECT recipient, claude_text, final_text FROM draft_pairs WHERE status!='drafted' AND final_text != claude_text AND channel=? AND thread_id != ? ORDER BY (project=?) DESC, (project LIKE '%outreach') DESC, updated DESC LIMIT 10",[ch,o.key,pj]);
   let sent=[];try{sent=await db("SELECT recipient, final_text FROM draft_pairs WHERE status='sent' AND channel=? AND project=? AND thread_id != ? ORDER BY updated DESC LIMIT 3",[ch,pj,o.key])}catch(e){}
   const S=sent.length?"\n\nANDY'S LATEST SENT MESSAGES "+label+" (ground truth for shape, trip line and length; pick the one closest to this person's history and stay near it; never copy another person's facts):\n\n"+sent.map((x,i)=>`S${i+1} (to ${x.recipient})\n${String(x.final_text).slice(0,1200)}`).join("\n\n---\n\n"):"";
   if(!rows.length)return S;
   return S+"\n\nHOW ANDY RECENTLY EDITED YOUR DRAFTS (this list first, newest first). Where these edits or the sent messages above conflict with any instruction or template above, Andy's version wins (facts stay exact: names, dates, city). An entry with nothing under YOU WROTE is a message Andy wrote himself. Learn from each change (wording cut or added, tone, length, structure) and apply the patterns that generalize; ignore edits tied to one person or fact. If the same change (a line added or cut, a phrase swapped, a different opening or closing) appears in 2 or more of these examples, it is a standing habit, not a one-off: apply it to this draft unless this person's history clearly says otherwise. Never mention this.\n\n"+rows.map((x,i)=>`#${i+1} (to ${x.recipient})\nYOU WROTE:\n${String(x.claude_text).slice(0,1200)}\nANDY CHANGED IT TO:\n${String(x.final_text).slice(0,1200)}`).join("\n\n---\n\n");
  }catch(e){return ""}}
 };
 /* ---- checks before Send ---- */
 function mech(body,name){
  const fl=[];body=String(body||"").trim();
  if(!body)fl.push("The message is empty");
  if(/\[ANDY:/i.test(body))fl.push("A [ANDY: ...] placeholder is still in the text");
  const ph=body.replace(/\[[^\]\n]*\]\(https?:[^)\s]+\)/g,"").match(/\[(?!ANDY:)[^\]\n]{1,40}\]|\{\{?[^}\n]{1,30}\}\}?|\b(?:TBD|TBC|XXX?|INSERT)\b/);if(ph)fl.push(`Placeholder left in: "${ph[0]}"`);
  const dbl=body.match(/\b([A-Za-z']{2,})\s+\1\b/i);if(dbl)fl.push(`Doubled word: "${dbl[0].replace(/\s+/g," ")}"`);
  if(/\]\s*\((?!https?:\/\/)/.test(body))fl.push("A link in the text has no real address");
  [...new Set([...body.matchAll(/https?:\/\/[^\s)\]]+/g)].map(m=>m[0]))].forEach(u=>{try{const x=new URL(u);if(!x.hostname.includes("."))fl.push("Link looks broken: "+u.slice(0,80))}catch(e){fl.push("Link looks broken: "+u.slice(0,80))}});
  const g=body.match(/^\s*(?:Hi|Hey|Hello|Dear)\s+([^,\n!]+)[,\n!]/i),f=String(name||"").trim().split(/\s+/)[0].toLowerCase();
  if(g&&f&&!g[1].trim().toLowerCase().split(/[ ,&]+/).includes(f))fl.push(`Greeting says "${g[1].trim()}" but this is ${name}`);
  return fl;
 }
 async function lastLook(body,o){const sm=X.sampler();if(!sm)return [];try{
  const out=await sm(`Last-look check before Andy sends this message.\nRecipient: ${o.name}, ${o.firm||''}\n${o.context||''}\nMESSAGE:\n"""${String(body||'').trim()}"""\nFlag ONLY real problems: wrong first name or wrong person or firm, a placeholder left in, a link phrase that doesn't match where the link goes, a date or city that contradicts the context, an ask that is missing, text that looks unfinished, a claim the context above directly contradicts, or a line that hands the recipient something (asks them to confirm or reconsider something they dropped or declined). ALSO flag every typo, missing or doubled word and grammar slip, quoting the exact phrase. Never flag a claim only because the context does not mention it (the context is a summary and can be incomplete). 'Mentioned', 'shared' or 'my last note' mean Andy wrote it in an email or LinkedIn message: any earlier message from him, even unanswered, supports them, so never flag them as a claimed conversation. Only words like spoke, call, met or chatted claim a conversation. Never flag wording, style or tone. ${window.kitStyle?await kitStyle.rules():""} When unsure, return an empty list. JSON only: {"flags":["short line"]} (empty list if fine).`,{modelTier:"quick",cache:false});
  const m=String(out.text||"").match(/\{[\s\S]*\}/);const fl=m?(JSON.parse(m[0]).flags||[]).map(String):[];return window.kitStyle?kitStyle.keep(fl):fl;
 }catch(e){return []}}
 async function checks(body,o){return mech(body,o.name).concat(await lastLook(body,o))}
 /* ---- Bounce gate (Andy 20 Dec 2026: "not send emails to them in the future"). identities.bounced_at in D1 podvc is the one record of a dead address; every send through this kit is refused for one. A database that doesn't answer doesn't block (fails open). ---- */
 async function bounced(addrs){const a=[...new Set((addrs||[]).map(x=>String(x||'').trim().toLowerCase()).filter(x=>/@/.test(x)))];if(!a.length||!X.d1)return [];
  try{const rs=await db(`SELECT value v,substr(bounced_at,1,10) d FROM identities WHERE kind='email' AND bounced_at IS NOT NULL AND value IN (${a.map(()=>'?').join(',')})`,a);return (rs||[]).map(r=>r.v+' (bounced '+r.d+')')}catch(e){return []}}
 /* ---- Gmail ---- */
 async function gmail(action,input){const mcp=X.mcp();if(!mcp)throw new Error("Gmail isn't connected on this page");
  if(action==="send"){const b=await bounced([...(input&&input.to||[]),...(input&&input.cc||[])]);if(b.length)throw new Error("Not sent: "+b.join(', ')+" bounced before. Find a new address first");}
  if(action==="send"&&await outboxOn())return outbox(input);
  const tl=action==="send"?"send_message":"create_draft",r=window.kitG?await kitG.call("Gmail",tl,input):await mcp.callTool("Gmail",tl,input);let p=r&&r.payload;if(!p&&r&&r.content)p=(r.content.find(x=>x.type==="text")||{}).text;if(typeof p==="string"){try{p=JSON.parse(p)}catch(e){p={}}}return p||{}}
 /* ---- Outbox: the client lives in the DB:v1 block (kitDB.outbox), the one copy shared with the Inbox page; this page needs DB:v1 for it. ---- */
 async function outboxOn(){return !!(window.kitDB&&kitDB.outbox&&await kitDB.outbox.on())}
 function outbox(input){return kitDB.outbox.send(Object.assign({src:X.src||'page'},input))}
 /* ---- the panel ---- */
 const okm=x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x),split=s=>String(s||"").split(/[,;\s]+/).filter(Boolean);
 let css=false;
 function style(){if(css)return;css=true;const s=document.createElement('style');s.id='kit-compose-css';s.textContent=`
.kc{border:1px solid var(--line);border-radius:var(--radius-card);background:var(--bg);display:grid}
.kc-hd{display:flex;align-items:center;gap:var(--s2);padding:var(--s2) var(--s2) var(--s2) var(--s3);border-bottom:1px solid var(--line);font-weight:600;font-size:var(--fs)}
.kc-hd .kc-x{margin-left:auto}.kc-th{color:var(--acc);font-size:var(--min-fs);text-decoration:none}
.kc-f{display:flex;align-items:center;gap:var(--s2);padding:0 var(--s3);border-bottom:1px solid var(--line)}
.kc-f label{flex:none;width:56px;color:var(--mut);font-size:var(--min-fs)}
.kc-f input{flex:1;min-width:0;height:40px;border:0;background:none;color:var(--fg);font:inherit;font-size:var(--fs);outline:none}
.kc-f .kc-cc{flex:none;background:none;border:0;padding:0;color:var(--acc);font-weight:600;font-size:var(--min-fs)}
.kc-la{min-height:40px;color:var(--mut);font-size:var(--fs)}.kc-la span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kc-la b{font-weight:600;color:var(--fg)}
.kc kit-msg{min-height:160px;padding:var(--s3);border:0;background:none;font:inherit;font-size:var(--fs);line-height:1.5;outline:none}
.kc-fl{margin:0 var(--s3) var(--s3);padding:var(--s2) var(--s3);border-radius:var(--radius);background:var(--warnbg);color:var(--warn);font-size:var(--min-fs);display:grid;gap:var(--s1)}
.kc-fl[hidden]{display:none}
.kc-g{border-top:1px solid var(--line);border-bottom:0}
.kc-ac{display:flex;align-items:center;gap:var(--s2);padding:var(--s3);border-top:1px solid var(--line)}
.kc-ac .btn{display:inline-flex;align-items:center;gap:var(--s1);padding:0 var(--btn-px);border:1px solid var(--acc);font-weight:600;white-space:nowrap}
.kc-ac .btn.ghost{border-color:var(--line)}.kc-ac .btn.ghost:hover{color:var(--fg)}
.kc-ac .btn:disabled{opacity:.5;cursor:default}
.kc-ac .btn[hidden]{display:none}.kc-ac .btn.sq{width:var(--btn-h);padding:0;justify-content:center;flex:none}.kc-ac .btn.arm{background:var(--ok);border-color:var(--ok)}
.kc-st{flex:1;min-width:0;color:var(--mut);font-size:var(--min-fs);line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.kc{container-type:inline-size}@container (max-width:420px){.kc-ac{flex-wrap:wrap}.kc-st{order:-1;flex-basis:100%}.kc-st:empty{display:none}.kc-ac .sq{margin-left:auto}}
.kc-st.err{color:var(--err)}.kc-st.ok{color:var(--ok)}
.kc-x{display:inline-flex;align-items:center;justify-content:center;width:var(--btn-h);height:var(--btn-h);border:0;border-radius:var(--radius);background:none;color:var(--mut)}.kc-x:hover{background:var(--card);color:var(--fg)}
.kc-x svg,.kc-ac svg{width:var(--ic);height:var(--ic)}`;document.head.appendChild(s)}
 const XI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  SEND='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  DR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h10l4 4v14H5z"/><path d="M9 13h6"/></svg>';
 const FACTS=()=>`\n\nToday is ${new Date().toDateString()}. An accepted invite or a calendar entry only shows a meeting was planned. Say Andy and the recipient met or spoke only if a note, a later email or Andy's own words say so, and never make up what was said. If it isn't clear, write the email so it holds either way.`;
 function open(host,o){
  style();const S=o.state,SW=o.replyThreadId?'Send reply':'Send';
  if(!S.init){S.init=1;S.to=(o.to||[]).join(', ');S.cc='';S.subject=o.subject||'';S.body='';S.flags=[];S.msg='';S.cls='';S.ccOn=false;S.guide='';S.said=[];S.dr=0;
   pairs.last(o.key,o.proj).then(r=>{if(r&&!S.body&&!S.touched){S.body=r.final_text||'';S.subject=S.subject||r.subject||'';S.claude=r.claude_text||'';S.dr=S.claude?1:0;draw()}})}
  const HI=/^\s*(hi|hey|hello|dear|thanks)\b/i,ready=()=>{const t=S.body.trim();return !!t&&!!(S.dr||t.length>=40||HI.test(t))};   /* an email worth sending: Claude's draft, 40+ characters (as in Inbox), or his own text that opens like an email */
  function draw(){
   /* Reply or new email is said in the heading and on the button (Andy 23 Dec 2026: he couldn't tell from the panel) */
   const gl='Changes to draft (eg shorter, we never had the coffee)',ph=X.sampler()?`Guidance for Claude to create the ${o.replyThreadId?'reply':'email'}, or write it yourself`:'Write the email';
   host.innerHTML=`<div class="kc" role="group" aria-label="Email ${E(o.name)}">
    <div class="kc-hd">${o.replyThreadId?`Reply to ${E(o.name)}<a class="kc-th" href="https://mail.google.com/mail/?authuser=andrewtshannon@gmail.com#all/${E(o.replyThreadId)}" target="_blank" rel="noopener">See thread ↗</a>`:`New email to ${E(o.name)}`}<button class="kc-x" data-kc="x" title="Close (the draft stays saved)" aria-label="Close compose">${XI}</button></div>
    <div class="kc-f"><label for="kc-to">To</label><input id="kc-to" data-kf="to" value="${E(S.to)}" autocomplete="off" spellcheck="false">${S.ccOn?'':'<button class="kc-cc" data-kc="cc">Cc</button>'}</div>
    ${S.ccOn?`<div class="kc-f"><label for="kc-cc">Cc</label><input id="kc-cc" data-kf="cc" value="${E(S.cc)}" autocomplete="off" spellcheck="false"></div>`:''}
    ${o.replyThreadId?'':`<div class="kc-f"><label for="kc-sub">Subject</label><input id="kc-sub" data-kf="subject" value="${E(S.subject)}"></div>`}
    ${o.replyThreadId&&o.last?`<div class="kc-f kc-la" title="${E(o.last.text)}"><label>Last</label><span><b>${E(o.last.who)}</b>${o.last.when?' · '+E(o.last.when):''} · ${E(o.last.text)}</span></div>`:''}
    <kit-msg data-kf="body" aria-label="Message" placeholder="${ph}">${E(S.body)}</kit-msg>
    ${X.sampler()&&S.dr?`<div class="kc-f kc-g"><input data-kf="guide" value="${E(S.guide)}" placeholder="${gl}" aria-label="${gl}" autocomplete="off" ${S.busy?'disabled':''}></div>`:''}
    <div class="kc-fl" ${S.flags.length?'':'hidden'}>${S.flags.map(f=>`<div>${E(f)}</div>`).join('')}</div>
    <div class="kc-ac"><button class="btn${ready()?' ghost':''}" data-kc="write" ${S.busy||!X.sampler()?'disabled':''} title="${X.sampler()?'Claude writes it from the history and what you typed':'Claude isn\'t available on this page'}">${S.dr?'Revise':'Draft'}</button>
     <span class="kc-st ${S.cls}" role="status" title="${E(S.msg)}">${E(S.msg)}</span>
     <button class="btn ghost sq" data-kc="draft" title="Save to Gmail drafts" aria-label="Save to Gmail drafts" ${S.busy?'disabled':''} ${ready()?'':'hidden'}>${DR}</button>
     <button class="btn${S.armed?' arm':''}" data-kc="send" ${S.busy?'disabled':''} ${ready()?'':'hidden'}>${SEND}${S.armed?(o.replyThreadId?'Confirm reply':'Confirm send'):SW}</button></div></div>`;
  }
  const say=(m,c)=>{S.msg=m;S.cls=c||'';const s=host.querySelector('.kc-st');if(s){s.textContent=m;s.title=m;s.className='kc-st '+(c||'')}};
  let tm=0;
  host.oninput=e=>{const k=e.target.dataset.kf;if(!k)return;S[k]=e.target.value;if(k==='guide')return;S.touched=1;if(S.armed||S.flags.length){S.armed=false;S.flags=[];const b=host.querySelector('[data-kc=send]');if(b){b.classList.remove('arm');b.innerHTML=SEND+SW}const f=host.querySelector('.kc-fl');if(f)f.hidden=true}
   if(k==='body'){const on=ready();host.querySelectorAll('[data-kc=send],[data-kc=draft]').forEach(b=>{b.hidden=!on});host.querySelector('[data-kc=write]').classList.toggle('ghost',on)}
   clearTimeout(tm);tm=setTimeout(()=>{pairs.edit(o.key,{proj:o.proj,recipient:o.name,subject:S.subject,text:S.body,channel:o.channel||'email'});if(!S.armed&&!S.busy)say('Draft saved')},800)};
  host.onkeydown=e=>{const k=e.target.dataset.kf;if(e.key==='Enter'&&!e.isComposing&&((k==='guide'&&S.guide.trim())||(k==='body'&&!e.shiftKey&&!S.dr&&S.body.trim()&&X.sampler()&&!HI.test(S.body)))){e.preventDefault();const b=host.querySelector('[data-kc=write]');if(b&&!b.disabled)b.click()}};
  host.onclick=async e=>{const b=e.target.closest('[data-kc]');if(!b)return;const a=b.dataset.kc;
   if(a==='x'){clearTimeout(tm);if(S.touched)pairs.edit(o.key,{proj:o.proj,recipient:o.name,subject:S.subject,text:S.body,channel:o.channel||'email'});o.onClose&&o.onClose();return}
   if(a==='cc'){S.ccOn=true;draw();const c=host.querySelector('#kc-cc');c&&c.focus();return}
   if(a==='write'){const sm=X.sampler();if(!sm)return;S.busy=1;S.flags=[];S.armed=false;draw();say('Claude is writing…');
    try{const rough=S.body.trim(),g=S.dr?S.guide.trim():rough,said=g?[...S.said,g]:S.said,p=await o.prompt(rough,S.subject)+FACTS()+(said.length?`\n\nANDY'S GUIDANCE FOR THIS EMAIL (newest last). It wins over everything above, the history and the current draft included. Where it corrects a fact, drop every line that relied on the wrong one, and never mention the correction itself unless he asks:\n${said.map(x=>'- '+x).join('\n')}`:'');const out=await sm(p,{modelTier:"default",cache:false});
     let t=String(out.text||'').trim(),sub='';const m=t.match(/^\s*subject:\s*(.+)\n+/i);if(m){sub=m[1].trim();t=t.slice(m[0].length).trim()}
     S.body=t;S.claude=t;S.dr=1;S.said=said;S.guide='';if(sub&&!S.subject.trim())S.subject=sub;S.busy=0;draw();say('Draft from Claude');
     pairs.out(o.key,{proj:o.proj,recipient:o.name,subject:S.subject,text:t,channel:o.channel||'email'});
    }catch(err){S.busy=0;draw();say("Couldn't write the draft"+(err&&err.code==='rate_limited'?' (busy, try in a minute)':'')+'.','err')}return}
   const to=split(S.to),cc=split(S.cc);
   if(!to.length||!to.every(okm)||!cc.every(okm)){say('Add a valid To email first.','err');return}
   if(!S.body.trim()){say('Write the message first.','err');return}
   const input={to,...(cc.length?{cc}:{}),subject:S.subject,body:S.body};if(o.replyThreadId)input.replyThreadId=o.replyThreadId;
   if(a==='draft'){S.busy=1;draw();say('Saving to Gmail drafts…');
    try{const r=await gmail('draft',input);S.busy=0;draw();say('Saved in Gmail drafts.','ok');pairs.final(o.key,{proj:o.proj,recipient:o.name,subject:S.subject,text:S.body,channel:o.channel||'email'},'saved');o.onDraft&&o.onDraft(r)}
    catch(err){S.busy=0;draw();say('Gmail draft failed: '+((err&&(err.message||err.code))||'unknown')+'.','err')}return}
   if(a==='send'){
    if(!S.armed){S.busy=1;draw();say('Checking message…');const fl=(await bounced([...to,...cc])).map(x=>x+': this address bounced, so Send is blocked. Find a new address first.').concat(await checks(S.body,{name:o.name,firm:o.firm,context:(o.context?await o.context():'')+(S.said.length?'\nAndy says: '+S.said.join('; '):'')}));
     S.busy=0;S.flags=fl;S.armed=true;draw();say(fl.length?'See the notes above, or confirm to send anyway.':'✓ Checked, nothing flagged.',fl.length?'err':'');return}
    if(window.kitStyle)kitStyle.learn(S.flags,X.src);
    S.busy=1;S.armed=false;draw();say('Sending…');
    try{const r=await gmail('send',input);pairs.final(o.key,{proj:o.proj,recipient:o.name,subject:S.subject,text:S.body,channel:o.channel||'email'},'sent');
     const sent={to,cc,subject:S.subject,body:S.body};S.init=0;S.busy=0;S.dr=0;S.sentMsg=`Sent to ${to.join(', ')}`;o.onSent&&o.onSent(r,sent)}
    catch(err){S.busy=0;draw();say(err&&err.queued?err.message+'.':'Failed: '+((err&&(err.message||err.code))||'unknown')+'. Nothing sent.','err')}}
  };
  draw();
 }
 return {setup,pairs,mech,lastLook,checks,bounced,gmail,open};
})();
/*COMPOSE:end*/
