# Proposal

## Why

The current shot chart is a one-off matplotlib script hardcoded to one player and one game, fed by a hand-exported CSV whose make/miss, 3PT, FT and assist columns are wrong for every game since Dec 19, 2025. We want an always-current, shareable site that shows where each LSU player is most efficient relative to the SEC, without anyone running scripts by hand.

A spike against ESPN's public JSON (Nov 28, 2026) showed the raw source is clean: play-by-play FGA/3PA match the box score exactly in all 8 LSU games so far, and 99.8% of SEC teams' shots carry valid coordinates. The breakage came from the old processing layer, so reading ESPN directly makes this feasible now.

## What Changes

- Add a Python fetcher that reads ESPN's game summary JSON for LSU games and for every game played by the 16 SEC teams, fetching only games not yet processed.
- Add a scheduled GitHub Actions workflow that runs the fetcher nightly and commits the resulting JSON data to the repository.
- Store every LSU field-goal attempt (shooter, assister, location, result, game context) and SEC-wide per-hex shot totals as the efficiency baseline. The baseline counts all games played by SEC teams, conference and non-conference.
- Add a static site, published with GitHub Pages, showing an LSU shot chart as a hex map: hex size encodes shot volume, hex color encodes smoothed points-per-shot relative to the SEC baseline at that location.
- Add a dot overlay toggle showing individual makes and misses, and a nine-zone table with exact attempts, FG% and points per shot vs SEC.
- Add filters for player, game/opponent, home/away, half, and assisted vs unassisted.
- Scope is LSU's offense only; opponent shots and defensive charts are out of scope.
- **BREAKING**: Remove `main.py`, `lsu_2025-26_pbp.csv`, `lsu_player_makes.csv` and `lsu_player_misses.csv`. Past seasons can be re-fetched from ESPN instead.

## Capabilities

### New Capabilities
- `shot-data-ingest`: Fetching shot data from ESPN, normalizing it, maintaining LSU shot records and the SEC baseline, and keeping the data current on a schedule.
- `shot-efficiency-chart`: The interactive chart: hex map, efficiency coloring vs SEC, dot overlay, zone table and filters.
- `site-publishing`: Building and serving the static site on GitHub Pages from the committed data.

### Modified Capabilities

None. No specs exist yet.

## Impact

- New: `scripts/` (Python fetcher), `data/` (committed JSON), `site/` (static front end), `.github/workflows/` (data update and Pages deploy).
- Removed: `main.py` and the three CSV files at the repo root (untracked, so deletion is permanent).
- Dependencies: Python 3 with the standard library or `requests` in Actions; D3 loaded in the browser. Matplotlib, pandas and mplcursors are no longer used.
- External: ESPN's undocumented public site API (`site.api.espn.com`). No key is required, but the format can change without notice.
- Repository settings: GitHub Pages must be enabled, and Actions needs write permission to commit data.
