# andy-kit

The one master copy of the shared code on Andy Shannon's Claude tool pages (Outreach, Inbox, Sequences, Sweeps, Intros, LP Contact Finder, York, London, Home, People, Component kit). Every new tool page joins this list.

| File | Block it masters |
|---|---|
| kit.css | KIT:v4 (colours, sizes, spacing, buttons, table cell padding) |
| kit-table.js | KIT-TABLE:v2 (sort, resize, reorder, hide, freeze) |
| kit-head.js | KIT-HEAD:v2 (one-row table header) |
| home-button.html | HOME:v1 (the Home button in claude.ai's top strip; also hides the platform Comment button, Andy 18 Dec 2026: unused, cluttered the row) |
| compose.js | COMPOSE:v1 (email compose: draft box, Write/Rewrite with Claude, Gmail send and draft, last-look checks, draft_pairs learning loop; Outreach and People, Andy 19 Dec 2026) |
| db.js | DB:v1 (the one D1 podvc helper: kitDB.q reads, kitDB.batch one-call saves in one transaction, GUARD clash check, changes rows, time limits; Andy 20 Dec 2026) |
| gapi.js | GAPI:v1 (the one way pages call Gmail, Calendar, Docs and other connector tools: kitG.call, time limits on reads, none on writes; Andy 20 Dec 2026) |
| new-page.html | starter for every new tool page (all blocks as empty markers) |

Why copies: the Claude page viewer only lets pages load shared code from npm packages on jsDelivr, not from GitHub (tested 18 Dec 2026), so each page carries a copy of each block it uses.

How a change goes out:
1. Change the master file here (never a page's copy).
2. Download every page (artifact read_file with paths), run `python3 sync.py PAGE.html ...` to rewrite each page's copies, then `python3 sync.py --check` until every page says ok.
3. Publish each changed page, then open one live page in Chrome and measure the change before saying it is done.

New page checklist (every new tool page, before Andy sees it):
1. Copy new-page.html, run `python3 sync.py PAGE.html` to fill every block, then build the page inside it. Never start from another page or from scratch.
2. Page styles use KIT:v4 variables only. A value that has no variable gets one in kit.css first (then sync every page). `python3 sync.py --lint PAGE.html` must say clean.
3. Declare the ui capability with claims "all" so the Home button shows (Home itself excepted).
4. Tables use kitTable2 and the header uses kitHead (Component kit - Andy, Section 4); no other table or header code.
4b. A page with a table and a cards view uses the KIT-VIEW block (kit-view.js): buttons `data-kv="table|cards"`, blocks that belong to some views `data-kv-in="table cards"`, one `const V=kitView(key,{views:[...],on:redraw})` with the same key as its table; V.is(name), V.set(name), V.order(list) (cards follow the table order). Default is table. Never write a page's own view variable or toggle code (Andy, 20 Dec 2026). Live: Outreach (key outreach), Intros (key intros2); Firms has no cards view.
5. Add the page to Component kit - Andy (Sections 2 and 5), this README's page list and the sync run list.
6. `python3 sync.py --check` says ok, the design-check skill passes, and one live check in Andy's Chrome is measured in px.

Rules and reasons: Design Guide - Andy, Section 11; values and page list: Component kit - Andy (Google Docs).
