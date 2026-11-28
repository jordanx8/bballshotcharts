# Proposal

## Why

The baselines cover the power conferences (79 teams) and the SEC. That leaves out most of college basketball, so there's no way to compare an LSU player with Division I as a whole. ESPN's Division I standings list every conference and team in one request, which fits the existing per-conference design.

## What Changes

- Read each season's Division I membership (all conferences and teams, 365 teams in 32 conferences for 2026-27) from ESPN's Division I standings, in one request.
- Fetch every completed game played by a Division I team, and count shots by Division I teams in every baseline. Non-D1 opponents still don't count.
- Publish an "All Division I" baseline alongside "Power conferences" and "SEC only", including guard, forward and center versions.
- Add "All Division I" to the "Compare with" menu. **Power conferences stays the default.**
- The power-conference and SEC-only baselines keep the same totals for the same games.
- Out of scope: comparisons by individual conference (other than SEC), and any change to the Heat view.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `shot-data-ingest`: Membership covers all of Division I, and an all-D1 baseline is published.
- `shot-efficiency-chart`: The "Compare with" menu gains "All Division I".

## Impact

- `scripts/shotdata/espn.py`, `store.py`, `fetch.py`: Division I membership lookup, conference keys for all conferences, and the new baseline.
- `data/`: games grow from about 480 to about 1,700 so far this season (roughly 5,500 for a full season). Per-game files are about 4–6 KB, so roughly 25–35 MB per full season in the repo.
- Run time: the first backfill takes about 10 minutes now and about 30 for a full season. Nightly runs make about 365 schedule requests (about 2 minutes) plus that day's games.
- `site/`: one more menu option. The page builds the menu from `meta.json`, so this is mostly data.
- Builds on `power-conference-baseline` and `position-baseline`. Archive after both.
