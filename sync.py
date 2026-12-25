#!/usr/bin/env python3
"""Master-copy sync for Andy's Claude tool pages.

The blocks below live ONCE in this repo. Pages carry a copy (the Claude page
viewer can't load shared code from here). After changing a master:
    python3 sync.py PAGE.html [PAGE2.html ...]      # rewrites each page's copy in place
    python3 sync.py --check PAGE.html ...           # reports pages whose copy differs
then publish each page and check one live page on screen.

Blocks, by marker:
  KIT:v4      /*KIT:v4 start ... /*KIT:end*/            master: kit.css
  KIT-TABLE   /*KIT-TABLE:v2 start ... /*KIT-TABLE:end*/  master: kit-table.js
  KIT-VIEW    /*KIT-VIEW:v1 start ... /*KIT-VIEW:end*/    master: kit-view.js (every page with a table and cards view)
  KIT-HEAD    /*KIT-HEAD:v2 start ... /*KIT-HEAD:end*/    master: kit-head.js
  HOME        <!--HOME:v1 start--> ... <!--HOME:end-->      master: home-button.html
  COMPOSE     /*COMPOSE:v2 start ... /*COMPOSE:end*/      master: compose.js (every page that writes email: Inbox, Outreach, Firms)
  DB          /*DB:v1 start ... /*DB:end*/                master: db.js (every page that reads or writes D1 podvc)
  GAPI        /*GAPI:v1 start ... /*GAPI:end*/            master: gapi.js (every page that calls Gmail, Calendar, Docs or another connector tool; kitG.doc reads Google Docs)
  KIT-UTIL    /*KIT-UTIL:v1 start ... /*KIT-UTIL:end*/    master: kit-util.js (every page: kitEsc, kitUrl)
  RTSYNC      /*RTSYNC:v1 start ... /*RTSYNC:end*/        master: rtsync.js (pages that show replies: Firms, Outreach)
  KIT-OPEN    /*KIT-OPEN:v1 start ... /*KIT-OPEN:end*/    master: kit-open.js (pages that show email opens: Firms, Outreach)
  COL-RESIZE  /*COL-RESIZE:v1 start ... /*COL-RESIZE:end*/ master: col-resize.js (pages with plain tables: Sequences)
  KIT-REPORT  /*KIT-REPORT:v1 start ... /*KIT-REPORT:end*/ master: kit-report.js (every page with DB:v1; a file beside the page, <script src="kit-report.js">, never pasted)
Also:
    python3 sync.py --lint PAGE.html ...            # flags raw px sizes, hex colours and direct mcp.callTool outside the kit blocks
New page: copy new-page.html, run sync on it, then follow README "New page checklist".
"""
import re, sys, pathlib
HERE = pathlib.Path(__file__).parent
BLOCKS = [("KIT:v4", r"/\*KIT:v4 start.*?/\*KIT:end\*/", "kit.css"),
          ("KIT-TABLE", r"/\*KIT-TABLE:v2 start.*?/\*KIT-TABLE:end\*/", "kit-table.js"),
          ("KIT-VIEW", r"/\*KIT-VIEW:v1 start.*?/\*KIT-VIEW:end\*/", "kit-view.js"),
          ("KIT-HEAD", r"/\*KIT-HEAD:v2 start.*?/\*KIT-HEAD:end\*/", "kit-head.js"),
          ("HOME", r"(?<=<!--HOME:v1 start-->).*?(?=<!--HOME:end-->)", "home-button.html"),
          ("COMPOSE", r"/\*COMPOSE:v2 start.*?/\*COMPOSE:end\*/", "compose.js"),
          ("DB", r"/\*DB:v1 start.*?/\*DB:end\*/", "db.js"),
          ("GAPI", r"/\*GAPI:v1 start.*?/\*GAPI:end\*/", "gapi.js"),
          ("KIT-UTIL", r"/\*KIT-UTIL:v1 start.*?/\*KIT-UTIL:end\*/", "kit-util.js"),
          ("KIT-MSG", r"/\*KIT-MSG:v1 start.*?/\*KIT-MSG:end\*/", "kit-msg.js"),
          ("KIT-STYLE", r"/\*KIT-STYLE:v1 start.*?/\*KIT-STYLE:end\*/", "kit-style.js"),
          ("RTSYNC", r"/\*RTSYNC:v1 start.*?/\*RTSYNC:end\*/", "rtsync.js"),
          ("KIT-OPEN", r"/\*KIT-OPEN:v1 start.*?/\*KIT-OPEN:end\*/", "kit-open.js"),
          ("COL-RESIZE", r"/\*COL-RESIZE:v1 start.*?/\*COL-RESIZE:end\*/", "col-resize.js"),
          ("KIT-REPORT", r"/\*KIT-REPORT:v1 start.*?/\*KIT-REPORT:end\*/", "kit-report.js")]

