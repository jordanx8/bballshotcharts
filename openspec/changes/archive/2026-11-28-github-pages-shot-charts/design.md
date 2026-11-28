# Design

## Context

See proposal.md for motivation. Facts from the Nov 28, 2026 spike that shape the approach:

- **Source endpoints** (public, no key):
  - Schedule: `site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/{teamId}/schedule?season={YYYY}`. `season=2027` means 2026-27.
  - Game: `.../summary?event={gameId}`. Returns `plays`, `boxscore` and `header`.
- **Shot fields** on each play:
  - A field-goal attempt has `shootingPlay: true` and `pointsAttempted` of 2 or 3; a free throw has `pointsAttempted` of 1.
  - `scoringPlay` and `scoreValue` give the result and points.
  - `team.id` is the shooting team. `participants[0]` is the shooter and `participants[1]`, when present, is the assister. Athlete names come from `boxscore.players`.
  - `type.text` is one of JumpShot, LayUpShot, DunkShot or TipShot.
- **Coordinates** are integer feet. `x` runs 0..50 across the court with the rim at x=25. `y` is feet from the rim toward half court, about -1..30, and is already folded onto one half-court. The distance `hypot(x-25, y)` matched the description's "N-foot" text with a median error of 0.24 ft.
- **Reliability**: play-by-play FGA and 3PA matched the box score exactly in all 8 LSU games. In the 122 SEC-team games, 99.8% of shots had valid coordinates, and 1 game returned no plays.
- The `teams?groups=23` filter is ignored by ESPN, so the 16 SEC team IDs must be listed explicitly: 333, 8, 2, 57, 61, 96, 99, 145, 344, 142, 201, 2579, 2633, 251, 245, 238.

## Goals / Non-Goals

**Goals:**
- A zero-maintenance pipeline: nightly runs, idempotent reprocessing, and safe re-runs.
- A static site with no build step and no backend.
- Smoothing and hex size can be tuned in the browser without regenerating data.

**Non-Goals:**
- Opponent or defensive shot data, and any team besides LSU in the chart.
- Live in-game updates. Data reflects completed games as of the last nightly run.
- Free throws in charts or zones.
- Player tracking across seasons, or multi-season views in the UI. The data layout allows them later, but this change does not build them.

## Decisions

### D1. Read ESPN JSON directly in Python, not via ncaahoopR
The old CSV's breakage came from the ncaahoopR parsing layer. The raw JSON is clean, and reading it directly removes an R toolchain from Actions. The fetcher uses only the standard library, `urllib` and `json`, so the workflow needs no dependency install.
*Alternatives:* ncaahoopR in R, which is what produced the broken fields; sportsdataverse/hoopR, an extra dependency layered on the same source.

### D2. Store the SEC baseline as per-game, per-coordinate-cell counts
Coordinates are integer feet, so a cell `(x, y, pointsAttempted)` with `fga, fgm, pts` is lossless. Each processed game writes one small file of cell counts. The run then rebuilds `sec/cells.json` by summing those files.
- **Lossless:** the browser can re-bin into any hex size or zone, so hex radius and smoothing stay client-side.
- **Idempotent:** re-fetching a game overwrites its file instead of double-counting in a running total.

*Alternatives:* store pre-binned per-hex totals, which locks in hex size and can't be safely updated incrementally; commit raw summaries, which adds about 400 KB per game to git history.

### D3. Data layout keyed by season
```
data/
  meta.json                      last run time, seasons available, current season
  <season>/                      e.g. 2027
    games.json                   game list: id, date, opponent, home/away, status, processed
    lsu/shots.json               every LSU FGA (one row per shot)
    games/<gameId>.json          per-game LSU shots + cell counts for SEC shooters
    sec/cells.json               summed SEC baseline cells
```
LSU shot rows contain: game id, date, opponent, home or away, half, clock, shooter id and name, assister id and name (nullable), x, y, `pointsAttempted`, made, points, shot type, and description text. LSU shots are included in the SEC baseline.

### D4. Incremental fetching with a short re-fetch window
Each run:
1. Pulls the 16 SEC schedules.
2. Collects completed game IDs. A game shared by two SEC teams is counted once.
3. Fetches any game that is unprocessed or finished within the last 3 days, which picks up ESPN's late play-by-play corrections.
4. Writes the per-game files.
5. Rebuilds `cells.json` and `lsu/shots.json`.

A game that returns no plays is marked `processed: false` with a reason, and is retried on later runs. Requests are throttled to about 3 per second, and one failed game does not abort the run.

