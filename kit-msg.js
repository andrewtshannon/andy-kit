/*KIT-MSG:v1 start. The message box on every page where Andy reads or edits text that goes out (Andy 23 Dec 2026: "yet again, I'm seeing the full URL address", the 5th or 6th time; each page used a plain text box, which can only show a link as code). Change it once in andy-kit (kit-msg.js), then sync every page.
 <kit-msg data-... aria-label="Message" placeholder="..." readonly>[escaped text]</kit-msg> in place of <textarea>. A link stored as [words](https://address) shows as the linked words; hover shows the address, cmd-click (ctrl-click) opens it (a plain click only places the cursor, so a contact's personal link isn't opened by accident). .value reads and writes the stored text, links as [words](address), so saving, checks and the outbox see what a textarea gave them; it fires the same input event, with itself as target. readonly blocks editing.
 Paste keeps links from Gmail, Docs or another box; pasting an address over selected words links them; everything else pastes as plain text.
 kitMsg.html(text) -> the text as safe HTML with links as words (reading only). kitMsg.plain(text) -> "words: address", for WhatsApp and LinkedIn, which can't link words. kitMsg.copy(text) -> copies it with real links where the target takes them, plain elsewhere.*/
(function(){
 if(window.kitMsg)return;
 var RX=/\[([^\[\]\n]+)\] ?\((https?:\/\/[^\s)]+)\)/g,E=function(s){return window.kitEsc(s);};
 var html=function(t){return E(t).replace(RX,function(m,w,u){return '<a href="'+u+'" title="'+u+' (cmd-click to open)" target="_blank" rel="noopener">'+w+"</a>";});};
 var plain=function(t){return String(t==null?"":t).replace(RX,function(m,w,u){return w===u?u:w+": "+u;});};
 /* nodes -> stored text. tight: outside HTML, where line breaks in the source mean nothing */
 var md=function(n,tight){
  if(n.nodeType===3)return tight?n.nodeValue.replace(/[ \t\r\n]+/g," "):n.nodeValue;
  if(n.nodeType!==1&&n.nodeType!==11)return "";
  if(/^(STYLE|SCRIPT|HEAD|META|TITLE)$/.test(n.nodeName))return "";
  if(n.nodeName==="BR")return "\n";
  var s=[].map.call(n.childNodes,function(c){return md(c,tight);}).join("");
  if(n.nodeName==="A"){var u=n.getAttribute("href")||"",w=s.replace(/\s+/g," ").replace(/\[/g,"(").replace(/\]/g,")");if(!w.trim())return s;return /^https?:\/\//i.test(u)?"["+w.trim()+"]("+u.replace(/\s/g,"%20").replace(/\)/g,"%29")+")"+(/\s$/.test(w)?" ":""):s;}
  if(/^(DIV|P|LI|H[1-6]|TR|BLOCKQUOTE)$/.test(n.nodeName))return "\n"+s.replace(/\n$/,"")+(n.nodeName==="P"&&tight?"\n":"");
  return s;
 };
 var clean=function(s){return s.replace(/\u00a0/g," ").replace(/\r\n?/g,"\n");};
 var frag=function(s){var t=document.createElement("template");t.innerHTML=html(s);return t.content;};
 var rng=function(el){var s=getSelection();if(!s.rangeCount)return null;var r=s.getRangeAt(0);return el.contains(r.commonAncestorContainer)?r:null;};
 var fire=function(el){el.dispatchEvent(new InputEvent("input",{bubbles:true}));};
 class KitMsg extends HTMLElement{
  static get observedAttributes(){return ["readonly"];}
  connectedCallback(){
   if(this._on)return;this._on=1;this.setAttribute("role","textbox");this.setAttribute("aria-multiline","true");this.spellcheck=true;
   this.value=this.textContent;this.attributeChangedCallback();
   var el=this;
   el.addEventListener("input",function(){if(!el.textContent.trim()&&!/\n./.test(el.textContent)&&el.value==="")el.textContent="";});
   el.addEventListener("click",function(e){var a=e.target.closest("a");if(!a)return;e.preventDefault();if(e.metaKey||e.ctrlKey)window.open(a.href,"_blank","noopener");});
   var cp=function(e){var r=rng(el);if(!r||r.collapsed)return;var f=r.cloneContents(),a=r.commonAncestorContainer,w=(a.nodeType===3?a.parentNode:a).closest("a"),t=clean(md(f));if(w&&el.contains(w))t="["+t+"]("+w.getAttribute("href")+")";
    e.preventDefault();e.clipboardData.setData("text/plain",plain(t));e.clipboardData.setData("text/html",html(t).replace(/ title="[^"]*"/g,"").replace(/\n/g,"<br>"));e.clipboardData.setData("text/kit-msg",t);
    if(e.type==="cut"&&!el.hasAttribute("readonly")){r.deleteContents();fire(el);}};
   el.addEventListener("copy",cp);el.addEventListener("cut",cp);
   el.addEventListener("paste",function(e){if(el.hasAttribute("readonly"))return;var c=e.clipboardData,r=rng(el);if(!c||!r)return;e.preventDefault();
    var t=c.getData("text/kit-msg"),h=c.getData("text/html"),p=c.getData("text/plain");
    if(!t&&!r.collapsed&&/^\s*https?:\/\/\S+\s*$/.test(p))t="["+clean(r.toString()).replace(/\s+/g," ").trim()+"]("+p.trim()+")";
    if(!t&&/<a\s[^>]*href=["']?https?:/i.test(h))t=clean(md(new DOMParser().parseFromString(h,"text/html").body,true)).replace(/ *\n */g,"\n").replace(/\n{3,}/g,"\n\n").trim();
    t=t||clean(p);if(!t)return;
    r.deleteContents();var f=frag(t),last=f.lastChild;r.insertNode(f);if(last){var s=getSelection(),n=document.createRange();n.setStartAfter(last);n.collapse(true);s.removeAllRanges();s.addRange(n);}
    fire(el);});
  }
  attributeChangedCallback(){if(!this._on)return;var ro=this.hasAttribute("readonly");this.setAttribute("aria-readonly",ro);this.tabIndex=0;if(ro)this.removeAttribute("contenteditable");else{try{this.contentEditable="plaintext-only";}catch(e){this.contentEditable="true";}}}
  get value(){return clean([].map.call(this.childNodes,function(c){return md(c);}).join("")).replace(/^\n(?=\S)/,"").replace(/\n+$/,"");}
  set value(t){this.innerHTML=html(clean(String(t==null?"":t)));}
  select(){var r=document.createRange();r.selectNodeContents(this);var s=getSelection();s.removeAllRanges();s.addRange(r);}
 }
 var st=document.createElement("style");
 st.textContent="kit-msg{display:block;box-sizing:border-box;width:100%;min-height:var(--ta);padding:var(--s2) var(--btn-px);border:1px solid var(--line);border-radius:var(--radius);background:var(--card);color:var(--fg);font:var(--fs-md)/1.45 var(--font);white-space:pre-wrap;overflow-wrap:anywhere;overflow-y:auto;cursor:text}kit-msg:focus-visible{outline:2px solid var(--accent);outline-offset:2px}kit-msg:empty::before{content:attr(placeholder);color:var(--mut)}kit-msg a{color:var(--link);text-decoration:underline;cursor:text}.kit-hold kit-msg{pointer-events:none;opacity:.55}";
 document.head.insertBefore(st,document.head.firstChild);
 customElements.define("kit-msg",KitMsg);
 window.kitMsg={html:html,plain:plain,copy:function(t){var p=plain(t);if(p===t||!window.ClipboardItem)return navigator.clipboard.writeText(p);
  return navigator.clipboard.write([new ClipboardItem({"text/plain":new Blob([p],{type:"text/plain"}),"text/html":new Blob([html(t).replace(/ title="[^"]*"/g,"").replace(/\n/g,"<br>")],{type:"text/html"})})]).catch(function(){return navigator.clipboard.writeText(p);});}};
})();
/*KIT-MSG:end*/
