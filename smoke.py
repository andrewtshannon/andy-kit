#!/usr/bin/env python3
r"""Smoke test for Andy's Claude tool pages: run before every publish (code-check skill, Andy 20 Dec 2026).

Loads the page file in a headless browser with the Claude runtime stubbed (connectors, page db, user),
answers database calls from a small sample-data file, runs the given steps, and fails on any script
error. It catches what most often breaks a page after an edit: a typo, a name used before it is
declared, a missing function, a broken save path. It does not replace the live check in Chrome. The page's own files (eg data/x.json) are served from
the page's folder, so download them beside the page first.

    python3 smoke.py PAGE.html [--data tests/firms.json] [--steps tests/firms.steps] [--step "click:#sel"] [--step "type:#sel:text"]
                     [--step "select:#sel:value"] [--step "key:Enter"] [--step "wait:500"] [--step "see:text"] [--step "value:#sel:text"] [--step "eval:JS that returns true"] [--step "still:.fv|#box"] [--step "size:700"] [--step "reload:3000[:Gmail/]"] [--shot out.png]

--data: JSON {"sql": [[regex, rows], ...], "calls": {"Server/tool": payload, or {"__when": [[regex on the input JSON, payload], ...]} to answer by input, eg page by page}, "db": {"collection": {"docId": {...}}}, "hot": {...state a reload hands back...}}; the first regex that
matches a statement gives its rows (default: no rows). Every database call is logged, so a step
"sql:regex" checks that a matching statement was sent (eg a save); each logged statement is its SQL, a space, then its params as JSON, so a step can check a value too (eg sql:page_prefs.*\["open_firm"). Exit code 0 = pass.
"""
import argparse, asyncio, functools, http.server, json, pathlib, re, sys, threading

STUB = r"""
(()=>{
 const DATA=__DATA__;window.__sql=[];window.__calls=[];
 const rowsFor=(sql,ps)=>{const full=sql+' '+ps;for(const [rx,rows] of (DATA.sql||[])){const r=new RegExp(rx,'i');if(r.test(sql)||r.test(full))return rows}return []};   /* a pattern matches the statement text alone, or the text, a space, then its params as JSON (to match a value, eg page_prefs key=\? \["gmail-rt"\]) */
 const run=b=>{const list=b.batch?b.batch:[b];return list.map(x=>{window.__sql.push(x.sql+' '+JSON.stringify(x.params||[]));return {success:true,results:rowsFor(x.sql,JSON.stringify(x.params||[])),meta:{changes:1}}})};
 const mcp={invalidate(){return Promise.resolve()},watchTool(server,tool,input,handler){let off=false;mcp.callTool(server,tool,input).then(result=>{if(!off)handler({type:'data',result,cache:{storedAt:Date.now()}})}).catch(e=>{if(!off)handler({type:'error',error:e})});const u=()=>{off=true};u.unsubscribe=u;return u},
  async server(name){return new Proxy({},{get:(_,tool)=>async input=>(await mcp.callTool(name,tool,input)).payload})},
  async listTools(){return []},
  async callTool(server,tool,input){window.__calls.push(server+'/'+tool);const SL=+sessionStorage.__slow||0,FL=sessionStorage.__fail;if(SL)await new Promise(z=>setTimeout(z,SL));if(FL&&new RegExp(FL).test(server+'/'+tool))throw new Error('stubbed failure');
   if(server==='Cloudflare'&&tool==='execute'&&/\/queues\//.test(String(input.code))){(window.__queue=window.__queue||[]).push(String(input.code));return {payload:7}}
   if(server==='Cloudflare'&&tool==='execute'){const m=String(input.code).match(/body:\s*(\{[\s\S]*\})\s*\}\);\s*return/);if(!m)return {payload:[]};let b;try{b=JSON.parse(m[1])}catch(e){return {payload:[]}}return {payload:run(b)}}
   const k=server+'/'+tool,v=(DATA.calls||{})[k]||{};if(v.__when){const j=JSON.stringify(input||{}),h=v.__when.find(([rx])=>new RegExp(rx).test(j));return {payload:h?h[1]:{}}}return {payload:v}}};
 const docs=n=>Object.entries((DATA.db||{})[n]||{}).map(([id,o])=>({id,data:()=>o,exists:true}));
 const col=n=>({onSnapshot(f){setTimeout(()=>f({docs:docs(n)}),0);return ()=>{}},doc(id){const d=((DATA.db||{})[n]||{})[id]||null;return {get:async()=>({data:()=>d,exists:!!d}),set:async(p)=>{(window.__dbw=window.__dbw||[]).push({n,id,p})},update:async(p)=>{(window.__dbw=window.__dbw||[]).push({n,id,p})},onSnapshot(f){setTimeout(()=>f({data:()=>d}),0);return ()=>{}}}},add:async()=>({id:'x'})});
 const caps={mcp,db:{collection:col},user:{id:async()=>'u1',can:async()=>true,me:async()=>({name:'Test'})}};
 window.claude={use:async n=>caps[n]||null,hot:{snapshot(f){window.__snap=f},ready(cb){setTimeout(()=>cb(DATA.hot||{}),0)}}};
})();
"""

