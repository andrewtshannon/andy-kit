/*KIT-UTIL:v1 start. Small helpers every page needs, one copy (Andy 20 Dec 2026: five pages kept their own escape, in three versions, and one printed "undefined" in blank cells). Change it once in andy-kit (kit-util.js), then sync every page.
 kitEsc(s) -> s safe to put in HTML text or a quoted attribute (& < > " ' escaped; null and undefined become ""). KIT-TABLE uses the same function.
 kitUrl(u) -> u if it is an http(s) link, else "" (links built from data, Code Guide s6).
 Dates, one style on every page (Andy 21 Dec 2026: Firms said "3d ago", Home "3 days ago", Inbox "Dec 20, 10:44 AM"; Writing Guide 8.1 short dates). Each takes an ISO time, a YYYY-MM-DD day (read as that local day) or a Date; a blank or bad value gives "".
 kitDate(x) -> "20 Dec", with the year when it isn't this year ("3 Jun 2025"). kitTime(x) -> "10:44" (24-hour). kitWhen(x) -> kitTime today, else kitDate (lists of emails). kitAgo(x) -> "today", "1d ago" .. "30d ago", "2mo ago", "1y ago" (whole local days; a future date says "today").
 kitSaved.get(key,days) / kitSaved.set(key,value) -> the last good copy of a page's data, kept in this browser (Andy 22 Dec 2026: "anything else we can speed up?"). A page draws it at once, then the live data replaces it. Save only live data, never an error. get gives null when there is none or it is older than days (default 7); copies over 30 days old are cleared. The database stays the one home.
 kitPlace(key) -> {get(),set(o)}: where Andy is on the page (open item, tab, filter), kept for this tab only, so a reload, his own or a new version of the page, brings him back to it (24 Dec 2026; Firms had it, Inbox, Intros, Sequences and Sweeps went back to the start). A new tab starts fresh. set(null) forgets.
 kitHold(el,on) -> greys and blocks the buttons and boxes inside el while a saved copy shows, so nobody acts on old data; links still work.
 kitIcon(name,size) -> one SVG icon as HTML, the one copy of each (Andy 21 Dec 2026: the LinkedIn mark was pasted on 4 pages, Archive and Trash on 2). Names: li (LinkedIn), arch (archive box), del (trash can). size (px number) sets width and height; leave it out and CSS sizes it. Colour follows the text (currentColor).*/
(function(){
 window.kitEsc=window.kitEsc||function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
 window.kitUrl=function(u){u=String(u==null?"":u).trim();return /^https?:\/\//i.test(u)?u:"";};
 var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 var pd=function(x){if(x==null||x==="")return null;if(x instanceof Date)return isNaN(x)?null:x;var s=String(x),m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/),d=m?new Date(+m[1],m[2]-1,+m[3]):new Date(s);return isNaN(d)?null:d;};
 var day0=function(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());};
 window.kitDate=function(x){var d=pd(x);if(!d)return "";return d.getDate()+" "+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?" "+d.getFullYear():"");};
 window.kitTime=function(x){var d=pd(x);if(!d)return "";var p=function(n){return (n<10?"0":"")+n;};return p(d.getHours())+":"+p(d.getMinutes());};
 window.kitWhen=function(x){var d=pd(x);if(!d)return "";return day0(d).getTime()===day0(new Date()).getTime()?kitTime(d):kitDate(d);};
 var ICN={li:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM10 9.5h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5.1c0-1.22-.02-2.79-1.7-2.79-1.7 0-1.96 1.33-1.96 2.7V21h-4z"/></svg>',arch:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/></svg>',del:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'};
 window.kitIcon=function(n,sz){var s=ICN[n]||"";return sz?s.replace("<svg ",'<svg width="'+sz+'" height="'+sz+'" '):s;};
 var KDB=null,kdb=function(){return KDB||(KDB=new Promise(function(ok,no){var r=indexedDB.open("kit-saved",1);r.onupgradeneeded=function(){r.result.createObjectStore("kv");};r.onsuccess=function(){ok(r.result);setTimeout(function(){try{var c=r.result.transaction("kv","readwrite").objectStore("kv").openCursor();c.onsuccess=function(){var q=c.result;if(!q)return;if(!q.value||Date.now()-q.value.at>30*864e5)q.delete();q.continue();};}catch(e){}},8000);};r.onerror=function(){no(r.error);};}));};
 window.kitSaved={
  get:function(k,days){return kdb().then(function(d){return new Promise(function(ok){var q=d.transaction("kv").objectStore("kv").get(k);q.onsuccess=function(){var x=q.result;ok(x&&Date.now()-x.at<(days||7)*864e5?x.v:null);};q.onerror=function(){ok(null);};});}).catch(function(){return null;});},
  set:function(k,v){return kdb().then(function(d){d.transaction("kv","readwrite").objectStore("kv").put({at:Date.now(),v:v},k);}).catch(function(){});}
 };
 window.kitPlace=function(k){k="place:"+k;return {get:function(){try{return JSON.parse(sessionStorage.getItem(k)||"null")||{};}catch(e){return {};}},set:function(o){try{o?sessionStorage.setItem(k,JSON.stringify(o)):sessionStorage.removeItem(k);}catch(e){}}};};
 window.kitHold=function(el,on){if(el)el.classList.toggle("kit-hold",!!on);};
 window.kitAgo=function(x){var d=pd(x);if(!d)return "";var n=Math.round((day0(new Date())-day0(d))/864e5);return n<=0?"today":n<31?n+"d ago":n<365?Math.round(n/30)+"mo ago":Math.round(n/365)+"y ago";};
})();
/*KIT-UTIL:end*/
