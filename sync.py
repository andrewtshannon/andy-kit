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
  KIT-HEAD    /*KIT-HEAD:v2 start ... /*KIT-HEAD:end*/    master: kit-head.js
"""
import re, sys, pathlib
HERE = pathlib.Path(__file__).parent
BLOCKS = [("KIT:v4", r"/\*KIT:v4 start.*?/\*KIT:end\*/", "kit.css"),
          ("KIT-TABLE", r"/\*KIT-TABLE:v2 start.*?/\*KIT-TABLE:end\*/", "kit-table.js"),
          ("KIT-HEAD", r"/\*KIT-HEAD:v2 start.*?/\*KIT-HEAD:end\*/", "kit-head.js")]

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

if __name__ == "__main__":
    a = sys.argv[1:]
    check = "--check" in a
    files = [x for x in a if x != "--check"]
    sys.exit(1 if run(files, check) and check else 0)