# still:OPENERS|EDITOR clicks every visible opener (eg .fv) and fails if its text moves, changes size, or pushes anything else on the page (Andy, 24 Dec 2026: the firm name jumped to its own line when clicked)
STILL_JS = r"""([sel,i])=>{const e=i<0?document.querySelector(sel):[...document.querySelectorAll(sel)].filter(x=>x.offsetParent)[i];if(!e)return null;
 const c=getComputedStyle(e),b=e.getBoundingClientRect(),n=parseFloat,t=b.top+n(c.borderTopWidth)+n(c.paddingTop),lh=n(c.lineHeight)||n(c.fontSize)*1.2,all={};
 for(const z of document.querySelectorAll('body *')){if(e.contains(z)||!z.offsetParent)continue;const w=[...z.childNodes].filter(q=>q.nodeType===3).map(q=>q.data.trim()).join('');if(!w)continue;const r=z.getBoundingClientRect();all[w]=w in all?null:[r.left,r.top+scrollY]}
 return {x:b.left+n(c.borderLeftWidth)+n(c.paddingLeft),y:scrollY+(e.tagName==='INPUT'?(b.top+b.bottom)/2:t+lh/2),fs:c.fontSize,fw:c.fontWeight,all,label:(e.textContent||e.value||'').trim().slice(0,30),clamp:!!e.querySelector('.clamp')}}"""

async def still(pg, rest):
    op, _, ed = rest.partition("|"); bad = []; i = 0
    while True:
        a = await pg.evaluate(STILL_JS, [op, i])
        if not a: break
        await pg.evaluate("([s,i])=>[...document.querySelectorAll(s)].filter(x=>x.offsetParent)[i].click()", [op, i]); await pg.wait_for_timeout(120)
        b = await pg.evaluate(STILL_JS, [ed, -1])
        if not b: bad.append(f"'{a['label']}': no edit box opened")
        else:
            d = [round(b[k] - a[k], 1) for k in "xy"]; push = [w for w, p in a["all"].items() if p and b["all"].get(w) and max(abs(p[0] - b["all"][w][0]), abs(p[1] - b["all"][w][1])) > 1]
            if max(map(abs, d)) > 1 or a["fs"] != b["fs"] or a["fw"] != b["fw"]: bad.append(f"'{a['label']}' moved {d[0]}px across, {d[1]}px down, font {a['fs']} to {b['fs']}")
            if push and not a["clamp"]: bad.append(f"'{a['label']}' pushed '{push[0][:30]}'")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(80); i += 1
    if not i: bad.append("nothing to click")
    return bad

