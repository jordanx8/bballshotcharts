# Tasks

## 1. Positions in the pipeline

- [x] 1.1 Add `normalize_position` (design D1) and read each shooter's position from the box score in `parse_game`; add `position` to LSU shot rows. Verify with pytest: G/PG/SG → G, F/SF/PF → F, C → C, NA/missing → none, and that the fixture's LSU shots all get a position.
- [x] 1.2 Store per-game cells, `fga` and `excluded` keyed by conference then position (G, F, C, "-"), and bump per-game files to schema 4 so stored games are re-fetched. Verify with pytest that a schema-3 file is selected for re-fetch and that a shot with no position lands under "-".
- [x] 1.3 Publish `baseline/<id>-g.json`, `-f.json` and `-c.json` for `power` and `sec` (with `position`, `label`, `short`), and add `positions` sizes to `meta.json`. Verify with pytest that G + F + C + "-" equals the all-positions cells for every location, and that rebuilding twice is byte-identical.

## 2. Backfill

- [x] 2.1 Run the 2026-27 fetch. Verify that `baseline/power.json` and `sec.json` have identical cells to before the run, that the position files add up, that LSU shots still match ESPN box scores for every game, and that a second run changes no files.

## 3. Page

- [x] 3.1 Add the "Same position (X)" toggle: visible only for a single player with a known position (their most common position), off by default, remembered in browser storage with try/catch. It loads `baseline/<id>-<pos>.json` lazily and is cached. Verify in the browser that it's hidden for the whole team, unchecked for a first-time guard, and that turning it on changes hex colors and zone ratings while the subtitle's shot counts stay the same.
- [x] 3.2 Name the position in every baseline label (legends, tooltips, the zone table header, the freshness line with that baseline's games and shots), and note in the Heat view that the toggle doesn't apply there. Verify for a center with SEC only that labels read "SEC avg, centers", and that switching "Compare with" or the player loads the right file.
- [x] 3.3 Update `README.md` with the toggle and the new data files. Verify that the description matches the page.

## 4. Integration check

- [x] 4.1 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, then check the toggle with Hex and Zones, both "Compare with" choices, light and dark mode, at desktop and 375 px. Verify all tests pass with no console errors and no horizontal scroll.

## Workflow follow-up

- Archive after `power-conference-baseline` and `zone-efficiency-view`.
- The all-D1 baseline remains set aside. ESPN's Division I standings (group 50) list all 32 conferences and 365 teams, which fits the per-conference design if it's picked up again.
