/*KIT-VIEW:v1 start. One table/cards switch for every page (Andy, 20 Dec 2026: change it once here, not in each page). A page gives each switch button data-kv="table|cards|<other view>", marks any block that belongs to some views with data-kv-in="table cards", and calls kitView(key,{views:[...],on:fn}). Default is the first view (table). V.get() V.is(name) V.set(name) V.order(list): list sorted as the table of the same key, so cards always follow the table order.*/
window.kitView=function(key,o){o=o||{};var vs=o.views||["table","cards"],cur=vs[0],V={};
 V.get=function(){return cur};
 V.is=function(n){return cur===n};
 V.order=function(l){var f=window.kitTable2&&kitTable2.order&&kitTable2.order[key];return f?f(l):l};
 V.paint=function(){[].forEach.call(document.querySelectorAll("[data-kv]"),function(b){b.setAttribute("aria-pressed",b.getAttribute("data-kv")===cur)});[].forEach.call(document.querySelectorAll("[data-kv-in]"),function(e){e.hidden=(" "+e.getAttribute("data-kv-in")+" ").indexOf(" "+cur+" ")<0})};
 V.set=function(n){if(vs.indexOf(n)<0)return;cur=n;V.paint();if(o.on)o.on(n)};
 document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-kv]");if(b)V.set(b.getAttribute("data-kv"))});
 V.paint();return V};
/*KIT-VIEW:end*/
