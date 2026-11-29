# Design

## Context

See proposal.md for motivation. Current state:
- `SEC_TEAM_IDS` is hardcoded in `scripts/shotdata/espn.py`.
- Each per-game file `data/<season>/games/<id>.json` holds a flat `cells` map for SEC shooters, and `store.py` sums those into `data/<season>/sec/cells.json`.
- The page loads that one file, and "SEC" is hardcoded in its labels.

Spike results from Nov 28, 2026:
- `site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings?group={id}&season={YYYY}` returns each conference's members under `standings.entries[].team`.
- Group ids: ACC 2, Big East 4, Big Ten 7, Big 12 8, SEC 23. That gives 18 + 11 + 18 + 16 + 16 = 79 teams for 2026-27.
- These teams' schedules hold 1,585 games, 483 of them completed so far. Today's 122 SEC-team games take 656 KB, about 5.4 KB per game.

## Goals / Non-Goals

**Goals:**
- One fetch covers both baselines. The SEC-only option costs no extra requests.
- Past seasons get the conference membership of that season.
- The browser downloads only the baseline it's showing.

**Non-Goals:**
- Arbitrary conference combinations in the UI. Only "Power conferences" and "SEC only" are offered. The per-conference data allows more later.
- Baselines for opponents or non-power teams.
- Pruning or compressing per-game files.

## Decisions

### D1. Membership from ESPN standings, cached per season
Each run fetches the five standings pages for the season and writes `data/<season>/conferences.json`:
```
{ "conferences": { "SEC": {"group": 23, "name": "...", "teams": ["99", ...]}, ... } }
```
- `BASELINE_CONFERENCES = {"ACC": 2, "BE": 4, "B10": 7, "B12": 8, "SEC": 23}` in code is the only configuration.
- If a standings request fails, or returns no teams, the run fails loudly without writing anything. A shrunken team list would silently skew the baseline.

*Alternatives:* a hardcoded 79-team list, which breaks on realignment and on past seasons; checking each team's `groups` field via ~360 team requests, which is slower and noisier.

### D2. Per-game cells keyed by conference, with a schema version
Per-game files become (schema 3 after D6; schema 2 had the same shape):
```
{ "schema": 3, "game_id", "date", "teams", "lsu_shots",
  "cells": { "SEC": {"x,y,pa": [fga, fgm, pts]}, "B12": {...} },
  "fga": {"SEC": n, ...}, "excluded": {"SEC": n, ...} }
```
A shot goes under its shooting team's conference. In a game between two power teams from different conferences, each side's shots go to its own conference. Shots by teams outside the five conferences are ignored.

Each file also stores `membership`, a short hash of the season's `conferences.json` team lists that were used to split it. Game selection gains one rule: a processed game is re-fetched when its file lacks `"schema": 3` or its `membership` hash differs from the current one. The 121 existing files upgrade on the first run with no manual migration, and a mid-season membership change, which is rare, re-fetches the season once (about 10 minutes).

### D3. Published baselines
The rebuild sums per-game cells into the following:
```
data/<season>/baseline/
  power.json      all five conferences combined
  sec.json        SEC only
```
Each file has the same shape as today's `sec/cells.json` (`columns`, `cells`, `games`, `fga`, `excluded`), plus `id` and `label`. Per-conference totals for ACC, BE, B10 and B12 stay in the per-game files and in `meta.json`. They are not published as separate files until the UI needs them.

`data/<season>/sec/` is deleted by the rebuild.

`meta.json` gains `seasons.<s>.baselines`: `{power: {label, games, fga, excluded}, sec: {...}}`. The page builds its dropdown from that, so the labels come from data rather than code.

### D4. Schedules: union of 79 teams, fetched every run
The run fetches schedules for every member team, which is about 80 requests, or roughly 30 seconds at 3 requests per second. Game ids are de-duplicated as today. The re-fetch window, unprocessed-retry and fail-loud rules are unchanged.

The first 2026-27 run fetches about 480 games and takes about 3 minutes. A full season's backfill is about 1,600 games and 10 minutes, well within an Actions job.

### D5. Front end: "Compare with" dropdown
- A select in the filter row, listing `meta.seasons[s].baselines` with Power conferences first as the default.
- Changing it fetches `baseline/<id>.json` the first time, caches it, and re-renders.
- It's independent of the shot filters, and the choice is remembered in browser storage as a per-viewer convenience.
- All "SEC" wording in tooltips, the table header and the freshness line becomes the selected baseline's short label: "Power avg" or "SEC avg".

### D6. Fall back to `scoreValue` when `pointsAttempted` is 0
The backfill found 3 of 481 games where every shooting play has `pointsAttempted: 0`:
- 401918053 (Houston vs Cal)
- 401920887 (Charlotte vs Seton Hall)
- 401920511 (Rutgers vs Houston)

The parser silently skipped all their shots. On shooting plays, `scoreValue` carries the attempt's value for makes and misses alike. Using it as the fallback matched the box scores for all six teams, except one Houston FGA short, and agreed with the description's "three point" wording on every play.

The fallback applies only when `pointsAttempted` is 0 or missing. A play is a field-goal attempt when the resolved value is 2 or 3, so free throws (`scoreValue` 1) stay excluded.

Per-game files move to `"schema": 3` so every stored game is re-fetched once with the fixed parser.

### D7. Tests
- Fixture: one trimmed standings response.
- A cross-conference game fixture built from the existing LSU fixture by re-labelling the opponent's team id to a Big 12 team.
- Tests cover:
  - shots split by conference;
  - non-power shots ignored;
  - schema-1 files being selected for re-fetch;
  - power = sum of conferences;
  - a standings failure aborting without writes.

## Risks / Trade-offs

- [ESPN standings shape changes] → Validate the fields like other responses and fail loudly with the field name.
- [Repo grows by about 9 MB per season] → Acceptable for now. Per-game files compress well in git. Pruning is a possible later change.
- [Nightly run time roughly triples] → Still a few minutes. The concurrency group already prevents overlapping runs.
- [Membership looked up at run time can change mid-season, which is rare] → Each run rebuilds from the current membership file, so baselines stay internally consistent. A changed membership triggers a one-time re-fetch of the season via the membership hash stored in each game file (D2).
- [The power baseline shifts colors on the live site] → Expected. That's the point of the change, and the SEC-only option remains for comparison.

## Migration Plan

1. Ship the code. The next nightly run (or a manual one) fetches membership, re-fetches the 121 schema-1 games, and backfills about 360 new power-conference games.
2. Verify the coverage numbers in `meta.json` and that `sec.json` totals equal the old `sec/cells.json`.
3. The page reads `baseline/` files; `sec/cells.json` is removed in the same commit.

Rollback: revert the commit. The old data files come back with it.
