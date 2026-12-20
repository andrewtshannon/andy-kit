/*GAPI:v1 start. The one way CRM pages call Gmail, Google Calendar, Google Docs and other connector tools (Andy 20 Dec 2026: code ready to move off claude.ai with nothing changed on screen). Change it once in andy-kit (gapi.js), then sync every page that carries it (Inbox, Firms, Home, Outreach). Moving the pages to their own site later means rewriting this block only.
Use: kitG.call(server,tool,args[,opts]) -> the same answer mcp.callTool gives. It uses the page's own global mcp, or kitG.setup({mcp:()=>x}) to point it elsewhere.
 Reads (search, get, list, read) get a time limit (45s; opts.ms to change), so a slow Google never leaves a page waiting forever: e.timeout=1, message "no answer from <server> in 45s".
 Writes (send, create, delete, label, trash and the rest) have no time limit, so a slow send is never reported as failed and sent again.
 Errors keep their own message. kitG.stats = the last 200 calls {s,t,ms,ok,at}.*/
(function(){
 let X={};const stats=[];
 const READ=/^(search_|get_|list_|read_)/;
 const pageMcp=()=>{try{return typeof mcp!=="undefined"?mcp:null}catch(e){return null}};
 const withT=(p,ms,s)=>{let t;return Promise.race([p,new Promise((_,j)=>{t=setTimeout(()=>j(Object.assign(new Error("no answer from "+s+" in "+Math.round(ms/1000)+"s"),{timeout:1})),ms)})]).finally(()=>clearTimeout(t))};
 window.kitG={
  setup(o){X=Object.assign({},X,o||{})},
  async call(s,t,args,opts){
   const m=(X.mcp?X.mcp():pageMcp());if(!m)throw new Error(s+" isn't connected");
   const o=Object.assign({},opts||{}),ms=o.ms||(READ.test(t)?45000:0);delete o.ms;
   const p=Object.keys(o).length?m.callTool(s,t,args,o):m.callTool(s,t,args);
   const t0=performance.now();let ok=0;
   try{const r=await(ms?withT(p,ms,s):p);ok=1;return r}
   finally{stats.push({s,t,ms:Math.round(performance.now()-t0),ok,at:Date.now()});if(stats.length>200)stats.shift()}
  },
  stats
 };
})();
/*GAPI:end*/
