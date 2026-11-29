# Proposal

## Why

The site only covers LSU men's basketball. The same views (Hex, Zones, Heat, shot quality, assists, possessions, lineups) would be just as useful for the New Orleans Pelicans. ESPN's NBA feed has the same shot coordinates and fields as the college feed: in a sample Pelicans game (401909335), all 179 attempts had a location. Most of the pipeline and the site can be reused once the college-specific rules are made team-aware.

## What Changes

- A team toggle at the top of both pages switches the whole site between **LSU Tigers** and **New Orleans Pelicans**. The choice is kept in the page address (`?team=nop`) and remembered in the browser. Switching team resets the player and baseline selections.
- The project supports exactly two fixed teams through a small team registry (id, league, court geometry, baseline options). A general team picker is out of scope.
- The fetcher gains an NBA pass. It reads all 30 NBA team schedules, fetches completed **regular-season** games (NBA Cup games included, playoffs excluded), records every Pelicans field-goal attempt and rebuilds the Pelicans' possessions and lineups.
- An **NBA average** baseline from all 30 teams, with guard, forward and center versions for the Same position toggle. This is the only "Compare with" option for the Pelicans.
- The court and zones follow the selected team's league: the NBA uses a 23' 9" arc, 22' corners and a 16-ft lane.
- Possession rebuilding handles NBA play-by-play: quarters and overtimes, "X enters the game for Y" substitutions, and steals that only appear inside the turnover's text.
- Play-type classification covers NBA shot wording (step-back, turnaround/fade-away, tip shots, hooks).
- The nightly job also runs in October, so it picks up the NBA's opening weeks.
- The site title becomes team-neutral, with the selected team's name in the headings.
- LSU data stays at `data/<season>/`. NBA data goes under `data/nba/<season>/`. Existing LSU links keep working and open LSU.

## Capabilities

### New Capabilities
- `team-selection`: choosing which team the site shows, how the choice carries through links and stored preferences, and what changes with it.

### Modified Capabilities
- `shot-data-ingest`: adds the Pelicans' shot records, NBA regular-season game selection, the NBA average baseline, NBA possession rules and the October schedule.
- `shot-efficiency-chart`: the court drawing and zones follow the selected team's league, and "Compare with" lists that team's baselines.
- `lsu-insights`: every Insights section works for the Pelicans, with quarter-based context labels and NBA play types. This capability is defined by the unarchived `shot-insights`, `lsu-possessions` and `lineup-combinations` changes and isn't in `openspec/specs/` yet, so this delta only adds requirements.

## Impact

- **Code:** `scripts/fetch.py`, `scripts/shotdata/espn.py`, `scripts/shotdata/possessions.py`, `scripts/shotdata/store.py`; `site/js/data.js`, `site/js/app.js`, `site/js/court.js`, `site/js/zones.js`, `site/js/possessions.js`, `site/js/insights.js`; `site/index.html`, `site/insights.html`.
- **Data:** new `data/nba/<season>/` tree. That's about 1,230 games for a full season, likely larger per game than college, so expect roughly 10 MB or more per NBA season. `meta.json` gains an NBA section.
- **Automation:** `update-data.yml` cron adds October. Each nightly run adds about 30 schedule requests plus the new NBA games.
- **Tests:** new fixtures built from real Pelicans games for parsing, possessions and reconciliation.
- **External:** relies on ESPN's undocumented NBA endpoints (`/sports/basketball/nba/...`), just as the college data does.
