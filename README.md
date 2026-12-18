# andy-kit

The one master copy of the shared code on Andy Shannon's Claude tool pages (Outreach, Inbox, Sequences, Sweeps, Intros, LP Contact Finder, York, London, Home, People, Component kit).

| File | Block it masters |
|---|---|
| kit.css | KIT:v4 (colours, sizes, spacing, buttons, table cell padding) |
| kit-table.js | KIT-TABLE:v2 (sort, resize, reorder, hide, freeze) |
| kit-head.js | KIT-HEAD:v2 (one-row table header) |

Why copies: the Claude page viewer only lets pages load shared code from npm packages on jsDelivr, not from GitHub (tested 18 Dec 2026), so each page carries a copy of each block it uses.

How a change goes out:
1. Change the master file here (never a page's copy).
2. Download every page (artifact read_file with paths), run `python3 sync.py PAGE.html ...` to rewrite each page's copies, then `python3 sync.py --check` until every page says ok.
3. Publish each changed page, then open one live page in Chrome and measure the change before saying it is done.

Rules and reasons: Design Guide - Andy, Section 11; values and page list: Component kit - Andy (Google Docs).
