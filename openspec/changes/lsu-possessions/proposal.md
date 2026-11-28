# Proposal

## Why

Shot data alone can't say which kinds of possessions work for LSU. It also can't say which lineups score and defend best, because points come from free throws as well as shots, possessions also end in turnovers, and lineups change with substitutions.

ESPN's full play-by-play for LSU's games has everything needed to rebuild every possession: rebounds, steals, turnovers, fouls, free throws, and clean substitution entries. A spike on 8 games found exactly five LSU players on the floor at 100% of LSU shots. Shot-level numbers already show transition shots at 1.45 points per shot vs 1.03 in the half court; possessions would make that a real points-per-possession comparison.

## What Changes

- **Pipeline:** rebuild every possession in each LSU game, for both LSU and the opponent. Each possession records:
  - team, half, start and end clock, and length;
  - how it started (defensive rebound, steal or live-ball turnover, dead-ball turnover, opponent score, start of half);
  - its context (transition, half court), whether it included an offensive rebound, and how it ended;
  - points, including free throws;
  - the five LSU players on the floor.

  Published as `data/<season>/lsu/possessions.json`.
- **Insights page, play type and context:**
  - points per possession by context: transition, second chance, half court, after an opponent's score;
  - points per shot by play type, from ESPN's shot wording (dunk, layup, driving layup, floater, hook, tip-in, catch-and-shoot 3, pull-up, step-back, mid-range jumper);
  - each with counts and shares, following the filters.
- **Insights page, lineups:**
  - five-man units with possessions, offensive and defensive points per 100 possessions, and net rating, filtered by a minimum-possessions setting;
  - a player on/off table, the steadier view at small sample sizes;
  - a selected player limits lineups to those including them.
- Out of scope: possession data for non-LSU games and baseline comparisons for possession stats, play calls (ESPN doesn't record them), and opponent player analysis.

## Capabilities

### New Capabilities

None. `lsu-insights` is introduced by `shot-insights`, which this change extends.

### Modified Capabilities
- `shot-data-ingest`: rebuild and publish possessions for LSU games, with lineups.
- `lsu-insights`: adds the play type and context section and the lineups section to the Insights page.

## Impact

- `scripts/shotdata/possessions.py` (new, pure, with pytest), `fetch.py` and `store.py`: possessions built from each LSU game's full play-by-play during the normal run, stored per game, and rebuilt into `lsu/possessions.json`. LSU games are about 30 a season, so the cost is negligible.
- **Per-game files:** LSU game files gain `lsu_possessions`, and the schema version bumps so LSU's games are re-fetched once. Non-LSU games are unaffected beyond that bump.
- **Site:** `site/js/possessions.js` (pure aggregates with node tests) and two new sections in `insights.js`.
- Depends on `shot-insights` (the Insights page and shared filters). Archive after it.