### D5. GitHub Actions: two workflows
- **`update-data.yml`**: runs nightly on a cron during the season (Nov–Apr, around 10:00 UTC) and on `workflow_dispatch` with an optional `season` input for backfills. It runs the fetcher and commits `data/` only when something changed, using the `contents: write` permission.
- **`deploy-pages.yml`**: runs on pushes to `main` that touch `site/` or `data/`. It assembles `site/` plus `data/` into one artifact and deploys it with `actions/upload-pages-artifact` and `actions/deploy-pages`. Pages is configured with the source "GitHub Actions".

A data commit made with the default `GITHUB_TOKEN` does not trigger other workflows. So `update-data.yml` calls the deploy as a reusable workflow, triggering it with `workflow_call`, after committing.

### D6. Front end: plain HTML/JS with D3 from a CDN
- A single page: `site/index.html`, plus ES modules for court drawing, binning/smoothing and UI.
- D3 v7 is loaded from a pinned CDN URL, with no bundler. It's used for the Lab color interpolation. Hex binning is a small in-house module rather than `d3-hexbin`, so the math runs in Node tests without a CDN.
- The page fetches `data/meta.json`, the season's `lsu/shots.json` and `sec/cells.json` at load.

*Alternatives:* React or Svelte, a framework plus build step the page doesn't need; plain SVG without D3, which means hand-rolling hexbin and color scales.

### D7. Efficiency coloring math (client-side)
- **Grid:** pointy-top hexes of radius 2.5 ft over the half court.
- **Smoothing:** for each hex center `c`, compute Gaussian-weighted sums over the selected LSU shots, with `σ = 4 ft`: `W = Σ w_i` and `P = Σ w_i · pts_i`. Compute the same for SEC cells, weighted by each cell's counts, to get the SEC points per shot (PPS) at `c`: `S = P_sec / W_sec`.
- **Shrinkage:** `pps_adj = (P + k·S) / (W + k)`, with `k = 10`. The displayed value is `Δ = pps_adj − S`.
- **Mute:** if `W < 8`, the hex is drawn grey and shown as "not enough shots".
- **Color:** a diverging scale centered on 0, saturating at ±0.4 PPS.
- **Size:** hex area is proportional to the raw count of selected LSU shots in that hex, with the scale capped at the 95th percentile. Hexes with zero shots are not drawn.

All of these constants live in one config object so they're easy to tune.

### D8. Zone geometry
Two vs three comes from `pointsAttempted`, never from location. Location only splits zones:
- **RIM:** 2PA within 4 ft of the rim.
- **PAINT-L / PAINT-R:** other 2PA inside the lane (|x−25| ≤ 6 and y ≤ 13.75), split by side.
- **MID-L / MID-C / MID-R:** remaining 2PA. MID-C is within ±22.5° of the rim-to-half-court axis.
- **C3-L / C3-R:** 3PA with y ≤ 4.6, below the break of the 3-point line.
- **WING3-L / WING3-R / TOP3:** other 3PA. TOP3 is within ±22.5°.

Left and right are from the shooter's view facing the basket. The court SVG draws the NCAA men's 3-point line (22' 1.75" arc, 21' 7.875" corners) so zones and the drawing line up.

### D9. Testing
- Unit tests (pytest) for play parsing, cell aggregation, rebuild idempotence and zone classification. They use small, trimmed ESPN fixtures captured from real games.
- A JS unit test for the smoothing/shrinkage math with a hand-computed case.
- The fetcher has a `--dry-run` mode that prints counts without writing.

## Risks / Trade-offs

- [ESPN changes or removes the undocumented API] → Validate the shape of each response and fail the run loudly with a clear error. The last committed data keeps the site working. Fixtures in tests show exactly which fields are relied on.
- [Rate limiting or blocking from GitHub runners] → Throttle requests and fetch incrementally (normally a few dozen games per night), and retry with backoff on 429/5xx responses.
- [Small samples make player hexes noisy early in the season] → Smoothing, shrinkage toward the SEC average and the mute threshold. The zone table always shows raw attempts.
- [A non-conference game at a low-major arena lacks coordinates] → Shots without valid coordinates are counted in totals metadata but excluded from cells. The coverage percentage is recorded in `meta.json`.
- [Nightly commits add git history] → Per-game files are small, a few KB each, and commits only happen when something changed.
- [The old CSVs are untracked, so deleting them is permanent] → Accepted. The same seasons can be re-fetched cleanly from ESPN with `season=2026`.

## Migration Plan

1. Land the fetcher, the workflows and the site.
2. Enable Pages with the source set to GitHub Actions, and allow workflow write permissions.
3. Run `update-data` manually to backfill 2026-27, then confirm the deploy.
4. Delete `main.py` and the three CSVs.

Rollback: disable the cron and revert the commit. Pages keeps serving the last deployment.

## Open Questions

- Exact diverging color palette and legend wording. These are visual tuning only.
- Whether to tune `σ`, `k` and the mute threshold after a few weeks of data. They're constants in one config object, so no spec change is needed.
