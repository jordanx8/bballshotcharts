# Design

## Context

The motivation is in proposal.md (Why). The LSU pipeline today:

- `scripts/fetch.py` reads Division I membership from the standings, walks 365 team schedules, fetches each completed game's `summary`, and hands it to `parse_game` (shots plus baseline cells by conference and position). For LSU games it also calls `build_possessions`. `LSU_ID = "99"` and the college endpoint `BASE` are module constants.
- `possessions.py` assumes halves, follows lineups from "subbing in" and "subbing out" text, and finds live-ball turnovers through a separate `Steal` play.
- The site hardcodes the LSU paths (`data/<season>/lsu/shots.json`), the college court (`court.js` `arc3 22.1458`, `corner3 21.6563`, 12-ft lane) and zone geometry (`zones.js` `cornerBreak 4.6`, `ARC`), the "Start of a half" label and the "LSU" titles.

A sample Pelicans game (401909335, Nov 27, 2026 at the Clippers) shows how ESPN's NBA feed compares:

- **Same as college:** x runs 0..50 with y in feet from the rim, every attempt had a coordinate, `pointsAttempted`/`scoreValue` are present, assists are `participants[1]`, and the box score has positions G/F/C.
- **Different:** periods 1-4 plus OT; 63 `Substitution` plays worded "A enters the game for B"; no `Steal` plays, only "(X steals)" inside the turnover's text; and richer shot types ("Pullup Jump Shot", "Step Back Jump Shot", "Tip Shot", "Turnaround Hook Shot").

## Goals / Non-Goals

**Goals:**
- One code path for both teams, driven by a team registry, so behavior differences are data rather than forks.
- No changes to existing LSU files and no broken LSU links.
- Pelicans possessions must reconcile with final scores, the same check LSU games pass.

**Non-Goals:**
- Supporting arbitrary teams or leagues, or a team picker.
- Playoff games or a season-type filter.
- Conference or division NBA baselines.
- Moving the college data to a `ncaam/` folder.

## Decisions

### D1. Team registry, shared by fetcher and site

A small registry describes the two teams. It lives in Python for the fetcher, and a JSON copy is committed as `data/teams.json` so the site reads the same facts:

```
lsu: league ncaam, espn_id 99,  name "LSU Tigers",           data root data/<season>/,     shots lsu/
nop: league nba,   espn_id 3,   name "New Orleans Pelicans", data root data/nba/<season>/, shots nop/
```

Each league entry holds its ESPN base URL, court geometry, period name ("half" or "quarter") and baseline ids.

*Alternative:* hardcoding `if team == "nop"` branches. Rejected, because the differences would be scattered across eight or more files.

### D2. Data layout: NBA beside college, not a migration

```
data/
  meta.json                 college freshness and seasons, unchanged
  teams.json                registry (D1)
  <season>/...              college, unchanged
  nba/meta.json             NBA freshness and seasons, same shape as data/meta.json
  nba/<season>/
    games.json, games/<id>.json
    baseline/nba.json, nba-g.json, nba-f.json, nba-c.json
    nop/shots.json, nop/possessions.json
```

