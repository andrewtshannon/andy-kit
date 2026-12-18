# andy-kit

Shared styles and table code for Andy Shannon's Claude tool pages (Outreach, London, LP Contact Finder, York, Intros, Sweeps, Component kit and more).

Pages load these files from jsDelivr, so one change here updates every page:

    <script src="https://cdn.jsdelivr.net/gh/andrewtshannon/andy-kit@main/kit-table.js"></script>

- `kit-table.js`: KIT-TABLE:v2, the shared table (sort, resize, reorder, hide, freeze).
- `ping.js`: load test.

Rules and reasons: Design Guide - Andy, Section 11, and Component kit - Andy (Google Docs). After a change, purge the cache: https://purge.jsdelivr.net/gh/andrewtshannon/andy-kit@main/<file>
