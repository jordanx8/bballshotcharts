# LSU Shot Charts

Shot charts for LSU men's basketball, showing where each player shoots and how efficient they are from each spot compared with the SEC average.

- **Data:** a GitHub Actions job pulls play-by-play from ESPN every night during the season and commits it to `data/` as JSON.
- **Site:** a static page in `site/`, published with GitHub Pages. The map has a hexagon for each area of the court: its size shows how often the player shoots from there, and its color shows points per shot compared with the SEC. An optional dot layer shows every shot, and a zone table gives the exact numbers.

## Run the fetcher locally

It needs Python 3.11+ and only the standard library.

```bash
python3 scripts/fetch.py --dry-run          # show what would be fetched, write nothing
python3 scripts/fetch.py                    # update the current season
python3 scripts/fetch.py --season 2026      # backfill another season (2026 = 2025-26)
```

ESPN names a season by the year it ends, so 2026-27 is `--season 2027`. Each run fetches only completed games that are new, failed last time, or finished in the last 3 days, which picks up ESPN's late corrections. A second run with nothing new changes no files.

## Data layout

```
data/
  meta.json                   last update time, seasons, coverage counts
  <season>/
    games.json                every completed game on an SEC team's schedule
    games/<gameId>.json       per game: LSU shots + SEC shot counts per court cell
    lsu/shots.json            every LSU field-goal attempt (rebuilt from games/)
    sec/cells.json            SEC baseline: [x, y, pa, fga, fgm, pts] per 1-ft cell
```

Coordinates are ESPN's: integer feet, with `x` from 0 to 50 across the court (rim at 25) and `y` in feet from the rim toward half court. The SEC baseline covers every game played by the 16 SEC teams, LSU included, counting only SEC teams' shots.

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
