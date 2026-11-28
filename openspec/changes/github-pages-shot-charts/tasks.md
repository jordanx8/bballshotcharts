# Tasks

## 1. Project scaffolding

- [ ] 1.1 Create `scripts/`, `tests/`, `tests/fixtures/`, `data/` and `site/`, and add a `.gitignore` for Python caches. Verify the directories exist and `git status` shows no cache files.
- [ ] 1.2 Capture trimmed ESPN fixtures from real 2026-27 games into `tests/fixtures/`: one LSU game summary with only a few plays and its boxscore athletes, one game with a shot lacking coordinates, one game with no plays, and one team schedule. Verify each fixture loads as JSON and is under 50 KB.

## 2. ESPN parsing

- [ ] 2.1 Implement play parsing: pick out field-goal attempts using `shootingPlay` and `pointsAttempted` of 2 or 3, read the result and points from `scoringPlay`/`scoreValue`, take shooter and assister from `participants`, map names from the boxscore, and validate coordinates. Verify with pytest against the fixtures, including that free throws are excluded and an assisted make names its assister.
- [ ] 2.2 Add response-shape validation that raises an error naming any missing required field. Verify a pytest case that strips a required field gets the named error.
- [ ] 2.3 Implement schedule parsing that returns completed game IDs with date, opponent and home/away. Verify that pytest on the schedule fixture excludes scheduled games.

## 3. Data store and aggregation

- [ ] 3.1 Implement per-game outputs: LSU shot rows, plus SEC cell counts keyed by `(x, y, pointsAttempted)` with fga/fgm/pts, written to `data/<season>/sec/games/<gameId>.json`. Shots without valid coordinates are excluded and counted. Verify with pytest on the fixtures.
- [ ] 3.2 Implement the rebuild of `lsu/shots.json`, `sec/cells.json`, `games.json` and `data/meta.json` from the per-game files, sorted deterministically. Verify a pytest case that processing a game twice produces byte-identical output, and that a game shared by two SEC teams is counted once.
- [ ] 3.3 Add a test that compares LSU FGA, FGM and 3PA in the parsed fixture game against that game's boxscore totals. Verify it passes.

## 4. Fetcher CLI

- [ ] 4.1 Implement `scripts/fetch.py` with `--season` and `--dry-run`. It holds the hardcoded 16 SEC team IDs, uses about 3 requests per second with retry and backoff on 429/5xx, selects games that are unprocessed or finished in the last 3 days, and records unprocessed games with a reason without aborting. Verify `python3 scripts/fetch.py --season 2027 --dry-run` prints planned fetch counts and writes nothing.
- [ ] 4.2 Run a real backfill: `python3 scripts/fetch.py --season 2027`. Verify that LSU's per-game FGA matches ESPN box scores for every completed game, that `sec/cells.json` covers about 99% of SEC FGA, and that a second run changes no files.
- [ ] 4.3 Write `README.md` covering what the project is, how to run the fetcher locally, the data layout, and how to backfill a season. Verify that the README's commands run as written.

## 5. Front end: court and data loading

- [ ] 5.1 Create `site/index.html` and the ES module structure, loading pinned D3 v7 and d3-hexbin from a CDN. Fetch `data/meta.json`, the season's `lsu/shots.json` and `sec/cells.json`, and show a readable message if loading fails. Verify by serving locally (`python3 -m http.server`), checking that the page loads without console errors, and checking that renaming a data file shows the error message.
- [ ] 5.2 Draw the NCAA men's half court at true scale as SVG: rim, lane, restricted arc, and the 3-point line with its 22' 1.75" arc and corners. Verify visually that dots plotted from known "N-foot" descriptions land at the matching distance and that corner 3s sit outside the line.

## 6. Front end: efficiency math and hex map

- [ ] 6.1 Implement the smoothing and shrinkage module from design D7, with all constants in one config object. Verify with a JS unit test (node, no framework) that a hand-computed case matches and that a single make in an empty area does not produce a strong positive Δ.
- [ ] 6.2 Render the hex map: size by raw count capped at p95, diverging color on Δ, muted style below the threshold, and no hexagons for empty areas. Verify in the browser for the whole team and for one player.
- [ ] 6.3 Add hexagon details on hover/tap showing attempts, makes, PPS, SEC PPS and Δ, or "not enough shots" when muted. Verify by hovering and tapping in the browser at desktop and 375 px widths.
- [ ] 6.4 Add the legend for size, color and muted style, plus a last-updated time from `meta.json`. Verify that both are visible.

## 7. Front end: dots, zones and filters

- [ ] 7.1 Add the dot overlay toggle with distinct make/miss marks and details on hover/tap showing opponent, date, half, clock and description. Verify in the browser.
- [ ] 7.2 Implement zone classification from design D8, with 2 vs 3 decided by `pointsAttempted`. Verify with a JS unit test covering each zone, including a 3PA right at the arc landing in a 3-point zone.
- [ ] 7.3 Render the zone table with attempts, makes, FG%, PPS, SEC PPS, Δ and a totals row. Verify that the team totals match the sum of the 3.3-verified box score figures.
- [ ] 7.4 Add filters for player/team, game/opponent, home/away, half, and assisted vs unassisted. The hex map, dots and table all react to them, and the SEC baseline does not change. Verify in the browser that combined filters work and that a "no shots match" state appears.
- [ ] 7.5 Make the layout responsive at 375 px with no horizontal scroll. Verify with a 375 px viewport check.

## 8. GitHub Actions and Pages

- [ ] 8.1 Add `.github/workflows/deploy-pages.yml`, triggered on push to `main` for `site/**` or `data/**` and by `workflow_call`. It assembles `site/` plus `data/` and deploys with `upload-pages-artifact` and `deploy-pages`. Verify that the workflow file passes `actionlint` if available, or with a YAML syntax check otherwise.
- [ ] 8.2 Add `.github/workflows/update-data.yml`: a nightly in-season cron plus `workflow_dispatch` with a `season` input. It runs the tests and the fetcher, commits `data/` only when changed using `contents: write`, then calls the deploy workflow. Verify with a YAML syntax check and by reviewing that the commit step skips when nothing changed.
- [ ] 8.3 Document in `README.md` the one-time repo settings: Pages source set to "GitHub Actions" and workflow write permissions enabled. Verify that the steps match the GitHub settings UI.

## 9. Cleanup and end-to-end check

- [ ] 9.1 Delete `main.py`, `lsu_2025-26_pbp.csv`, `lsu_player_makes.csv` and `lsu_player_misses.csv`. Verify that `git status` and `ls` no longer show them.
- [ ] 9.2 End-to-end: push to GitHub, enable Pages, trigger `update-data` manually, and confirm the deploy runs and the live site shows current data with a recent last-updated time. Verify by opening the Pages URL on desktop and on a phone.

## Workflow follow-up

- Tune smoothing σ, shrinkage k, the mute threshold and the color palette after a few weeks of data (design Open Questions).
- Archive the change once the live site is verified.