def master(fname):
    return (HERE / fname).read_text().strip()

def run(paths, check):
    bad = 0
    for p in paths:
        s = pathlib.Path(p).read_text()
        out, notes = s, []
        for name, rx, fname in BLOCKS:
            m = master(fname)
            found = re.findall(rx, out, flags=re.S)
            if not found:
                continue
            if all(f.strip() == m for f in found):
                notes.append(f"{name} ok")
                continue
            notes.append(f"{name} {'DIFFERS' if check else 'updated'} ({len(found)}x)")
            bad += 1
            out = re.sub(rx, lambda _: m, out, flags=re.S)
        if not check and out != s:
            pathlib.Path(p).write_text(out)
        print(f"{p}: {', '.join(notes) or 'no kit blocks'}")
    return bad

LINT = [("copy of Firms facts: read cards_live, never outreach_cards, for card data (one source, 25 Dec 2026)", r"(?i)SELECT(?:(?!SELECT|UPDATE|INSERT|FROM)[^`])*\b(?:data|email|crm_email)\b(?!,'\$\.(?!name|firm|role|city|aum|lltier|email|crmEmail|li\b|liconn|waPhone))(?:(?!SELECT|UPDATE|INSERT|FROM)[^`])*FROM\s+outreach_cards"),
        ("writes a Firms fact onto a trip card: change it on Firms (one source)", r"(?i)UPDATE outreach_cards SET data\s*=\s*json_set\([^`\"]*'\$\.(?:name|firm|role|city|aum|lltier|email|crmEmail|li|liconn|waPhone)'"),
        ("copy of Firms facts: read sweep_people_live or intro_map_live (one source)", r"(?i)FROM\s+(?:sweep_people|intro_map_targets)\b|\bcrm_people\b"),
        ("raw px size or space", r"(?:font-size|gap|padding(?:-[a-z]+)?|margin(?:-[a-z]+)?|border-radius)\s*:\s*[^;\"}]*?\b[1-9]\d*px"),
        ("raw px in font shorthand", r"\bfont\s*:\s*(?:\d{3}\s+)?\d+px"),
        ("own view switch: use KIT-VIEW kitView(key) (Code Guide s2)", r"\b(?:let|var)\s+view\s*=|querySelectorAll\(\"\.vt\"\)\.forEach|\bfunction\s+setView\b"),
        ("raw hex colour", r"[:(,]\s*#[0-9a-fA-F]{3,8}\b"),
        ("connector call outside GAPI (use kitG.call)", r"\bmcp\.callTool\("),
        ("own Google Doc reader (use kitG.doc / kitG.docText)", r"\bfunction\s+docText\b|[\"']read_doc[\"']"),
        ("own page_prefs SQL (use kitDB.pref)", r"\bpage_prefs\b"),
        ("own escape function (use kitEsc, KIT-UTIL)", r"\b(?:const|let|var)\s+(?:E|esc|escH|escapeHtml)\s*=\s*(?:function\s*)?\(?\s*s\s*\)?\s*(?:=>)?\s*\{?\s*(?:return\s+)?String\("),
        ("own Gmail sync pill (use RTSYNC, kitRT.start)", r"rtpill"),
        ("own email opened tag (use KIT-OPEN, kitOpen.tag or slot)", r"[\"'`>]Opened \(unsure\)"),
        ("own column resize (use COL-RESIZE)", r"\bcr-h\b"),
        ("browser-locale date or time (use kitDate, kitTime, kitWhen or kitAgo, KIT-UTIL)", r"toLocale(?:Date|Time)String\(\s*\[\]|toLocaleString\(\s*\[\]\s*,\s*\{[^}]*(?:day|hour|month)"),
        ("own 'x ago' helper (use kitAgo, KIT-UTIL)", r"\b(?:const|let|var)\s+ago\s*=\s*(?!kit)[^\s]|\bfunction\s+ago\s*\("),
        ("own Gmail sender-name code (use kitG.who / kitG.learn, GAPI)", r"addressDisplayNames"),
        ("raw px width, height or position (use a KIT:v4 size variable, or name it once in the page's :root; Code Guide s2)", r"(?<![-\w])(?:(?:max-|min-)?(?:width|height)|top|left|right|bottom|flex|grid-template-columns|background-position|box-shadow)\s*:\s*[^;\"'}{]*?\b(?:[4-9]|\d\d+)(?:\.\d+)?px"),
        ("own LinkedIn, Archive or Trash icon (use kitIcon, KIT-UTIL)", r"M4\.98 3\.5a2\.5|M4 7h16M9 7V4h6v3|<rect x=\"3\" y=\"4\" width=\"18\" height=\"5\""),
        ("own Gmail archive or trash call (use kitG.mail, GAPI)", r"[\"'](?:un)?(?:label|trash)_thread[\"']\s*,\s*\{\s*threadId"),
        ("connector watch or refresh outside GAPI (use kitG.watch / kitG.invalidate)", r"\bmcp\.(?:watchTool|invalidate)\("),
        ("message in a plain text box, so links show as code (use <kit-msg>, KIT-MSG)", r"<textarea\b(?=[^>]*(?:class=\"draft|aria-label=\"(?:Message|LI note)))"),
        ("own email draft, send or draft_pairs save (use kitCompose.draft, checks, send, pairs: COMPOSE)", r"[\"'](?:create_draft|send_message)[\"']|(?:INTO|UPDATE) draft_pairs\b|kitDB\.outbox\.send\("),
        ("own person_checks read (use kitDB.checks, DB)", r"FROM person_checks\b(?![^\"]*\bWHERE)")]