`SeasonStore` takes a team (and so its league's root) instead of assuming `data/<season>` and `lsu/`. Each league root has its own `meta.json` of the same shape, so the site loads `<team data root>/meta.json` the same way for both teams. Per-game payloads keep the same format. For the NBA there is a single "conference" key, `NBA`, so baseline code can be reused without changes.

*Alternative:* moving the college data to `data/ncaam/<season>/` for symmetry. Rejected, because it would rewrite all ~1,500 stored games and their history for no viewer benefit.

### D3. NBA membership and game selection

- **Membership:** the 30 teams from the NBA `teams` endpoint (one request). Fewer than 30 stops the run with nothing written, mirroring the Division I check.
- **Schedules:** `teams/<id>/schedule?season=<y>&seasontype=2`. Only regular-season events are kept (`season.type == 2`); NBA Cup games are type 2, so they're included. The stored game index records `season_type` so a later playoff filter wouldn't need a refetch.
- **Refetch rules:** the same as college (new, failed, last 3 days, older format).
- **Season default:** `default_season` already maps Oct 2026 to 2027, which is correct for the NBA too.

### D4. Possession rules become league-aware

`build_possessions(summary, team_id, league)`, with three NBA rules:

1. **Periods:** quarters and OTs are periods just like halves. Start labels come out as `period_start`; the site shows "Start of a quarter" for the NBA. The 8-second transition window stays.
2. **Substitutions:** for plays typed `Substitution` and worded "A enters the game for B", `participants[0]` comes in and `participants[1]` goes out. The plan is to rely on participant order and use the text only as a cross-check, with a test pinning the order down.
3. **Steals:** a turnover whose text contains "steals" (or which has a second participant on the other team) counts as a live-ball turnover, just like college's separate `Steal` play.

Reconciliation (possession points must equal the final score) applies unchanged. A Pelicans game that fails is withheld with a reason, like LSU.

### D5. Court and zone geometry per league

`court.js` and `zones.js` read their geometry from the selected league instead of constants:

| | NCAA (now) | NBA |
|---|---|---|
| 3-pt arc radius | 22.1458 | 23.75 |
| Corner 3 distance | 21.6563 | 22.0 |
| Corner break (y from rim) | 4.6 | ~8.9 (sqrt(23.75^2 - 22^2)) |
| Lane width | 12 | 16 |
| Restricted area | 4 | 4 |

The ten zone definitions keep the same ids and labels, so the zone table and colors don't change; only the boundaries move. Hex bins, heat and smoothing don't depend on the league.

### D6. Team toggle on the site

- `?team=lsu|nop` in the address, then the stored preference `team`, then `lsu`. Links without `team` open LSU, so every existing link keeps working.
- The two-option segmented control sits in the header of both pages. Switching team reloads that team's meta (season list), shots, baseline choices and possessions; it resets the player, game and baseline selections and keeps view, dots and min-attempt settings.
- The page `<title>` and `<h1>` use the team name ("Pelicans Shot Charts", "Pelicans Insights"). The `localStorage` prefix stays `lsu-shot-charts.` so existing preferences survive.
- "Compare with" lists only the team's baselines. For the Pelicans that's one option, which stays visible but disabled so the label still names the baseline.

### D7. NBA play types

ESPN's NBA play text is often generic ("makes 2-foot two point shot"), while the shot type is specific ("Driving Finger Roll Layup", "Step Back Jump Shot"). So NBA shots are classified from the shot type, with an order-sensitive rule list:

- "tip" / "putback" -> Tip-in
- "alley oop" -> Alley-oop; "dunk" -> Dunk
- "driving ... layup/finger roll", "layup driving" -> Driving layup; other layups -> Layup
- "floating" -> Floater; "hook" -> Hook
- "step back" -> Step-back 2 / Step-back 3
- "pullup" -> Pull-up 2 / Pull-up 3
- "turnaround" / "fade away" -> Turnaround / fade-away
- otherwise Catch-and-shoot 3 or Mid-range jumper

College keeps classifying from the play text with its existing rules, so LSU tables don't change.

### D7b. Missed heaves

The NBA no longer counts a missed end-of-period heave as a field-goal attempt, and ESPN's box score leaves it out (game 401909839 shows this). ESPN types these plays "Heave Jump Shot". NBA parsing skips missed heaves in shot records and baseline totals; made heaves still count. The play still runs through possession rebuilding, so scores reconcile.

### D8. Schedule

The `update-data.yml` cron becomes `0 10 * 10,11,12,1,2,3,4 *`. College runs in October just find nothing new. The NBA regular season ends mid-April, inside the current window.

## Risks / Trade-offs

- **[Risk] ESPN's participant order on substitutions may vary** → Mitigation: cross-check against the "enters the game for" text, fail the game's lineups (flagged, as now) when they disagree, and add fixtures from several games.
- **[Risk] NBA run time and size:** 30 extra schedule requests plus about 15 games a night is small, but a first backfill is about 300 games now and 1,230 for a full season → Mitigation: the same rate limit and refetch rules as college. Measure per-game file size on the backfill and record it in the README.
- **[Risk] NBA coordinates cluster at y = -3..0 under the rim and near the corners** → Mitigation: the existing coordinate range check already accepts them. Verify the corner-3 zone counts against ESPN's 3PA in tests.
- **[Trade-off] A single baseline option** leaves "Compare with" disabled for the Pelicans. Conference baselines are a later, additive change.
- **[Trade-off] The capability is still named `lsu-insights`** even though it now covers the Pelicans. A rename can come when that capability is archived into the main specs.

## Migration Plan

1. Ship the fetcher and store changes with tests, then run the NBA backfill manually (`--league nba`, or as part of the normal run).
2. Ship the site toggle once `data/nba/2027/` exists. Before then the Pelicans option shows the "data unavailable" message.
3. Rollback: revert the site commit. The NBA data folder is unused by the LSU paths and can stay or be deleted.
