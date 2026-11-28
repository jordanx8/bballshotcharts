# Tasks

## 1. Possession model

- [x] 1.1 Capture a trimmed full play-by-play fixture for one LSU game (all play types; every play kept and fields trimmed, about 130 KB because the play text is needed) plus its box score teams and players with `starter`. Verify it loads and has substitutions, rebounds, turnovers and free throws.
- [x] 1.2 Add `scripts/shotdata/possessions.py` implementing design D1–D3 (boundaries, start and context, lineups). Verify with pytest:
  - hand-built sequences for an offensive rebound, an and-one, a transition, a dead-ball turnover, and a substitution at a dead ball;
  - on the fixture, possession points equal both final scores and every LSU possession has five players.
- [x] 1.3 Add box-score reconciliation (D5). A game that fails is marked unprocessed with a reason naming both totals. Verify with a pytest that drops a free throw from the fixture and checks the game is withheld.

## 2. Storage and backfill

- [x] 2.1 Store `lsu_possessions` in LSU game files (schema 5), add `possession` to LSU shot rows, rebuild `lsu/possessions.json`, and report flagged lineups in the run summary. Verify with pytest that every LSU shot references a possession in its game and that rebuilding twice is byte-identical.
- [x] 2.2 Run the 2026-27 backfill. Verify that:
  - all LSU games reconcile;
  - 0 possessions are flagged;
  - LSU and opponent possession counts are within 3 per game;
  - all baselines are unchanged;
  - a second run changes no files.

  Record the run time. Result: about 11 minutes. All 8 LSU games reconcile, LSU and opponent counts are within 2, and 0 possessions are flagged. SEC baselines and previously stored games' cells are identical; D1 and Power grew only by newly finished games. The second run changed only the 4 games that finished in between, plus their rebuilt summaries.

## 3. Insights sections

- [x] 3.1 Add `site/js/possessions.js`: context aggregates, `playType(desc, pa)` (D6), lineup and on/off aggregates. Verify with node tests: play-type rule order (including tip-in dunk), context PPP on a small set, lineup offense and defense per 100, on/off splits.
- [x] 3.2 Render the context and play-type tables with filters and the player behavior from D7, replacing the placeholder. Verify in the browser that the team's context possessions sum to the total and that a selected player's play types cover only their shots.
- [x] 3.3 Render the lineup table (min possessions default 25, remembered) and the on/off table, with the player filter behavior and the shot-filter note. Verify in the browser for the whole team and one player, at desktop and 375 px.
- [x] 3.4 Update `README.md` with the possession data, the rules (link to design D1–D2) and the new sections. Verify the description matches the page.

## 4. Integration check

- [x] 4.1 Run all tests, then check the Insights page in light and dark mode at desktop and 375 px. Verify there are no console errors and no page-level horizontal scroll.

## Workflow follow-up

- Possible later change: possession data for all D1 games, for baseline comparisons of context and play-type efficiency.
- Archive after `shot-insights`.
