#!/usr/bin/env python3
"""LinkedIn's export zip -> small text files for private Google Docs, so Firms can load it with no file to choose (li-import.js, fromDocs; Andy 25 Dec 2026).
  python3 -I li-pack.py EXPORT.zip OUTDIR
Then: 1. create each partN.txt with the Drive connector (text/plain, so it becomes a Google Doc) in the private folder PodVC > CRM backups.
2. Save page_prefs 'li-import-src' = {"name": ..., "docs": [ids in order], "sha": the printed sha}.
3. In Andy's Chrome: Firms > Settings > LinkedIn > Import messages > Check, then Import. 4. Trash the Docs.
5. Compare people: li_messages.other_url's person (identities, kind li) against touch_people; any difference is a chat on the wrong person (claude/crm-sync-and-playbooks.md, LinkedIn messages)."""
import base64, hashlib, io, pathlib, sys, zipfile
src = zipfile.ZipFile(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); b = io.BytesIO()
with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for n in ("messages.csv", "Connections.csv"):
        if n in src.namelist(): z.writestr(n, src.read(n))
    if "messages.csv" not in z.namelist(): sys.exit("No messages.csv: this is LinkedIn's first, fast file; wait for the full archive")
s = base64.b64encode(b.getvalue()).decode()
for k, i in enumerate(range(0, len(s), 600000)):
    p = s[i:i + 600000]; t = "\n".join("x" + p[j:j + 2000] for j in range(0, len(p), 2000)); f = out / f"part{k + 1}.txt"; f.write_text(t)
    print(f, hashlib.sha256(t.encode()).hexdigest())
print("sha", hashlib.sha256(b.getvalue()).hexdigest())
