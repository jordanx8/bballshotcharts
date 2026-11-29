# Tasks

## 1. Team registry and store layout

- [x] 1.1 Add the team and league registry (D1) in `scripts/shotdata/` with LSU (ncaam, 99) and the Pelicans (nba, 3), and write `data/teams.json` from it; verify with a pytest that the JSON matches the registry
- [x] 1.2 Make `SeasonStore` take a data root and a team id (D2) so the college data stays at `data/<season>/lsu/` and the NBA data goes under `data/nba/<season>/nop/`; verify that the existing `tests/test_store.py` passes unchanged and a new test writes an NBA layout to a temp dir
- [x] 1.3 Write NBA freshness and seasons to `data/nba/meta.json` (same shape as `data/meta.json`) without changing the college `meta.json`; verify with a store test and by checking that `site/tests/data.test.js` still passes

## 2. NBA ingest

- [x] 2.1 Save fixtures from real Pelicans games (start with 401909335, the Nov 27 game at the Clippers, plus a schedule and the teams list) under `tests/fixtures/nba_*`; verify that the files load in a pytest
- [x] 2.2 Parse the NBA team list and stop when it lists fewer than 30 teams; verify with a test that a 29-team response raises and writes nothing
- [x] 2.3 Keep only regular-season schedule events (season type 2, NBA Cup included) and record `season_type` in `games.json`; verify with a test that a playoff event is dropped
- [x] 2.4 Run `parse_game` for the NBA with the single `NBA` baseline key and positions G/F/C; verify that the fixture's Pelicans FGA, FGM and 3PA equal its box score and every attempt has a valid location
- [x] 2.5 Add an NBA pass to `fetch.py` (both leagues by default, `--league ncaam|nba` to run one) that builds `baseline/nba*.json` and `nop/shots.json`; verify that `python3 scripts/fetch.py --league nba --dry-run` lists the Pelicans' games and writes nothing
- [x] 2.6 Document the NBA data layout, run time and the `--league` flag in the README; verify that the documented commands run as written

## 3. NBA possessions

- [x] 3.1 Make `build_possessions` league-aware: treat quarters and OT as periods (D4.1); verify that the fixture's possessions have periods 1-4 and each period's first possession is `period_start`
- [x] 3.2 Follow "A enters the game for B" substitutions using participants, cross-checked against the text (D4.2); verify that all fixture possessions have exactly five Pelicans players and lineup changes match the substitution plays
- [x] 3.3 Count turnovers whose text credits a steal as live-ball turnovers (D4.3); verify with a test that the following possession's start is `live_turnover`
- [x] 3.4 Run reconciliation on Pelicans games and write `nop/possessions.json`; verify that the fixture's possession points equal both final scores and a tampered score withholds the game with a reason
- [x] 3.5 Update the "How possessions are counted" section of the README for NBA rules; verify that it matches D4

## 4. Site: team toggle and court

- [x] 4.1 Read `data/teams.json` and resolve the team from `?team=`, then the stored preference, then `lsu`, in `site/js/data.js`; verify with node tests for address, stored-preference and default cases
- [x] 4.2 Add the two-option team toggle to the header of `index.html` and `insights.html`. Switching reloads that team's season list, shots, baselines and possessions and resets the player, game and baseline (keeping view and minimum settings); verify with a node test of the reset logic and in the browser preview
- [x] 4.3 Make `court.js` and `zones.js` take league geometry (D5); verify with zone tests that an NBA corner three at about 22 ft, 7 ft up is corner 3 and a 23-ft straight-on two is long 2, with the existing college zone tests unchanged
- [x] 4.4 Make Compare with list only the team's baselines, disabled with its label shown when there's one option, and label the half/quarter filter and dot details by league; verify in the preview that the Pelicans show "NBA avg" and quarters 1-4 plus OT
- [x] 4.5 Put the team name in the page title and heading, show the "data unavailable" message for a team without data, and keep `team` on the link between pages; verify in the preview by switching team and following the Insights link
- [x] 4.6 Update the README's site description for the toggle; verify that it matches the behavior in the preview

## 5. Site: Insights for the Pelicans

- [x] 5.1 Point shot quality, assists, possessions and lineups at the selected team's files and baseline; verify in the preview that every Insights section renders Pelicans data
- [x] 5.2 Label start-of-period context "Start of a quarter" for the NBA; verify with a `possessions.test.js` case
- [x] 5.3 Add NBA play-type rules (D7) ahead of the fallbacks; verify with test cases for "Step Back Jump Shot", "Tip Shot", "Turnaround Hook Shot" and "Pullup Jump Shot", and that existing college cases give the same categories

## 6. Automation and rollout

- [x] 6.1 Add October to the `update-data.yml` cron (D8) and update the README automation table; verify the workflow YAML parses and the table matches
- [x] 6.2 Backfill the 2026-27 NBA season locally with `python3 scripts/fetch.py --league nba`; verify that it reports no unexpected unprocessed games, that the Pelicans possession counts reconcile, and record the per-game file size in the README
- [x] 6.3 Run the full checks (`.venv/bin/pytest`, `node --test 'site/tests/*.test.js'`) and check both teams on both pages in `scripts/serve.py`; verify that everything passes and existing LSU links without `team` still open LSU

## Workflow follow-up

- Archive this change after review; `lsu-insights` must be archived from its earlier changes first, or together with this one.