async def main(a):
    from playwright.async_api import async_playwright
    data = json.loads(pathlib.Path(a.data).read_text()) if a.data else {}
    if a.steps: a.step = [l.strip() for l in pathlib.Path(a.steps).read_text().splitlines() if l.strip() and not l.startswith("#")] + (a.step or [])
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 900})
        pg.on("pageerror", lambda e: errs.append(f"script error: {e}"))
        pg.on("console", lambda m: errs.append(f"console.error: {m.text}") if m.type == "error" else None)
        root = pathlib.Path(a.page).resolve().parent
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *x: None}), directory=str(root)))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{srv.server_address[1]}/"
        await pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())   # the page and its own files only: no network
        await pg.add_init_script(STUB.replace("__DATA__", json.dumps(data)))
        # sends are held outside playbook hours (25 Dec 2026): tests run as on a Tuesday 15:00 UTC whatever day it is; a test of the hold sets its own
        await pg.add_init_script("window.__sendClock=Date.parse('2027-01-12T15:00:00Z')")
        await pg.goto(base + pathlib.Path(a.page).name)
        await pg.wait_for_timeout(1500)
        for st in a.step or []:
            kind, _, rest = st.partition(":")
            try:
                if kind == "click": await pg.click(rest, timeout=3000)
                elif kind == "type":
                    sel, _, txt = rest.partition(":"); await pg.fill(sel, txt, timeout=3000)
                elif kind == "select":
                    sel, _, val = rest.partition(":"); await pg.select_option(sel, val, timeout=3000)
                elif kind == "key": await pg.keyboard.press(rest)
                elif kind == "reload":   # reload:MS[:FAIL] loads the page again with every connector call taking MS, and those matching FAIL (server/tool) failing: what a second visit sees while live data is on its way
                    ms, _, fl = rest.partition(":")
                    await pg.evaluate("([a,b])=>{sessionStorage.__slow=a;sessionStorage.__fail=b}", [ms, fl]); await pg.reload(); await pg.wait_for_timeout(500)
                elif kind == "wait": await pg.wait_for_timeout(int(rest))
                elif kind == "see":
                    if rest not in await pg.inner_text("body"): errs.append(f"step {st}: text not on the page")
                elif kind == "value":
                    sel, _, txt = rest.partition(":")
                    if await pg.input_value(sel, timeout=3000) != txt: errs.append(f"step {st}: the box does not hold that text")
                elif kind == "eval":
                    got = await pg.evaluate(rest)
                    if got is not True: errs.append(f"step {st}: the check did not return true" + (f" ({str(got)[:300]})" if got else ""))
                elif kind == "still": errs += [f"step {st}: {x}" for x in await still(pg, rest)]
                elif kind == "size": await pg.set_viewport_size({"width": int(rest), "height": 900}); await pg.wait_for_timeout(200)
                elif kind == "sql":
                    sent = await pg.evaluate("window.__sql")
                    if not any(re.search(rest, s or "", re.I) for s in sent): errs.append(f"step {st}: no matching database statement was sent")
                else: errs.append(f"unknown step {st}")
            except Exception as e:
                errs.append(f"step {st}: {str(e).splitlines()[0]}")
            await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(800)
        # Same id twice = two copies of one control (eg a header built on every render, Sweeps 20 Dec 2026), and the page's own lookups hit the wrong one
        dup = await pg.evaluate("(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);return Object.keys(c).filter(k=>c[k]>1)})()")
        if dup: errs.append("same id used more than once: " + ", ".join(dup[:10]))
        if a.shot: await pg.screenshot(path=a.shot, full_page=False)
        n = len(await pg.evaluate("window.__sql")); nc = len(await pg.evaluate("window.__calls"))
        await b.close(); srv.shutdown()
    errs = [e for e in errs if "Failed to load resource" not in e]   # stubbed pages can't reach the network; that is expected
    print(f"{a.page}: {n} database statements sent, {nc} other tool calls, {len(errs)} problem(s)")
    for e in errs[:30]: print("  " + e)
    print("RESULT: " + ("PASS" if not errs else "FAIL"))
    return 1 if errs else 0

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("page"); ap.add_argument("--data"); ap.add_argument("--step", action="append"); ap.add_argument("--steps", help="file with one step per line"); ap.add_argument("--shot")
    sys.exit(asyncio.run(main(ap.parse_args())))
