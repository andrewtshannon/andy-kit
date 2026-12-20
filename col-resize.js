/*COL-RESIZE:v1 start. Column resize for plain tables on pages without KIT-TABLE (Andy, 15 Dec 2026: every table in every artifact can have its columns resized). Drag the right edge of any header cell; widths are kept per table in this browser. Works on tables drawn later too. Tables built with KIT-TABLE already resize and are skipped. Change it once in andy-kit (col-resize.js), then sync every page (Inbox, Sequences).*/
(function(){
  const KEY="colw:"+location.pathname;
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}");}catch(e){return {};}};
  const store=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}};
  const st=document.createElement("style");
  st.textContent=".cr-h{position:absolute;top:0;right:-3px;width:7px;height:100%;cursor:col-resize;z-index:2;user-select:none}.cr-h:hover,.cr-h.on{background:currentColor;opacity:.25}";
  document.head.appendChild(st);
  const tkey=(t,i)=>t.id||t.dataset.crKey||("t"+i+":"+[...t.querySelectorAll("th")].map(h=>h.textContent.trim()).join("|").slice(0,80));
  function setup(){
    const saved=load();
    document.querySelectorAll("table").forEach((t,i)=>{
      if(t.closest("[data-kit-table]")||t.classList.contains("kt")||t.dataset.noResize!=null)return;
      const row=t.tHead?t.tHead.rows[0]:t.rows[0];if(!row)return;
      const ths=[...row.cells];if(!ths.length||!ths.some(c=>c.tagName==="TH"))return;
      const k=tkey(t,i),w=saved[k];
      if(w&&w.length===ths.length&&t.dataset.crApplied!==k){t.style.tableLayout="fixed";ths.forEach((c,j)=>{if(w[j])c.style.width=w[j]+"px";});t.dataset.crApplied=k;}
      ths.forEach((c,j)=>{if(c.querySelector(":scope>.cr-h"))return;if(getComputedStyle(c).position==="static")c.style.position="relative";
        const h=document.createElement("span");h.className="cr-h";h.setAttribute("aria-hidden","true");
        h.addEventListener("click",e=>e.stopPropagation());
        h.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();h.setPointerCapture(e.pointerId);h.classList.add("on");
          const widths=ths.map(x=>x.getBoundingClientRect().width);t.style.tableLayout="fixed";ths.forEach((x,n)=>x.style.width=widths[n]+"px");
          const x0=e.clientX,w0=widths[j];
          const mv=ev=>{const nw=Math.max(40,Math.round(w0+ev.clientX-x0));c.style.width=nw+"px";};
          const up=()=>{h.classList.remove("on");h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);
            const o=load();o[k]=ths.map(x=>Math.round(x.getBoundingClientRect().width));store(o);t.dataset.crApplied=k;};
          h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up);});
        h.addEventListener("dblclick",e=>{e.stopPropagation();const o=load();delete o[k];store(o);t.style.tableLayout="";ths.forEach(x=>x.style.width="");delete t.dataset.crApplied;});
        c.appendChild(h);});
    });
  }
  let q=null;const go=()=>{if(q)return;q=requestAnimationFrame(()=>{q=null;try{setup();}catch(e){}});};
  new MutationObserver(go).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
})();
/*COL-RESIZE:end*/
