# Tasks

## 1. Conference membership

- [x] 1.1 Capture a trimmed ESPN standings fixture for one conference into `tests/fixtures/`, under 50 KB. Verify it loads as JSON.
- [x] 1.2 Replace `SEC_TEAM_IDS` with `BASELINE_CONFERENCES` (ACC 2, BE 4, B10 7, B12 8, SEC 23). Add standings parsing that returns team ids per conference and raises an error naming the conference when the response has no teams. Verify with pytest on the fixture, including the empty-standings error.
- [x] 1.3 Fetch all five standings at the start of each run, write `data/<season>/conferences.json`, and compute its membership hash. Abort before any writes if a standings request fails. Verify with a pytest that a failing lookup leaves the data directory byte-identical.

## 2. Per-conference parsing and storage

- [x] 2.1 Change `parse_game` to file each baseline shot under its shooting team's conference, ignoring non-power teams, and record per-conference `fga` and `excluded`. Verify with pytest using a cross-conference fixture (the LSU fixture with the opponent re-labelled as a Big 12 team) and a non-power opponent.
- [x] 2.2 Write schema-2 per-game files with `schema` and `membership`, and select processed games for re-fetch when either is out of date. Verify with pytest that a schema-1 file and a stale membership hash are both selected, and that a current file is not.
- [x] 2.3 Rebuild `baseline/power.json` and `baseline/sec.json` (with `id`, `label`, `columns`, `cells`, `games`, `fga`, `excluded`), remove `data/<season>/sec/`, and add `seasons.<s>.baselines` to `meta.json`. Verify with pytest that power cells equal the sum across conferences, SEC-only holds only SEC shots, and rebuilding twice is byte-identical.
- [x] 2.4 Fall back to `scoreValue` when a shooting play's `pointsAttempted` is 0 or missing (design D6), and bump per-game files to schema 3 so every game is re-fetched once. Verify with pytest that a fixture with every `pointsAttempted` zeroed parses to the same attempts as the original, and that free throws stay excluded.

## 3. Fetcher run and backfill

- [x] 3.1 Update `scripts/fetch.py` to use membership-driven schedules (about 80 teams) and report per-conference counts in its summary. Verify that `python3 scripts/fetch.py --season 2027 --dry-run` lists the planned upgrade re-fetches plus new games and writes nothing.
- [x] 3.2 Run the 2026-27 backfill. Verify that:
  - LSU shots still match ESPN box scores for every LSU game;
  - `baseline/sec.json` totals equal the pre-change `sec/cells.json` totals for the same games, except for shots recovered by the `scoreValue` fallback (2.4), each checked against its box score (result: 7,269 → 7,271; the 2 recovered misses bring Florida and South Carolina in line with their box scores);
  - coverage is reported per baseline in `meta.json`;
  - a second run changes no files.
- [x] 3.3 Update `README.md` (data layout, baseline description, run time) and the main spec Purpose lines that still say "SEC-wide". Verify the README's commands run as written.

## 4. Front end

- [x] 4.1 Add the "Compare with" select, built from `meta.seasons[s].baselines` with Power conferences as the default. Fetch `baseline/<id>.json` lazily, cache it, and remember the choice in browser storage, wrapped in try/catch. Verify in the browser that switching re-colors hexes and the table without changing the subtitle's shot counts, and that the choice survives a reload.
- [x] 4.2 Replace hardcoded "SEC" labels in hex tooltips, the zone table header and the freshness line with the selected baseline's short label and counts. Verify in the browser for both choices at desktop and 375 px widths.
- [x] 4.3 Show the data-unavailable message if a baseline file fails to load. Verify by temporarily renaming `baseline/power.json`.

## 5. Integration check

- [x] 5.1 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, and serve the site locally with the backfilled data. Verify all tests pass and the page loads with no console errors.
