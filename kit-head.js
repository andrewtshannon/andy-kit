/*KIT-HEAD:v2 start. The one page header for every table page (Design Guide s11, Andy 4 Dec 2026); no page keeps its own header markup. Call h=kitHead(bar,{label:"contacts",placeholder,onInput,menu,chips}) once. bar = the header row element; whatever the page already put inside it (list dropdown, view buttons) is the extra-controls slot and stays between the count and the icons. The block adds the count (id khn, "N contacts" / "n of N contacts"; h.n is the element, set h.n.title for hover stats), then at the right a 36px search icon that rolls out into the field on click only, never on hover (Design Guide s11, Andy 17 Dec 2026; stable wrapper #qw, Esc clears, field id q, onInput(value) fires on typing and on Esc) and a 36px Settings icon (#setb, menu #setm) whose menu holds o.menu (page toggles, HTML) then the table Columns list (#setcols: pass h.cols as opts.controls with opts.inline:true to kitTable2). o.chips = the chips row element (default bar): it gets the shared flex row; put the pager slot (a .kh-pg element holding .kh-b.pg buttons and a .prog label) and the chips (.chip, aria-pressed) in it; view buttons use .vt. Also owns shared chip/.vt, .badge tag and pager styles, the compact page top (.wrap 8px gap and top padding, size container) and the container queries (1000px: Settings label hidden; 640px: tighter chips and padding, count label hidden), so a page carries no header CSS. One line (Andy 18 Dec 2026): in the top strip the row never wraps; mark the page's less-used filters data-fold and they move to the top of the Settings menu when the row can't fit (h.fit() re-checks). Returns {fit,n,q,cols,count(n,total)}. Copy this block unchanged into each page; change it once in the kit, then sweep.*/
(function(){
var css=".wrap{gap:var(--s2);padding-top:var(--s2);container-type:inline-size}.kh-bar.kh-strip{flex:1;min-width:0;margin:0;padding:0 var(--s2) 0 0;border:0;background:none;position:static}"
+".kh-bar{display:flex;flex-wrap:wrap;gap:var(--s2);align-items:center}.kh-bar.kh-strip{flex-wrap:nowrap}.kh-bar.kh-strip.kh-measure>*{flex-shrink:0}.kh-bar.kh-strip.kh-wrap{flex-wrap:wrap}.kh-bar.kh-chips{margin-top:calc(var(--s1)*-2);flex-wrap:nowrap;overflow-x:auto;min-width:0;scrollbar-width:none}.kh-bar.kh-chips::-webkit-scrollbar{display:none}.kh-chips>*{flex:none}"
+".kh-fold{display:flex;flex-direction:column;gap:var(--s2);padding:var(--s1) var(--s2) var(--s2);margin-bottom:var(--s1)}.kh-fold[hidden]{display:none}.kh-fold select,.kh-fold .mini{max-width:none;width:100%}"
+".kh-n{color:var(--muted);font-size:var(--min-fs);margin-right:var(--s1);white-space:nowrap;font-variant-numeric:tabular-nums}.kh-n b{color:var(--fg);font-weight:600}"
+".chip,.vt{background:transparent;color:var(--muted);border:1px solid var(--line);border-radius:var(--radius-pill);padding:var(--s1) var(--s3);font:500 var(--min-fs) var(--sans);cursor:pointer;display:inline-flex;align-items:center;gap:var(--s2)}.chip[aria-pressed=true],.vt[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}.kh-pg{display:inline-flex;align-items:center;gap:var(--s2);min-height:36px}.kh-pg .prog{margin:0;color:var(--muted);font-size:var(--min-fs);white-space:nowrap}.kh-b.pg{padding:0 var(--s2);min-width:2.2em;font-size:var(--min-fs)}.kh-b[disabled]{opacity:.5;cursor:not-allowed}"
+".badge{display:inline-block;font:600 var(--min-fs) var(--sans);padding:var(--tag-pad);border-radius:var(--radius-pill);border:1px solid currentColor;white-space:nowrap}"
+".kh-b{display:inline-flex;align-items:center;justify-content:center;gap:var(--s2);height:36px;min-width:36px;box-sizing:border-box;border-radius:var(--radius);padding:0 var(--btn-px);font:600 var(--min-fs) var(--sans);cursor:pointer;background:transparent;color:var(--muted);border:1px solid var(--line)}.kh-b:hover{color:var(--fg)}.kh-b svg{width:16px;height:16px;flex:none}"
+"#qw{position:relative;display:inline-flex;align-items:center;margin-left:auto;flex:none;width:36px;height:36px}"
+"#qw #q{position:absolute;right:0;top:0;height:36px;z-index:4;box-sizing:border-box;width:0;min-width:0;padding:0;border:0;opacity:0;pointer-events:none;transition:width .15s,opacity .15s;color:var(--fg);border-radius:var(--radius);font:var(--min-fs) var(--sans)}"
+"#qw.open #q{width:min(220px,calc(100cqw - 24px));padding:0 var(--btn-px) 0 34px;border:1px solid var(--line);opacity:1;pointer-events:auto;background:var(--panel) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23a3abb8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\") no-repeat 10px center}"
+"#qb{padding:0;width:36px}#qw.open #qb{visibility:hidden}"
+"#setw{position:relative;display:inline-flex;flex:none}#setm{min-width:240px}.kh-sh{font-size:var(--min-fs);color:var(--mut);padding:var(--s1) var(--s2) 0}#setcols{display:grid;gap:var(--s1)}"
+"@container (max-width:1000px){.stl{display:none}#setb{padding:0;width:36px}}"
+"@container (max-width:640px){.chip,.vt{padding:var(--s1) var(--s2);font-size:var(--min-fs)}.kh-bar{gap:var(--s1)}.kh-n .pl{display:none}.wrap{padding-left:var(--s2);padding-right:var(--s2)}}";
var st=document.createElement("style");st.id="kit-head-css";st.textContent=css;document.head.appendChild(st);
var SRCH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
var GEAR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
window.kitHead=function(bar,o){
 o=o||{};var d=document,$=function(i){return d.getElementById(i);};
 bar.classList.add("kh-bar");(o.chips||bar).classList.add("kh-bar");if(o.chips)o.chips.classList.add("kh-chips");
 /* One row (Andy, 18 Dec 2026): the header row moves into claude.ai's top strip beside Home, so Home and the page controls share a line. o.strip:false keeps it in the page; with no strip the row stays put. */
 var hd=d.querySelector("claude-header");if(hd&&o.strip!==false&&!bar.closest("claude-header")){hd.classList.add("kh-host");hd.appendChild(bar);bar.classList.add("kh-strip");}
 var n=d.createElement("span");n.className="kh-n";n.id="khn";n.setAttribute("data-kv-in","table cards");n.setAttribute("aria-live","polite");bar.insertBefore(n,bar.firstChild);
 bar.insertAdjacentHTML("beforeend",'<span id="qw"><button type="button" class="kh-b" id="qb" aria-label="Search" title="Search">'+SRCH+'</button><input id="q" type="search" placeholder="'+(o.placeholder||"Search")+'" aria-label="Search"></span>'
  +'<span id="setw"><button type="button" class="kh-b" id="setb" aria-haspopup="true" aria-expanded="false">'+GEAR+'<span class="stl">Settings</span></button><div class="kt-menu" id="setm" hidden>'+(o.menu||"")+'<div class="kh-sh">Table columns</div><div id="setcols"></div></div></span>');
 /* Home icon (HOME block) moves beside Settings, left of it (Andy 20 Dec 2026: "I don't think I'm going to use it too often"); it takes the header icon style. Pages without KIT-HEAD keep it top left. */
 var hm=d.querySelector("a.hm");if(hm){hm.removeAttribute("style");hm.classList.add("kh-b");hm.style.padding="0";hm.style.width="36px";hm.style.textDecoration="none";bar.insertBefore(hm,$("setw"));}
 var qw=$("qw"),q=$("q"),sb=$("setb"),sm=$("setm");
 var sync=function(){qw.classList.toggle("open",!!q.value||d.activeElement===q);};
 q.addEventListener("input",function(){sync();if(o.onInput)o.onInput(q.value);});
 $("qb").addEventListener("click",function(){qw.classList.add("open");q.focus();});
 q.addEventListener("focus",sync);q.addEventListener("blur",function(){setTimeout(sync,0);});
 q.addEventListener("keydown",function(e){if(e.key==="Escape"){q.value="";q.blur();sync();if(o.onInput)o.onInput("");}});
 sb.addEventListener("click",function(e){e.stopPropagation();sm.hidden=!sm.hidden;sb.setAttribute("aria-expanded",!sm.hidden);});
 d.addEventListener("click",function(e){if(!$("setw").contains(e.target)){sm.hidden=true;sb.setAttribute("aria-expanded","false");}});
 /* One line (Design Guide 11, Andy 18 Dec 2026): the top row never wraps. When it can't fit, items the page marks data-fold (its less-used filters) move, last first, to the top of the Settings menu, and back when there is room. If it still can't fit, the row wraps as a last resort. */
 var fz=d.createElement("div");fz.className="kh-fold";fz.hidden=true;sm.insertBefore(fz,sm.firstChild);
 var busy=false,fit=function(){if(busy)return;busy=true;mo.disconnect();
  [].slice.call(fz.children).forEach(function(x){if(x._kh&&x._kh.parentNode){x._kh.parentNode.insertBefore(x,x._kh);x._kh.remove();}});
  bar.classList.remove("kh-wrap");bar.classList.add("kh-measure");   /* measure at natural widths, so filters fold before they get squeezed */
  var f=[].slice.call(bar.querySelectorAll("[data-fold]")).reverse();
  while(bar.scrollWidth>bar.clientWidth+1&&f.length){var x=f.shift(),ph=d.createComment("fold");x.parentNode.insertBefore(ph,x);x._kh=ph;fz.insertBefore(x,fz.firstChild);}
  bar.classList.remove("kh-measure");if(bar.scrollWidth>bar.clientWidth+1)bar.classList.add("kh-wrap");
  fz.hidden=!fz.children.length;mo.observe(bar,{childList:true,subtree:true});busy=false;};
 var mo=new MutationObserver(function(){requestAnimationFrame(fit);});
 if(window.ResizeObserver)new ResizeObserver(function(){requestAnimationFrame(fit);}).observe(bar);
 mo.observe(bar,{childList:true,subtree:true});setTimeout(fit,0);
 return {fit:fit,n:n,q:q,cols:$("setcols"),count:function(c,t){var ac=(o.chips||bar).querySelector('.chip[data-f="all"]');if(ac){n.style.display="none";ac.textContent="All - "+c;return;}n.style.display="";n.innerHTML="<b>"+c+"</b><span class=\"pl\">"+(t!=null&&t!==c?" of "+t:"")+" "+(o.label||"rows")+"</span>";}};
};
})();
/*KIT-HEAD:end*/
