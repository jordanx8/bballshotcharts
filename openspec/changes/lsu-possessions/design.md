# Design

## Context

See proposal.md for motivation.
- **Pipeline today:** `parse_game` reads only shooting plays. Per-game files are schema 4.
- **Spike (8 LSU games, 2026-27):**
  - Play types include Substitution, Defensive/Offensive/Dead Ball Rebound, Steal, Lost Ball Turnover, PersonalFoul, MadeFreeThrow, Jumpball, timeouts and End Period.
  - Substitutions read "X subbing in/out for LSU" with the player as `participants[0]`.
  - Box score athletes carry `starter`. Replaying substitutions from the starters gave exactly 5 LSU players at every LSU shot in all 8 games.
  - Shot-context points per shot: transition 1.45, second chance 1.16, half court 1.03.
- **Insights page:** added by `shot-insights`, with the shared `data.js` filters.

## Goals / Non-Goals

**Goals:**
- Possession totals that reconcile exactly with the box score (points per team per game).
- Simple, documented rules for possession boundaries and context, so the numbers can be trusted and explained.
- Lineup numbers that show their sample size and filter out tiny samples.

**Non-Goals:**
- Possessions for non-LSU games, and D1 or power baselines for possession stats.
- Second-level timing precision (ESPN's clock is the only time source).
- Play calls or defensive schemes.

## Decisions

### D1. Possession boundaries
Walk the game's plays in order, tracking which team has the ball.

**A possession ends when:**
- a field goal is made, unless it's an and-one: when free throws follow, the possession ends after the last free throw;
- the last free throw of a trip is made;
- the other team gets a defensive rebound;
- a turnover happens, whether a lost ball, a steal, or another turnover type;
- the half ends.

**An offensive rebound continues the same possession,** and that possession gets `oreb: true`.

Points are every point the team scores during the possession, including free throws. Fouls and timeouts don't change who has the ball.

Jump balls and team or dead-ball rebounds set possession to whoever the play credits. Ambiguous events are logged per game; the target is none.

### D2. How a possession started, and its context
- **start:** `def_rebound`, `live_turnover` (a steal), `dead_turnover`, `opp_score` (after a made field goal or the last free throw), or `period_start`.
- **context:**
  - `transition`: the start was `def_rebound` or `live_turnover`, and the possession's first shot, turnover or foul came within 8 seconds of the start on the game clock;
  - `second_chance`: points scored after an offensive rebound within the possession, recorded separately as `second_chance_pts`;
  - `half_court`: everything else.

The 8-second threshold sits in one constant.

### D3. Lineups
- **Starting five:** the game begins with the box score starters, and every substitution is applied as it comes, across both halves. ESPN logs halftime lineup changes as ordinary substitutions; resetting to the starters at halftime would be wrong. Tracking continuously gave exactly five players on every possession in all 8 spike games.
- **Lineup on a possession:** the lineup when the possession starts. Substitutions during a free-throw trip apply to the next possession.
- **Validation:** any possession where LSU doesn't have exactly 5 players is flagged and dropped from lineup numbers, but still counted in team totals. The run summary reports how many were flagged; the target is zero.
- **Stored per possession:** the sorted list of five LSU athlete ids.

### D4. Storage
Each LSU game file gains `lsu_possessions`, a list of possession records with these fields:
- `team` ("LSU" or "OPP"), `half`, `start_clock`, `end_clock`, `secs`
- `start`, `context`, `oreb`, `end`, `pts`, `second_chance_pts`
- `lineup` (five LSU ids), `fga`, `fta`, `tov`

The rebuild concatenates them into `data/<season>/lsu/possessions.json`, sorted by game and order. The per-game schema bumps to 5, so the existing re-fetch rule upgrades every stored game. That costs about 11 minutes for the D1 season today, the same as a full backfill. LSU shot rows gain `possession`, the index of the possession the shot belongs to, so shots and possessions can be joined.

### D5. Verification against the box score
For every LSU game:
- the sum of LSU possession points must equal LSU's final score;
- the opponent's possession points must equal the opponent's final score;
- LSU and opponent possession counts must be within 3 of each other.

The run fails a game, marking it unprocessed with a reason, if the points don't reconcile, rather than publishing wrong numbers.

### D6. Play type from shot wording
`playType(desc, pa)` maps ESPN's wording to: dunk, tip-in, alley-oop, driving layup, layup, floater, hook, step-back, pull-up, turnaround, catch-and-shoot 3 (any other 3), and mid-range jumper (any other 2). The rule order is fixed and tested, for example "tip in dunk" counts as a tip-in.

It runs client-side from the stored `desc`, so the categories can be adjusted without re-fetching.

### D7. Insights sections
**Play type and context:**
- A context table showing possessions, share, points per possession, and turnover rate.
- A play-type table showing attempts, share, FG% and points per shot, sorted by points per shot. Rows under 10 attempts are greyed.

These follow the filters:
- With a player selected, the context table covers possessions with that player on the floor, and the play-type table covers that player's shots.
- Game, venue and half filters apply to both tables.

**Lineups:**
- **Five-man table:** offensive and defensive possessions, points per 100 possessions each way, and net rating. A "Min. possessions" setting (default 25, remembered) controls which rows show, and each row shows its possession counts.
- **On/off table, per player:** offense, defense and net per 100 possessions with the player on the floor and off it, plus possessions each way.
- **Player filter:** a selected player limits the five-man table to lineups including them and highlights their on/off row.
- **Other filters:** game, venue and half apply. The shot-type filter doesn't, and the page says so.

## Risks / Trade-offs

- [Possession rules miscount in edge cases such as and-ones, technicals or jump balls] → Reconcile points with the box score for every game. A game that fails is withheld with a reason instead of being published wrong.
- [Lineup samples are tiny early in the season] → The minimum-possessions setting, counts on every row, and the on/off table as the steadier view.
- [The 8-second transition rule is a heuristic] → Documented on the page ("first action within 8 s of a defensive rebound or steal") and kept in one constant.
- [Re-fetching for schema 5 takes as long as a full backfill] → It's a one-time cost of about 11 minutes, and the nightly run picks it up automatically.

## Migration Plan

1. Ship the pipeline. The next run re-fetches every game (schema 5) and publishes `lsu/possessions.json`.
2. Verify that every LSU game reconciles with its box score and that no possessions were flagged for lineups.
3. Ship the two Insights sections.

Rollback: revert the commit.
