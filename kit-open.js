/*KIT-OPEN:v1 start. Email opens, one copy for every page that shows them (Firms, Outreach; Andy 23 Dec 2026: "super helpful to know who opened emails"). The podvc.com Worker logs opens of CRM emails to D1 email_track (podvc-site src/opens.js: what counts and why); LeadLoft's old counts sit there too (src 'll', no dates, all unsure). Emails typed straight into Gmail have no row, so no tag.
Use: kitOpen.slot(gmailId) in a sent email's HTML, then kitOpen.fill(root) after drawing: one read for the ids not known yet, and a slot with nothing to say stays hidden (no gap).
 kitOpen.tag(row) -> the tag for an email_track row the page read itself (needs opens, unsure, last_at, n_to, src); "" when never opened. tag(row,"state") uses the page's own tag class instead (Outreach).
 "Opened" = believable; "Opened (unsure)" = only loads a machine, or Andy's own copy, could have made. kitOpen.COLS = the columns to select. Needs DB:v1 and KIT-UTIL; the page's own .tag style.*/
var kitOpen=(function(){
 const COLS="e.gmail_id,e.opens,e.unsure,e.last_at,e.n_to,e.src",M=new Map(),TTL=6e4;   /* M: gmail id -> {at, r: row or null} */
 const say=r=>{const n=+r.opens||+r.unsure||0;if(!n)return null;const sure=+r.opens>0,x=n>1?" "+n+"x":"";
  const many=+r.n_to>1?" Sent to "+r.n_to+" people, so it could be any of them.":"";
  return {sure,text:sure?"Opened"+x:"Opened (unsure)",   /* an unsure count stays in the hover text: it means little and wrapped the tag (24 Dec 2026) */
   why:sure?"Last opened "+kitWhen(r.last_at)+"."+many:r.src==="ll"?"LeadLoft counted "+n+" open"+(n>1?"s":"")+", without dates. Scanners and mail apps open emails too, so it's a hint, not proof.":"Loaded"+x+" by a scanner, Apple Mail or Gmail, or seconds after the send, so it may not be them."+many};};
 const cls=s=>"tag open"+(s.sure?" ok":"");
 const tag=(r,base)=>{const s=r&&say(r);if(!s)return "";const c=base?base:cls(s),m=base&&!s.sure?' style="color:var(--mut);border-color:var(--line)"':"";return '<span class="'+c+'"'+m+' title="'+kitEsc(s.why)+'">'+kitEsc(s.text)+"</span>";};
 const slot=id=>{const h=M.get(String(id)),t=h&&h.r?tag(h.r):"";return t?t.replace("<span ",'<span data-open="'+kitEsc(id)+'" '):'<span data-open="'+kitEsc(id)+'" hidden></span>';};
 async function fill(root){
  const els=[...(root||document).querySelectorAll("[data-open]")],now=Date.now(),want=[...new Set(els.map(e=>e.dataset.open))].filter(id=>id&&!(M.get(id)&&now-M.get(id).at<TTL));
  if(want.length){want.forEach(id=>M.set(id,{at:now,r:(M.get(id)||{}).r||null}));   /* marked first, so a redraw meanwhile never asks twice */
   try{const rows=await kitDB.q("SELECT "+COLS+" FROM json_each(?) j JOIN email_track e ON e.gmail_id=j.value",[JSON.stringify(want.slice(0,500))]);(rows||[]).forEach(r=>M.set(r.gmail_id,{at:now,r}));}
   catch(e){want.forEach(id=>M.delete(id));return;}}   /* no answer: the emails show without tags, the next draw asks again */
  document.querySelectorAll("[data-open]").forEach(e=>{   /* the whole page, not root: the panel may have been redrawn while the read was out (24 Dec 2026) */
   const h=M.get(e.dataset.open),s=h&&h.r&&say(h.r);if(!s)return;e.hidden=false;e.className=cls(s);e.title=s.why;e.textContent=s.text;});
 }
 return {tag,slot,fill,COLS};
})();
/*KIT-OPEN:end*/
