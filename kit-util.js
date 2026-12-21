/*KIT-UTIL:v1 start. Small helpers every page needs, one copy (Andy 20 Dec 2026: five pages kept their own escape, in three versions, and one printed "undefined" in blank cells). Change it once in andy-kit (kit-util.js), then sync every page.
 kitEsc(s) -> s safe to put in HTML text or a quoted attribute (& < > " ' escaped; null and undefined become ""). KIT-TABLE uses the same function.
 kitUrl(u) -> u if it is an http(s) link, else "" (links built from data, Code Guide s6).
 Dates, one style on every page (Andy 21 Dec 2026: Firms said "3d ago", Home "3 days ago", Inbox "Dec 20, 10:44 AM"; Writing Guide 8.1 short dates). Each takes an ISO time, a YYYY-MM-DD day (read as that local day) or a Date; a blank or bad value gives "".
 kitDate(x) -> "20 Dec", with the year when it isn't this year ("3 Jun 2025"). kitTime(x) -> "10:44" (24-hour). kitWhen(x) -> kitTime today, else kitDate (lists of emails). kitAgo(x) -> "today", "1d ago" .. "30d ago", "2mo ago", "1y ago" (whole local days; a future date says "today").*/
(function(){
 window.kitEsc=window.kitEsc||function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
 window.kitUrl=function(u){u=String(u==null?"":u).trim();return /^https?:\/\//i.test(u)?u:"";};
 var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 var pd=function(x){if(x==null||x==="")return null;if(x instanceof Date)return isNaN(x)?null:x;var s=String(x),m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/),d=m?new Date(+m[1],m[2]-1,+m[3]):new Date(s);return isNaN(d)?null:d;};
 var day0=function(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());};
 window.kitDate=function(x){var d=pd(x);if(!d)return "";return d.getDate()+" "+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?" "+d.getFullYear():"");};
 window.kitTime=function(x){var d=pd(x);if(!d)return "";var p=function(n){return (n<10?"0":"")+n;};return p(d.getHours())+":"+p(d.getMinutes());};
 window.kitWhen=function(x){var d=pd(x);if(!d)return "";return day0(d).getTime()===day0(new Date()).getTime()?kitTime(d):kitDate(d);};
 window.kitAgo=function(x){var d=pd(x);if(!d)return "";var n=Math.round((day0(new Date())-day0(d))/864e5);return n<=0?"today":n<31?n+"d ago":n<365?Math.round(n/30)+"mo ago":Math.round(n/365)+"y ago";};
})();
/*KIT-UTIL:end*/