SKIP = [r"var\(--[\w-]+,[^()]*(?:\([^()]*\))?[^()]*\)", r"env\([^)]*\)", r"<style>:root\{color-scheme.*?</style>", r"--[\w-]+\s*:\s*[^;}]*", r"@(?:media|container)\s*\([^{]*\{", r"/\*.*?\*/"]

def lint(paths):
    bad = 0
    for p in paths:
        s = s0 = pathlib.Path(p).read_text()
        for _, rx, _ in BLOCKS:
            s = re.sub(rx, "", s, flags=re.S)
        for rx in SKIP:
            s = re.sub(rx, "", s, flags=re.S)
        hits = []
        if "KIT-UTIL:v1 start" not in pathlib.Path(p).read_text():
            hits.append("  missing block: KIT-UTIL (kitEsc, kitUrl) - every page carries it")
        if ("<kit-msg" in s or "kitCompose.open(" in s) and "KIT-MSG:v1 start" not in s0 and 'src="kit-msg.js"' not in s0:
            hits.append("  missing block: KIT-MSG - the page uses <kit-msg>, which stays a dead box without it")
        if "DB:v1 start" in s0 and ('src="kit-report.js"' not in s0 or "kitReport.page(" not in s):
            hits.append("  missing: KIT-REPORT - a page with the database loads kit-report.js and calls kitReport.page(name, open), so it has the Report a problem button")
        if "COMPOSE:v1 start" in s0 or ("kitCompose" in s and "COMPOSE:v2 start" not in s0 and 'src="compose.js"' not in s0):
            hits.append("  missing block: COMPOSE:v2 - the page writes email without the current block")
        for name, rx in LINT:
            for m in re.finditer(rx, s):
                hits.append(f"  {name}: ...{s[max(0, m.start()-30):m.end()+10]!r}")
        bad += len(hits)
        print(f"{p}: {'clean' if not hits else str(len(hits)) + ' raw values (use a KIT:v4 variable or add one to kit.css first)'}")
        print("\n".join(hits[:20])) if hits else None
    return bad

if __name__ == "__main__":
    if "--lint" in sys.argv:
        sys.exit(1 if lint([x for x in sys.argv[1:] if x != "--lint"]) else 0)
    a = sys.argv[1:]
    check = "--check" in a
    files = [x for x in a if x != "--check"]
    sys.exit(1 if run(files, check) and check else 0)
