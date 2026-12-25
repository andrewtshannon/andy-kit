/*KIT-REPORT:v1 start. The Report a problem button on every CRM page (Andy 25 Dec 2026: "lets build it ... and see if I use it - if not we can always make a setting to hide the help button"). A file beside each page, <script src="kit-report.js"></script> just before the page's own script (after DB, GAPI and KIT-UTIL). Change it once in andy-kit, run the tests, then publish_files with that one file on every page. Spec: PodVC doc claude/report-problem-handoff.md.
 kitReport.page(name,open,o) once, right after kitHead(...). open() -> what is on screen now, ids only, eg {thread:"18f.."} or {firm:"f_..",person:"p_.."}, plus mail:{key,text,to,subject} when an email is being written (key = its draft_pairs / kitCompose key). On a page with no KIT-HEAD (Home) o.host = the row that gets the icon and a small Settings menu.
 A click opens one box. Save writes one row to D1 reports in one call: page, version (the page's own address when it carries one), time, his words, and ctx {open, draft {key, subject, to, text, claude = Claude's original from draft_pairs, check = the kitCompose.reviewed notes for that exact text}, errors, width, height}. A second Save after "no answer" updates the same row (tok), so nothing doubles. His words stay in the box until they are saved, also through a reload (this tab only).
 Errors: the last 20 in memory only, from script errors and failed kitDB and kitG calls, addresses, keys and link details taken out. A received email is only ever its thread id.
 Settings > Show report button: page_prefs 'help-button' {on}, one switch for every page (other open pages follow on their next load); the browser keeps a copy so the icon doesn't flash. kitReport.open() reads and done(id,on) closes or reopens rows, for the list on Home. fixUrl(id) starts a chat with the number only; that chat is outside the PodVC project (claude.ai has no link that starts one inside it, tried 25 Dec 2026), so it names the database and the README, which any chat can reach.*/
