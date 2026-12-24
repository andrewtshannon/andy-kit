/*KIT-STYLE:v1 start. Andy's own wording, so a pre-send check never flags it (Andy 23 Dec 2026: "there's a disconnect between what our templates wording is and what our email flags, both in this sending view and our inbox"). Change it once in andy-kit (kit-style.js), then sync every page that checks a message (Outreach, Firms, Inbox).
 A typo, grammar or "Wordy" flag is dropped when the phrase it quotes (2+ words) is in the Messaging Templates Doc, or is on the accepted list (D1 page_prefs 'style-ok', {ok:[{p,at,src}]}). Every other kind of flag (wrong name, wrong date, placeholder, broken link) always shows. If the Doc or the list can't be read, nothing is dropped.
 The list grows by itself: a phrase Andy sends anyway after seeing the flag (2+ words), or clicks to ignore, is added. To take one off, remove it from the list.
 rules() -> a line for the check's prompt. keep(flags) -> the flags to show. ok(phrase,fix,S) with S from load() -> true when accepted. learn(flags or [{p}],src) -> adds phrases. Needs DB:v1 and GAPI:v1.*/
window.kitStyle=(function(){
 const KEY="style-ok",MT="1C-Mj7ExEQ8US_baNXk0ngxnVpeGQorLrPogF076Zhq0",TYPO=/^\W*(wordy|typos?|grammar|spelling|punctuation|hyphen\w*|missing word|extra word)\b/i;let P=null,T0=0;
 const norm=s=>String(s||"").toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\s+/g," ").replace(/^[\s"'.,!?:;]+|[\s"'.,!?:;]+$/g,"");
 const words=s=>s.split(" ").length,has=(a,b)=>(" "+a.replace(/[.,!?:;"()]/g," ").replace(/\s+/g," ")+" ").includes(" "+b+" "),late=(p,ms,v)=>Promise.race([p.catch(()=>v),new Promise(r=>setTimeout(()=>r(v),ms))]);
 function load(){if(!P||Date.now()-T0>3e5){T0=Date.now();P=Promise.all([late(kitDB.pref.get(KEY),5e3,null),late(kitG.doc(MT,{ms:15e3}),6e3,"")]).then(([l,d])=>({ok:((l&&l.ok)||[]).map(x=>norm(x.p)).filter(Boolean),doc:norm(d)}))}return P}
 function ok(p,fix,S){const q=norm(p),f=norm(fix);if(!q||!S)return false;if(S.ok.some(k=>k===q||(f&&has(q,k)&&!has(f,k))))return true;return words(q)>1&&has(S.doc,q)}
 const quotes=s=>[...String(s||"").replace(/[\u201c\u201d]/g,'"').matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 async function keep(flags){flags=(flags||[]).map(String);if(!flags.some(f=>TYPO.test(f)))return flags;try{const S=await load();return flags.filter(f=>{if(!TYPO.test(f))return true;const q=quotes(f);return !(q[0]&&ok(q[0],q[1],S))})}catch(e){return flags}}
 async function rules(){let S={ok:[]};try{S=await load()}catch(e){}return "Andy's own style, never flag it: comma splices, one \" - \" used as a dash, 2nd/3rd"+(S.ok.length?", and these phrases: "+S.ok.map(x=>'"'+x+'"').join(", "):"")+'. Start every typo or grammar line with "Typo: ", then the exact phrase and the fix, each in double quotes.'}
 async function learn(items,src){try{const add=(items||[]).map(x=>x&&x.p?norm(x.p):TYPO.test(String(x))?(q=>q&&words(q)>1?q:"")(norm(quotes(x)[0])):"").filter(Boolean);if(!add.length)return;const l=(await kitDB.pref.get(KEY))||{},A=l.ok||[],n=add.filter((p,i)=>add.indexOf(p)===i&&!A.some(x=>norm(x.p)===p));if(!n.length)return;await kitDB.pref.set(KEY,Object.assign({},l,{ok:A.concat(n.map(p=>({p,at:new Date().toISOString().slice(0,10),src:src||"page"}))).slice(-300)}));P=null}catch(e){}}
 return {load,ok,keep,rules,learn};
})();
/*KIT-STYLE:end*/
