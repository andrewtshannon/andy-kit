/*KIT-UTIL:v1 start. Small helpers every page needs, one copy (Andy 20 Dec 2026: five pages kept their own escape, in three versions, and one printed "undefined" in blank cells). Change it once in andy-kit (kit-util.js), then sync every page.
 kitEsc(s) -> s safe to put in HTML text or a quoted attribute (& < > " ' escaped; null and undefined become ""). KIT-TABLE uses the same function.
 kitUrl(u) -> u if it is an http(s) link, else "" (links built from data, Code Guide s6).*/
(function(){
 window.kitEsc=window.kitEsc||function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
 window.kitUrl=function(u){u=String(u==null?"":u).trim();return /^https?:\/\//i.test(u)?u:"";};
})();
/*KIT-UTIL:end*/
