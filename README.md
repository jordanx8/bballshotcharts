# LSU Shot Charts

Shot charts for LSU men's basketball, showing where each player shoots and how efficient they are from each spot compared with power-conference teams (or the SEC alone).

- **Data:** a GitHub Actions job pulls play-by-play from ESPN every night during the season and commits it to `data/` as JSON.
- **Site:** a static page in `site/`, published with GitHub Pages, with three views of the same filtered shots. The Hex and Zones views compare against the baseline chosen in the "Compare with" menu: power conferences (the default), all of Division I, or SEC only.
  - **Hex:** a hexagon for each area of the court. Its size shows how often the player shoots from there, and its color shows smoothed points per shot vs the baseline.
  - **Zones:** ten zones (under 8 ft; 8–16 ft left/center/right; long 2; corner 3 left/right; above-the-break 3 left/center/right), each labelled with makes/attempts and FG%. Each zone is green when its FG% is more than 3 points above the baseline's FG% for that zone, yellow when within 3, and red when more than 3 below. Zones under the **Min. attempts** setting (default 10, adjustable from 1 to 50 and remembered in your browser) are gray, with their numbers still shown.
  - **Heat:** where the shots come from. A smoothed heatmap counts attempts at and around each spot (makes and misses alike) on a single-hue orange scale: darker where more shots were taken in light mode, brighter in dark mode. The legend is labelled in attempts and fits whatever is selected, and hovering or tapping a spot shows the exact attempts and makes within 3 ft. "Compare with" and Min. attempts don't affect this view.
  - **Same position:** when a single player is selected, a "Same position (G/F/C)" toggle, off by default and remembered in your browser, switches the Hex and Zones comparisons to players at that position (guards, forwards or centers) from the conferences in "Compare with". A player's position is their most common ESPN listing (PG/SG count as guards, SF/PF as forwards). Every baseline label names the position while it's on. It doesn't affect Heat.
  - An optional dot layer shows every shot in any view, and the zone table below the chart repeats the zone numbers.

## Run the fetcher locally

It needs Python 3.11+ and only the standard library.

```bash
python3 scripts/fetch.py --dry-run          # show what would be fetched, write nothing
python3 scripts/fetch.py                    # update the current season
python3 scripts/fetch.py --season 2026      # backfill another season (2026 = 2025-26)
```

ESPN names a season by the year it ends, so 2026-27 is `--season 2027`. Each run reads the season's Division I conferences and teams from ESPN's Division I standings (one request), collects the schedules of every Division I team, and fetches only completed games that are new, failed last time, finished in the last 3 days (to pick up ESPN's late corrections), or stored in an older format. A second run with nothing new changes no files.

Division I teams play about 5,500 games a season (1,504 were complete by late November 2026). Reading 365 schedules takes about 2 minutes, so a typical nightly run takes about 3 minutes; a backfill takes about 11 minutes per 1,500 games (about 35 minutes for a full season). Per-game files are about 4 KB each, roughly 22 MB for a full season. If the Division I membership lookup fails, or any power conference is missing from it, the run stops without changing anything.

## Data layout

```
data/
  meta.json                   last update time, seasons, coverage counts
  <season>/
    conferences.json          Division I conference membership used this season
    games.json                every completed game on a Division I team's schedule
    games/<gameId>.json       per game: LSU shots + shot counts per court cell, by conference and position
    lsu/shots.json            every LSU field-goal attempt (rebuilt from games/)
    baseline/power.json       power-conference baseline: [x, y, pa, fga, fgm, pts] per 1-ft cell
    baseline/sec.json         SEC-only baseline, same format
    baseline/d1.json          all-Division I baseline, same format
    baseline/<id>-g|f|c.json  the same baselines limited to guards, forwards or centers
```

Coordinates are ESPN's: integer feet, with `x` from 0 to 50 across the court (rim at 25) and `y` in feet from the rim toward half court. Baselines count shots by Division I teams only (365 teams in 32 conferences in 2026-27, LSU included), in every game they play: "Power conferences" sums the ACC, Big Ten, Big 12, SEC and Big East (79 teams), "SEC only" the 16 SEC teams, and "All Division I" every conference. 2-vs-3 comes from ESPN's `pointsAttempted`, falling back to `scoreValue` in the occasional game where ESPN reports 0 there.

## Automation

| Workflow | When | What it does |
|---|---|---|
| `update-data.yml` | Nightly at 10:00 UTC, Nov–Apr, plus manual runs | Runs the tests and the fetcher, then commits `data/` only if it changed. When it commits, it calls the deploy. |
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
