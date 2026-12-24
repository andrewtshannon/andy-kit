# crawl.py DIR [page ...]: clicks every button, tab and header on each CRM page with sample data at 1139, 700 and 390px, then loads it with every connector failing. Reports script errors, sideways overflow, buttons covered by something, calls on load. DIR holds home.html, firms.html ... and sweeps/index.html (24 Dec 2026).
import asyncio,json,sys,functools,http.server,threading,pathlib,re
KIT=pathlib.Path(__file__).resolve().parent; sys.path.insert(0,str(KIT)); import smoke
from playwright.async_api import async_playwright
P=dict(home=('home.html','home'),inbox=('inbox.html','inbox'),outreach=('outreach.html','outreach'),intros=('intros.html','intros'),sequences=('sequences.html','sequences'),sweeps=('sweeps/index.html','sweeps'),firms=('firms.html','firms-playbook'))
D=pathlib.Path(sys.argv[1]).resolve(); only=sys.argv[2:] or list(P)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(type('Q',(http.server.SimpleHTTPRequestHandler,),{'log_message':lambda *x:None}),directory=str(D))); threading.Thread(target=srv.serve_forever,daemon=True).start(); B=f'http://127.0.0.1:{srv.server_address[1]}/'
VIS="""()=>[...document.querySelectorAll('button,[role=button],summary,a.btn,select,.kt-th,th')].map((e,i)=>{e.dataset.cz=i;const r=e.getBoundingClientRect();return e.offsetParent&&r.width&&!e.disabled&&!(e.tagName==='A'&&/^http/.test(e.getAttribute('href')||''))?[i,(e.id?'#'+e.id:'')+' '+(e.title||e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,30)+' ['+e.className.toString().slice(0,18)+']']:null}).filter(Boolean)"""
OV="""()=>{const w=innerWidth,o=[];if(document.documentElement.scrollWidth>w+1)o.push('page '+document.documentElement.scrollWidth);for(const e of document.querySelectorAll('button,input,h1,h2,h3,b,label')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.right>w+1&&r.width&&!e.closest('[style*=overflow],table,.kt,.kt-wrap')){let p=e.parentElement,sc=0;while(p&&p!==document.body){const s=getComputedStyle(p);if(/auto|scroll|hidden/.test(s.overflowX)){sc=1;break}p=p.parentElement}if(!sc)o.push((e.textContent||e.id||'').trim().slice(0,25)+' +'+Math.round(r.right-w))}}return o.slice(0,4)}"""
async def go(ctx,name,w,mode):
    f,d=P[name]; data=json.load(open(KIT/f'tests/{d}.json')); errs=[]; cur=['load']
    pg=await ctx.new_page(); await pg.set_viewport_size({'width':w,'height':900})
    pg.on('pageerror',lambda e:errs.append(f'{cur[0]} -> {str(e)[:160]}')); pg.on('console',lambda m:errs.append(f'{cur[0]} -> console {m.text[:160]}') if m.type=='error' and 'ERR_FAILED' not in m.text else None)
    pg.on('dialog',lambda x:asyncio.ensure_future(x.dismiss())); await pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith(B) else r.abort())
    init=smoke.STUB.replace('__DATA__',json.dumps(data)).replace('window.claude={','window.open=()=>null;window.claude={')
    if mode=='fail': init="sessionStorage.__fail='.';"+init
    await pg.add_init_script(init); await pg.goto(B+f); await pg.wait_for_timeout(1800 if mode!='fail' else 5000)
    if mode=='fail':
        print(f'{name} FAIL-MODE text:',(await pg.inner_text('body'))[:420].replace('\n',' | ')); print('   errors',errs[:3]); await pg.close(); return
    ov=await pg.evaluate(OV); nq=await pg.evaluate('window.__sql.length'); nc=await pg.evaluate('window.__calls.length')
    print(f'== {name} {w}: load {nq} statements, {nc} calls; overflow {ov}')
    done=set(); n=0; seenov=set(map(str,ov))
    for rnd in range(90):
        L=[x for x in await pg.evaluate(VIS) if re.sub(r'\d+','',x[1]) not in done]
        if not L: break
        i,l=L[0]; done.add(re.sub(r'\d+','',l)); cur[0]=l; n+=1
        try: await pg.click(f'[data-cz="{i}"]',timeout=700)
        except Exception as e:
            m=str(e); 
            if 'intercepts' in m: errs.append(f'{l} -> COVERED by '+re.search(r'<[^>]{0,80}',m[m.index('intercepts')-160:]).group(0))
            continue
        await pg.wait_for_timeout(110)
        if pg.url.split('#')[0]!=B+f: errs.append(l+' -> navigated '+pg.url); await pg.goto(B+f); await pg.wait_for_timeout(1500)
        o=await pg.evaluate(OV)
        if o and str(o) not in seenov: seenov.add(str(o)); errs.append(f'{l} -> overflow {o}')
    print(f'   clicked {n}; problems: '+('none' if not errs else '')); [print('    ',e) for e in dict.fromkeys(errs)]; await pg.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for n in only:
            for w in (1139,700,390):
                c=await b.new_context(); await go(c,n,w,''); await c.close()
            c=await b.new_context(); await go(c,n,1139,'fail'); await c.close()
asyncio.run(main())
