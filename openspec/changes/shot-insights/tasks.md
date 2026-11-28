# Tasks

## 1. Shared data and state

- [x] 1.1 Extract `site/js/data.js` (loading with cache, `applyFilters`, `playerPosition`, `readState` and `writeState` per design D1) and switch `app.js` to it without changing chart-page behavior. Verify the existing node tests pass, add node tests for `readState` precedence (URL, then storage, then defaults), and confirm in the browser that the chart page behaves as before.
- [x] 1.2 Keep the chart page's selections in the URL with `history.replaceState`, and apply a URL's selections on load. Verify in the browser that changing filters updates the address and that opening an address with `player`/`base` set shows that selection.

## 2. Insights page

- [x] 2.1 Add `site/insights.html` with the shared header, filter bar, freshness line, navigation on both pages (carrying the query), and section placeholders for play type and lineups. Verify in the browser that navigation keeps the selection both ways.

## 3. Shot quality vs shot making

- [x] 3.1 Add `site/js/quality.js` with expected points per shot (design D2: same `pa`, σ 2 ft, widened to 4 ft below 30 nearby attempts, then the overall `pa` PPS) and the per-player and team aggregates. Verify with node tests: a hand-computed case, the 2-vs-3 separation at the arc, both fallbacks, and the spec's 110-vs-105 example.
- [x] 3.2 Render the table (sortable, min attempts default 20 and remembered, greyed rows) and the scatter (size = FGA, reference lines, direct labels, tooltips by hover and tap). Labels name the baseline. Verify in the browser for the whole team, Power vs D1, and Same position, and check that the team row's attempts match the chart page's subtitle.

## 4. Assist network

- [x] 4.1 Add `site/js/assists.js` (matrix, top connections, assisted share per scorer, assists and points per passer). Verify with node tests on a small hand-built set.
- [x] 4.2 Render the matrix (sequential shading, scrolls within its card on phones), top connections, and the per-player shares, with the player highlight and the shot-filter note. Verify in the browser that Dent → Bashir shows 14 makes and 42 points for the full season and that selecting a player limits top connections.

## 5. Docs and integration check

- [x] 5.1 Update `README.md` with the Insights page and shareable links. Verify the description matches the pages.
- [x] 5.2 Run all tests, then check both pages in light and dark mode at desktop and 375 px. Verify there are no console errors, no page-level horizontal scroll, and that navigation keeps selections both ways.

## Workflow follow-up

- `lsu-possessions` adds the play type, context and lineup sections to this page.
- Archive after the baseline, zone, position and all-D1 changes.
