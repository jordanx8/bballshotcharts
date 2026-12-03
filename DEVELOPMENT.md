# Development

How the data is fetched, stored and published. For what the site does, see the [README](README.md).

## Run the fetcher locally

It needs Python 3.11+ and only the standard library.

```bash
python3 scripts/fetch.py --dry-run          # show what would be fetched, write nothing
python3 scripts/fetch.py                    # update the current season (college, then NBA)
python3 scripts/fetch.py --season 2026      # backfill another season (2026 = 2025-26)
python3 scripts/fetch.py --league nba       # only the NBA: Pelicans + NBA baseline
python3 scripts/fetch.py --league ncaam     # only college: LSU + Division I baselines
```

A plain run does college first and then the NBA. If either league's team lookup fails, the run stops with an error, and that league's files are left as they were.

ESPN names a season by the year it ends, so 2026-27 is `--season 2027`. Each run reads the season's Division I conferences and teams from ESPN's Division I standings (one request), collects the schedules of every Division I team, and fetches only completed games that are new, failed last time, finished in the last 3 days (to pick up ESPN's late corrections), or stored in an older format. A second run with nothing new changes no files.

Division I teams play about 5,500 games a season (1,504 were complete by late November 2026). Reading 365 schedules takes about 2 minutes, so a typical nightly run takes about 3 minutes; a backfill takes about 11 minutes per 1,500 games (about 35 minutes for a full season). Per-game files are about 4 KB each, roughly 22 MB for a full season. If the Division I membership lookup fails, or any power conference is missing from it, the run stops without changing anything.

### NBA (Pelicans)

The NBA pass reads ESPN's 30-team NBA list (one request; fewer than 30 teams stops it without changing anything), then each team's regular-season schedule (`seasontype=2`, so NBA Cup games are in, preseason and playoffs are out). It fetches games with the same rules as college. That's about 30 schedule requests plus about 15 new games on a typical night, and about 1,230 games for a full season. The 2026-27 backfill (286 games through Nov 28) took 317 requests, and NBA per-game files average about 10 KB, so a full season's `games/` folder is about 12 MB. The Pelicans' `shots.json` and `possessions.json` were 0.7 MB and 1.4 MB after 20 games.

### Team and player profiles

For the current season only, after each league's shot data, the fetcher also saves the tracked team's record, standing and logos (one request), its roster (one request), and ESPN's season averages for every roster player and every player with shots this season (one request each). That's about 20 requests per team. These files are a nice-to-have: if a request fails or ESPN's answer looks wrong, the run prints a `WARNING`, keeps the previous file (or a player's previous averages), and still succeeds. A backfill of a past season doesn't touch them, because ESPN only describes the current season. The files are rewritten only when something in them changed.

## Data layout

```
data/
  teams.json                  the two teams and their league facts (court lines, periods, baselines), for the site
  meta.json                   last update time, seasons, coverage counts (college)
  <season>/
    conferences.json          Division I conference membership used this season
    games.json                every completed game on a Division I team's schedule
    games/<gameId>.json       per game: LSU shots + shot counts per court cell, by conference and position
    lsu/shots.json            every LSU field-goal attempt (rebuilt from games/)
    lsu/possessions.json      every possession in LSU games, both teams, with LSU's five on the floor
    lsu/team.json             LSU's record, standing and logos (current season)
    lsu/players.json          LSU players' headshots, jersey, position and ESPN season averages (current season)
    baseline/power.json       power-conference baseline: [x, y, pa, fga, fgm, pts] per 1-ft cell
    baseline/sec.json         SEC-only baseline, same format
    baseline/d1.json          all-Division I baseline, same format
    baseline/<id>-g|f|c.json  the same baselines limited to guards, forwards or centers
  nba/
    meta.json                 same shape as data/meta.json, for the NBA
    <season>/
      games.json              every completed regular-season game on an NBA schedule (with season_type)
      games/<gameId>.json     per game: Pelicans shots and possessions + NBA shot counts per court cell, by position
      nop/shots.json          every Pelicans field-goal attempt
      nop/possessions.json    every possession in Pelicans games, both teams, with the Pelicans' five on the floor
      nop/team.json           the Pelicans' record, standing and logos (current season)
      nop/players.json        Pelicans players' headshots, jersey, position and ESPN season averages (current season)
      baseline/nba.json       NBA average: all 30 teams, same format as the college baselines
      baseline/nba-g|f|c.json NBA average for guards, forwards or centers
```

Coordinates are ESPN's: integer feet, with `x` from 0 to 50 across the court (rim at 25) and `y` in feet from the rim toward half court. Baselines count shots by Division I teams only (365 teams in 32 conferences in 2026-27, LSU included), in every game they play: "Power conferences" sums the ACC, Big Ten, Big 12, SEC and Big East (79 teams), "SEC only" the 16 SEC teams, and "All Division I" every conference. 2-vs-3 comes from ESPN's `pointsAttempted`, falling back to `scoreValue` in the occasional game where ESPN reports 0 there.

## Automation

| Workflow | When | What it does |
|---|---|---|
| `update-data.yml` | Nightly at 10:00 UTC, Oct–Apr, plus manual runs | Runs the tests and the fetcher (college, then NBA), then commits `data/` only if it changed. When it commits, it calls the deploy. |
| `deploy-pages.yml` | Pushes to `main` that touch `site/` or `data/`, calls from `update-data`, manual runs | Copies `site/` with `data/` mounted at `data/`, then publishes to GitHub Pages. |

To backfill a season, open **Actions → Update data → Run workflow** and enter the season year, such as `2026` for 2025-26.

### One-time GitHub setup

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
2. **Settings → Actions → General → Workflow permissions:** choose **Read and write permissions**, so the nightly job can commit data.
3. Push to `main`, then run **Update data** once by hand. The site will be at `https://<owner>.github.io/bballshotcharts/`.

If a nightly run fails, for example because ESPN changed its format or was unreachable, nothing is committed and the site keeps serving the last good data. The failed run's log names the missing field or the game that failed.

## Tests

```bash
python3 -m venv .venv && .venv/bin/pip install pytest
.venv/bin/pytest
node --test 'site/tests/*.test.js'
```

## Preview the site

```bash
python3 scripts/serve.py
```

Then open http://localhost:8000. The script serves `site/` with `data/` mounted at `site/data/`, the same way the Pages deploy lays them out.

## How possessions are counted

Possessions are rebuilt from ESPN's play-by-play for LSU's and the Pelicans' games only (both teams). The full rules are in `openspec/changes/lsu-possessions/design.md` (D1–D2), with the NBA differences in `openspec/changes/pelicans-toggle/design.md` (D4); in short:

- A possession ends on a made field goal (after any and-one free throw), the last made free throw of a trip, a defensive rebound by the other team, a turnover, or the end of a period: a half in college, a quarter or overtime in the NBA. An offensive rebound continues it. A foul after a made basket (a "Shooting Foul", say) doesn't end it, so an and-one stays one possession.
- **Transition** means the first shot, turnover or foul came within 8 seconds of a defensive rebound or steal. College lists a steal as its own play; the NBA only names it in the turnover ("... turnover (X steals)"), and both count.
- Lineups start from the box-score starters and follow every substitution: college "X subbing in" / "X subbing out" entries, and NBA "A enters the game for B" entries (A comes in, B goes out).
- Every game's possession points must add up to both teams' final scores; a game that doesn't is withheld with a reason instead of being published.
