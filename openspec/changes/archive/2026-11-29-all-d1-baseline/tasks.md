# Tasks

## 1. Division I membership and baseline

- [x] 1.1 Capture a trimmed Division I standings fixture (group 50: every conference's id, abbreviation and team ids) into `tests/fixtures/`, under 50 KB. Verify it loads and lists 32 conferences.
- [x] 1.2 Parse Division I standings into `{conference key: [team ids]}` per design D1: power conferences keep ACC/BE/B10/B12/SEC by group id, the others use their uppercased abbreviation. Fail with a named error when the response is malformed, a power conference is missing or empty, or fewer than 300 teams are listed. Verify with pytest on the fixture and on edited copies covering each failure.
- [x] 1.3 Switch `fetch.py` to the single Division I membership request, keeping the fail-before-writing behavior. Verify the existing membership-failure test and a new missing-power-conference case leave the data directory byte-identical.
- [x] 1.4 Add the `d1` baseline ("All Division I", "D1 avg", all conferences) with G/F/C versions. Verify with pytest that d1 counts a game between two non-power teams that power and SEC don't, and that rebuilding twice is byte-identical.

## 2. Backfill

- [x] 2.1 Run `python3 scripts/fetch.py --season 2027 --dry-run`, then the backfill. Verify that:
  - power and SEC baselines (all eight files) have identical cells to before;
  - the D1 totals and coverage are reported;
  - LSU shots still match ESPN box scores;
  - a second run changes no files.

  Record the run time and data size. Result: 1,498 games processed and 6 with no play-by-play. Backfill took 11 min and the rerun 3 min with 0 files changed. `data/` is 6.6 MB, about 4 KB per game. D1 has 160,538 shots, all with locations, and all 8 power/SEC files are unchanged.

## 3. Page

- [x] 3.1 Make sure the "Compare with" menu reads Power conferences (default), All Division I, SEC only, and that All Division I works with the Same position toggle. Verify in the browser that labels read "D1 avg" and "D1 avg, forwards" and that the freshness line shows the D1 baseline's games and shots.
- [x] 3.2 Update `README.md` (baselines, data layout, run times, repo size). Verify the README's commands run as written.

## 4. Integration check

- [x] 4.1 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, then check Hex and Zones with All Division I in light and dark mode at desktop and 375 px. Verify all tests pass with no console errors and no horizontal scroll.

## Workflow follow-up

- Possible later change: prune per-game files for finished seasons to limit repo growth.
- Archive after `power-conference-baseline` and `position-baseline`.