(function(){
 if(window.kitReport)return;
 var d=document,PK="help-button",LK="kit:help",MAX=20,errs=[],seen=new WeakSet(),pg={name:"",open:null},btn=null,box=null,back=null,ctx=null,P=kitPlace("report"),busy=false;
 /* ---- the last errors ---- */
 var clean=function(s){return String(s==null?"":s).replace(/[^\s@<>"'(]+@[^\s@<>"')]+/g,"[address]").replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g,"$1").replace(/\bBearer\s+\S+/gi,"[key]").replace(/[A-Za-z0-9_\-]{24,}/g,"[id]").replace(/\s+/g," ").slice(0,200);};
 var note=function(what,e){try{if(e&&typeof e==="object"){if(seen.has(e))return;seen.add(e);}var m=(e&&e.message)||e||"",x=e&&e.detail&&String(e.detail).match(/"message":"([^"]+)"/);
  errs.push({at:new Date().toISOString(),what:what,msg:clean(m)+(e&&e.code?" ("+clean(e.code)+")":"")+(x?": "+clean(x[1]):"")});if(errs.length>MAX)errs.shift();}catch(z){}};
 window.addEventListener("error",function(e){if(e.message)note("script error, line "+(e.lineno||"?"),e.error||e.message);});
 window.addEventListener("unhandledrejection",function(e){note("unhandled",e.reason);});
 /* hears a failed call and passes the same error on, so the page handles it exactly as before */
 var hear=function(o,k,name){if(!o||!o[k])return;var f=o[k];o[k]=function(){var a=arguments;return Promise.resolve(f.apply(this,a)).catch(function(e){note(name(a),e);throw e;});};};
 hear(window.kitDB,"q",function(){return "database read";});hear(window.kitDB,"batch",function(a){return "database "+(a[1]||"save");});
 hear(window.kitG,"call",function(a){return a[0]+" "+a[1];});
 /* ---- what is on screen ---- */
 var look=function(){var c={open:{},width:innerWidth,height:innerHeight};
  try{var o=Object.assign({},pg.open?pg.open():null),m=o.mail;delete o.mail;c.open=o;
   if(m&&String(m.text||"").trim()){var t=String(m.text),r=window.kitCompose?kitCompose.reviewed(m.key,t.trim()):null;
    c.draft={key:m.key,subject:m.subject||"",to:m.to||"",text:t,claude:null,check:r?{flags:r.flags,edits:r.edits.map(function(x){return {find:x.find,replace:x.replace,why:x.why,done:x.gone||""};}),ok:r.ok}:null};}
  }catch(e){c.lookFailed=clean(e&&e.message);}
  return c;};
 var ver=function(){var m=(location.pathname+location.search).match(/\d{10}-[0-9a-f]{4}/);return m?m[0]:null;};
 var save=async function(words,tok,c){
  c=Object.assign({},c,{errors:errs.slice()});var k=c.draft&&c.draft.key;
  var r=await kitDB.batch([["INSERT INTO reports (tok,at,who,page,version,words,ctx,state) VALUES (?,strftime('%Y-%m-%dT%H:%M:%SZ','now'),'andy',?,?,?,?,'open') ON CONFLICT(tok) DO UPDATE SET words=excluded.words,ctx=excluded.ctx",[tok,pg.name,ver(),words,JSON.stringify(c)]],
   k?["UPDATE reports SET ctx=json_set(ctx,'$.draft.claude',(SELECT claude_text FROM draft_pairs WHERE thread_id=? AND status!='sent' ORDER BY updated DESC LIMIT 1)) WHERE tok=?",[k,tok]]:null,
   ["SELECT id FROM reports WHERE tok=?",[tok]]],"report");
  var row=r[r.length-1][0];return row?row.id:null;};
 /* ---- the icon and its box ---- */
 var css=d.createElement("style");css.id="kit-report-css";
 css.textContent=".kr-i{display:inline-flex;align-items:center;justify-content:center;flex:none;cursor:pointer}.kr-i.kh-b{width:36px;padding:0}.kr-i.btn{width:var(--btn-h);padding:0}.kr-i svg{width:var(--ic);height:var(--ic);flex:none}"
 +".kr{position:fixed;z-index:60;box-sizing:border-box;width:min(var(--pop-w),calc(100vw - 2*var(--s2)));background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:var(--radius-card);box-shadow:var(--shadow);padding:var(--s3);display:grid;gap:var(--s2);font:var(--fs)/1.45 var(--font)}"
 +".kr label{font-weight:600;font-size:var(--fs)}.kr textarea{box-sizing:border-box;width:100%;min-height:var(--ta);max-height:40vh;field-sizing:content;resize:none;margin:0;padding:var(--s2) var(--btn-px);border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--fg);font:var(--fs)/1.45 var(--font)}"
 +".kr .kr-a{display:flex;align-items:center;gap:var(--s2)}.kr .btn{display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0 var(--btn-px);border:1px solid var(--acc);font:600 var(--btn-fs) var(--font);cursor:pointer}.kr .btn.ghost{border-color:var(--line)}.kr .btn:disabled{opacity:.5;cursor:default}.kr .kr-m{flex:1;min-width:0;font-size:var(--min-fs);color:var(--mut)}.kr .kr-m.err{color:var(--err)}"
 +".kr.kr-ok{width:auto;padding:var(--s2) var(--s3);color:var(--ok);font-size:var(--min-fs)}"
 +".kr-set{display:flex;align-items:center;gap:var(--s2);padding:var(--s1) var(--s2) 0;font-size:var(--min-fs);color:var(--fg);cursor:pointer}.kr-set input{margin:0;width:var(--ic);height:var(--ic);accent-color:var(--acc)}.kr-set .err{color:var(--err)}"
 +".kr-h{position:relative;display:inline-flex;gap:var(--s2);margin-left:auto}";
 d.head.appendChild(css);
 /* a bug, not a ? (Andy 25 Dec 2026: the ? "seems like somewhere to ask a question"); not a flag either, which reads as flagging the email or contact on screen */
 var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 2 1.9 1.9M14.1 3.9 16 2M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20a6 6 0 0 1-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3a6 6 0 0 1-6 6zM12 20v-9"/><path d="M6.5 9A4 4 0 0 1 3 5M6 13H2M3 21a4 4 0 0 1 3.8-4M21 5a4 4 0 0 1-3.5 4M22 13h-4M17.2 17a4 4 0 0 1 3.8 4"/></svg>';
 /* where he was: the box he typed in and the place in its text. A page may redraw that box when it loses focus (Outreach cards), so it is found again by its name and the place is counted in characters */
 var sel=function(a){if(a.id)return "#"+CSS.escape(a.id);var s=a.tagName.toLowerCase();["data-id","data-k","data-kf","data-f","data-ef","name","aria-label"].forEach(function(k){var v=a.getAttribute(k);if(v!=null)s+="["+k+'="'+CSS.escape(v)+'"]';});return s;};
 var mark=function(){var a=d.activeElement;if(!a||a===d.body||a===btn)return null;var o={a:a,s:sel(a)},g=getSelection();
  if(a.isContentEditable&&g.rangeCount&&a.contains(g.anchorNode)){var r=g.getRangeAt(0),q=d.createRange();q.selectNodeContents(a);q.setEnd(r.startContainer,r.startOffset);o.from=q.toString().length;o.to=o.from+r.toString().length;}
  else if("selectionStart" in a)try{o.from=a.selectionStart;o.to=a.selectionEnd;}catch(e){}
  return o;};
 var spotIn=function(el,n){var w=d.createTreeWalker(el,NodeFilter.SHOW_TEXT),t,last=null;while((t=w.nextNode())){last=t;if(n<=t.length)return [t,n];n-=t.length;}return last?[last,last.length]:[el,0];};
 var goBack=function(){var b=back,a;back=null;if(b){a=b.a.isConnected?b.a:null;if(!a)try{var L=d.querySelectorAll(b.s);if(L.length===1)a=L[0];}catch(e){}}
  if(!a){if(btn&&btn.isConnected)btn.focus({preventScroll:true});return;}
  a.focus({preventScroll:true});if(b.from!=null)try{if(a.isContentEditable){var r=d.createRange(),x=spotIn(a,b.from),y=spotIn(a,b.to),g=getSelection();r.setStart(x[0],x[1]);r.setEnd(y[0],y[1]);g.removeAllRanges();g.addRange(r);}else a.setSelectionRange(b.from,b.to);}catch(e){}};
 var put=function(el){if(!el.isConnected)d.body.appendChild(el);var b=btn&&btn.isConnected?btn.getBoundingClientRect():{bottom:0,right:innerWidth};el.style.top=Math.max(0,b.bottom)+"px";el.style.marginTop="var(--s2)";el.style.right=Math.max(0,Math.min(innerWidth-b.right,innerWidth-el.offsetWidth-8))+"px";el.style.maxWidth="calc(100vw - 2*var(--s2))";};
 var close=function(focus){if(!box)return;box.remove();box=null;if(btn)btn.setAttribute("aria-expanded","false");if(focus)goBack();else back=null;};
 var said=function(t){var n=d.createElement("div");n.className="kr kr-ok";n.setAttribute("role","status");n.textContent=t;put(n);setTimeout(function(){n.remove();},2500);};
 var show=function(){
  back=mark();ctx=look();var was=P.get();box=d.createElement("div");box.className="kr";box.setAttribute("role","dialog");box.setAttribute("aria-label","Report a problem");
  box.innerHTML='<label for="krw">What went wrong?</label><textarea id="krw" rows="3"></textarea><div class="kr-a"><button type="button" class="btn" data-kr="save">Save</button><button type="button" class="btn ghost" data-kr="no">Cancel</button><span class="kr-m" role="status"></span></div>';
  var t=box.querySelector("textarea"),m=box.querySelector(".kr-m"),bs=box.querySelector("[data-kr=save]"),tok=was.tok||Date.now().toString(36)+Math.random().toString(36).slice(2,10),me=box;
  t.value=was.w||"";
  var keep=function(){P.set(t.value.trim()?{w:t.value,tok:tok}:null);},go=async function(){
   var w=t.value.trim();if(busy)return;if(!w){m.className="kr-m err";m.textContent="Write a few words first.";t.focus();return;}
   busy=true;bs.disabled=true;t.readOnly=true;m.className="kr-m";m.textContent="Saving…";
   try{var id=await save(w,tok,ctx);P.set(null);if(box===me)close(true);said("Saved"+(id?", report "+id:""));}
   catch(e){bs.disabled=false;t.readOnly=false;m.className="kr-m err";m.textContent="Not saved: "+(e&&e.timeout?"no answer in time":(e&&e.message)||"no answer")+". Your words are still here, press Save again.";if(box!==me)said("Report not saved. Your words are kept: open it again.");}
   finally{busy=false;}};
  /* the page never sees what happens in this box: no shortcut fires, no page handler reads the typing */
  ["keydown","keyup","keypress","input","change","paste","copy","cut","mousedown","pointerdown","focusin","focusout"].forEach(function(k){me.addEventListener(k,function(e){e.stopPropagation();});});
  t.addEventListener("input",keep);
  me.addEventListener("keydown",function(e){if(e.key==="Escape"){if(!busy)close(true);}else if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();go();}});
  me.addEventListener("click",function(e){e.stopPropagation();var a=e.target.closest("[data-kr]");if(!a)return;if(a.dataset.kr==="save")go();else if(!busy){P.set(null);close(true);}});
  put(me);btn.setAttribute("aria-expanded","true");t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length);};
 d.addEventListener("click",function(e){if(box&&!busy&&!box.contains(e.target)&&!(btn&&btn.contains(e.target)))close(false);});
 window.addEventListener("resize",function(){if(box)put(box);});
 /* ---- header icon and the Settings row ---- */
 var on=true;try{on=localStorage.getItem(LK)!=="0";}catch(e){}
 var spot=null;
 var draw=function(){if(!spot)return;if(on&&!btn.isConnected)spot.parentNode.insertBefore(btn,spot);if(!on){close(false);btn.remove();}var c=d.getElementById("krs");if(c)c.checked=on;};
 var flip=function(v){on=v;try{localStorage.setItem(LK,v?"1":"0");}catch(e){}draw();};
 var place=function(o){
  btn=d.createElement("button");btn.type="button";btn.id="krb";btn.title="Report a problem";btn.setAttribute("aria-label","Report a problem");btn.setAttribute("aria-haspopup","dialog");btn.setAttribute("aria-expanded","false");btn.innerHTML=ICON;
  btn.addEventListener("mousedown",function(e){e.preventDefault();});   /* the box he was typing in keeps its place until ours opens */
  btn.addEventListener("click",function(){if(box){if(!busy)close(true);}else show();});
  var sm=d.getElementById("setm");
  if(!sm&&o&&o.host){var h=d.createElement("span");h.className="kr-h";h.innerHTML='<button type="button" class="btn ghost" id="setb" style="padding:0 var(--btn-px);font-weight:600;cursor:pointer" aria-haspopup="true" aria-expanded="false">Settings</button><div class="kt-menu" id="setm" hidden></div>';o.host.appendChild(h);
   spot=h.firstChild;sm=h.lastChild;btn.className="btn ghost kr-i";
   var sh=function(v){sm.hidden=!v;spot.setAttribute("aria-expanded",v);};spot.addEventListener("click",function(){sh(sm.hidden);});d.addEventListener("click",function(e){if(!h.contains(e.target)||(btn.contains(e.target)))sh(false);});}
  else{spot=d.getElementById("setw");btn.className="kh-b kr-i";}
  if(!spot||!sm)return;
  var row=d.createElement("label");row.className="kr-set";row.innerHTML='<input type="checkbox" id="krs"> <span>Show report button</span>';
  var cols=[].filter.call(sm.children,function(x){return x.className==="kh-sh"&&x.nextElementSibling&&x.nextElementSibling.id==="setcols";})[0];sm.insertBefore(row,cols||null);
  row.firstChild.addEventListener("change",async function(e){var v=e.target.checked,s=row.lastChild;s.className="";s.textContent="Show report button";flip(v);try{await kitDB.pref.set(PK,{on:v});}catch(x){flip(!v);s.className="err";s.textContent="Not saved, try again";}});
  draw();
  kitDB.pref.get(PK).then(function(v){flip(!v||v.on!==false);}).catch(function(){});};
 window.kitReport={
  page:function(name,open,o){if(btn)return;pg={name:name,open:open};place(o);},
  errors:errs,
  open:function(){return kitDB.q("SELECT id,at,page,words FROM reports WHERE state='open' ORDER BY id DESC LIMIT 200",[]);},
  done:function(id,back){return kitDB.batch([back?["UPDATE reports SET state='open',done_at=NULL,fixed_by=NULL WHERE id=?",[id]]:["UPDATE reports SET state='done',done_at=strftime('%Y-%m-%dT%H:%M:%SZ','now'),fixed_by='andy' WHERE id=? AND state='open'",[id]]],"report done");},
  fixUrl:function(id){return "https://claude.ai/new?q="+encodeURIComponent("PodVC CRM: fix report "+id+". Read it in the Cloudflare D1 database podvc (table reports, id "+id+"), then follow \"Fix a report\" in the andrewtshannon/andy-kit README. Project doc: claude/report-problem-handoff.md.");}
 };
})();
/*KIT-REPORT:end*/
