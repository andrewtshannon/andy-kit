# andy-kit

The one master copy of the shared code on Andy Shannon's Claude tool pages (Outreach, Inbox, Sequences, Sweeps, Intros, LP finder, York, London, Home, People, Component kit). Every new tool page joins this list.

| File | Block it masters |
|---|---|
| kit.css | KIT:v4 (colours, sizes, spacing, buttons, table cell padding) |
| kit-table.js | KIT-TABLE:v2 (sort, resize, reorder, hide, freeze; column settings save to the database by themselves on any page with DB:v1, page_prefs "table:<key>", 23 Dec 2026) |
| kit-head.js | KIT-HEAD:v2 (one-row table header) |
| home-button.html | HOME:v1 (the Home button in claude.ai's top strip; also hides the platform Comment button, Andy 18 Dec 2026: unused, cluttered the row) |
| compose.js | COMPOSE:v1 (email compose: draft box, Write/Rewrite with Claude, Gmail send and draft, last-look checks, draft_pairs learning loop; Outreach and People, Andy 19 Dec 2026) |
| db.js | DB:v1 (the one D1 podvc helper: kitDB.q reads, kitDB.batch one-call saves in one transaction, GUARD clash check, changes rows, time limits; kitDB.firmUrl, the link that opens one firm on Firms; kitDB.pref for page_prefs settings and hand-offs between pages, eg the F link open_firm; Andy 20 Dec 2026; kitDB.errText(e) the one wording for a failed save; kitDB.checks() the person_checks map; finds the connector itself, no setup needed, 21 Dec 2026) |
| gapi.js | GAPI:v1 (the one way pages call Gmail, Calendar, Docs and other connector tools: kitG.call, time limits on reads, none on writes; kitG.doc reads a Google Doc as text with a cache; kitG.who / kitG.learn give one sender name for a Gmail address on every page; Andy 20 Dec 2026; kitG.mail(kind,id) archive, trash and undo; sender names saved to D1 page_prefs gmail-names so every page shows the same name, kitG.namesLoad() and event kit-names; finds the connector itself, 21 Dec 2026) |
| kit-util.js | KIT-UTIL:v1 (kitPlace(key) keeps the open item, tab and filter for this tab, so a reload comes back to it, 24 Dec 2026; kitEsc escape and kitUrl link check; dates in one style: kitDate "20 Dec", kitTime "10:44", kitWhen, kitAgo "3d ago" (Andy 21 Dec 2026); every page, right after the HOME block; kitIcon(name,size) for the LinkedIn, Archive and Trash icons, KIT-TABLE uses it, 21 Dec 2026; kitSaved.get/set the last good copy of a page's data in this browser, drawn at once while live data loads, and kitHold(el,on) to hold its buttons until then, 22 Dec 2026; every page that waits on the database or Gmail uses them) |
| kit-msg.js | KIT-MSG:v1 (`<kit-msg>`, the message box that shows links as words and stores `[words](address)`; kitMsg.html / plain / copy; Outreach, Firms, Intros and anything with COMPOSE. Never a `<textarea>` for text that goes out: lint fails it. Inbox still has its own editor, same behaviour; Andy 23 Dec 2026) |
| kit-style.js | KIT-STYLE:v1 (Andy's own wording: pre-send checks drop a typo or grammar flag when the phrase is in Messaging Templates or on the accepted list, page_prefs 'style-ok', which grows as he sends anyway or ignores; Outreach, Firms, Inbox; Andy 23 Dec 2026) |
| kit-open.js | KIT-OPEN:v1 (email opens: `kitOpen.slot(gmailId)` and `kitOpen.fill(root)` for a list of emails, `kitOpen.tag(row)` for one row; "Opened" or "Opened (unsure)", what counts is decided on podvc.com, podvc-site src/opens.js; Firms, Outreach; Andy 23 Dec 2026) |
| rtsync.js | RTSYNC:v1 (Gmail sync status: Settings line and red stale pill; `kitRT.start({host})`; Firms, Outreach) |
| col-resize.js | COL-RESIZE:v1 (column resize for plain tables on pages without KIT-TABLE; Sequences. Inbox's Stats moved to KIT-TABLE 21 Dec 2026) |

Drop-down menus (.kt-menu: Settings, column picker) are styled in kit.css, so a page with KIT-HEAD but no table (Sequences, Inbox) gets a real menu; the empty "Table columns" label hides itself (Andy 21 Dec 2026).
| new-page.html | starter for every new tool page (all blocks as empty markers) |

Why copies: the Claude page viewer only lets pages load shared code from npm packages on jsDelivr, not from GitHub (tested 18 Dec 2026), so each page carries a copy of each block it uses.

How a change goes out:
1. Change the master file here (never a page's copy).
2. Download every page and every file it loads (artifact list_files, then read_file with paths; eg Sweeps keeps KIT-TABLE in its own kt.js), run `python3 sync.py PAGE.html ...` to rewrite each page's copies, then `python3 sync.py --check` until every page says ok.
3. Change each page with anchored edits on the live version (edit_version, never a whole-page publish: other chats publish these pages often and a full publish wipes their work; on a conflict, download again and redo). Then open each changed page in Chrome and measure the change before saying it is done.

Lint fails loud on copies: `sync.py --lint` flags a page with no KIT-UTIL block, its own escape function, its own page_prefs SQL (use kitDB.pref), its own Google Doc reader (use kitG.doc), its own Gmail sync pill (use RTSYNC) or its own column resize (use COL-RESIZE). Rule of two (Code Guide principle 7): when a second page needs code one page has, it becomes a block here in the same change. Since 21 Dec 2026 it also fails a raw px width, height, position or grid size (use a KIT:v4 size variable such as --page-w, --logo, --tag-h or --pop-w, or name the value once in the page's own :root line), its own LinkedIn, Archive or Trash icon (kitIcon), its own Gmail archive or trash call (kitG.mail) and its own unfiltered person_checks read (kitDB.checks).

New page checklist (every new tool page, before Andy sees it):
1. Copy new-page.html, run `python3 sync.py PAGE.html` to fill every block, then build the page inside it. Never start from another page or from scratch.
2. Page styles use KIT:v4 variables only. A value that has no variable gets one in kit.css first (then sync every page). `python3 sync.py --lint PAGE.html` must say clean.
3. Declare the ui capability with claims "all" so the Home button shows. Home itself has no HOME block: it declares claims ["comment"], which takes claude.ai's Comment button off and leaves Share (21 Dec 2026).
3b. One-row header: chips go inside the header row, All first, and may shrink and scroll sideways (min-width 0, overflow-x auto); mark every filter dropdown data-fold, and never give a header child an id rule that sets flex, because it beats the block's measuring rule and the filter gets squashed instead of folding (Intros and Firms, 21 Dec 2026).
4. Tables use kitTable2 and the header uses kitHead (Component kit - Andy, Section 4); no other table or header code.
4b. A page with a table and a cards view uses the KIT-VIEW block (kit-view.js): buttons `data-kv="table|cards"`, blocks that belong to some views `data-kv-in="table cards"`, one `const V=kitView(key,{views:[...],on:redraw})` with the same key as its table; V.is(name), V.set(name), V.order(list) (cards follow the table order). Default is table. Never write a page's own view variable or toggle code (Andy, 20 Dec 2026). Live: Outreach (key outreach), Intros (key intros2); Firms has no cards view.
5. Add the page to Component kit - Andy (Sections 2 and 5), this README's page list and the sync run list.
6. `python3 sync.py --check` says ok, the design-check skill passes, and one live check in Andy's Chrome is measured in px.

Rules and reasons: Design Guide - Andy, Section 11; values and page list: Component kit - Andy (Google Docs).
