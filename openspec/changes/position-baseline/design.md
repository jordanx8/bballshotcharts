# Design

## Context

See proposal.md for motivation. Current state:
- **Pipeline:** per-game files (`schema` 3) store LSU shots plus baseline cells keyed by conference: `cells[conf]["x,y,pa"] = [fga, fgm, pts]`. They also store per-conference `fga` and `excluded` counts and a membership hash. The rebuild publishes `baseline/power.json` and `baseline/sec.json`, and `meta.json` lists them under `seasons.<s>.baselines`.
- **Page:** the page loads a baseline file by id when "Compare with" changes, and shows `short` labels such as "Power avg".
- **Source:** ESPN box scores give every athlete a `position.abbreviation`. In 122 saved SEC-team games, 12,583 player entries split as G 7,023, F 4,592, C 891, a few PG/SG/SF/PF, 29 "NA", and none missing. LSU's players are all labelled.

## Goals / Non-Goals

**Goals:**
- One fetch still covers every baseline. Position splits add no ESPN requests.
- The page downloads a position file only when the toggle is on for a player.
- The all-positions baselines stay byte-identical in content to today's for the same games, so existing views don't shift.

**Non-Goals:**
- Positions finer than G/F/C, or inferring position from shot locations or height.
- Position baselines for the whole-team view, or for the Heat view (which has no baseline).
- Handling a player listed at different positions in different games beyond taking their most common one.

## Decisions

### D1. Normalize positions to G, F, C
`normalize_position(abbr)`:
- `G`, `PG`, `SG` → `G`
- `F`, `SF`, `PF` → `F`
- `C` → `C`
- anything else, including `NA` or a missing value → `None`

Each shot's position comes from the shooter's entry in that game's box score.
- A shot by a player with no position still counts in the all-positions baseline. It just isn't in any position baseline.
- LSU shot rows gain `position`. A player's position in the page is their most common position across their shots.

### D2. Per-game cells keyed by conference, then position
Per-game files move to `"schema": 4`:
```
cells:    { conf: { pos: { "x,y,pa": [fga, fgm, pts] } } }   pos in G, F, C, "-"
fga:      { conf: { pos: n } }
excluded: { conf: { pos: n } }
```
`"-"` holds shots without a usable position, so all-positions totals stay complete.

The existing schema check re-fetches every stored game once. That's about 480 games now, roughly 3–4 minutes at the current throttle.

*Alternative:* a separate position-only cell map next to the conference map. That duplicates totals and lets them drift apart.

### D3. Published files
The rebuild writes, for each baseline id in `power` and `sec`:
- `baseline/<id>.json`: all positions. Content is unchanged from today for the same games.
- `baseline/<id>-g.json`, `<id>-f.json` and `<id>-c.json`: one position each. These have the same shape as today's files, plus `position` (`"G"`, `"F"` or `"C"`), a `label` such as "Power conferences, guards", and a `short` such as "Power avg, guards".

`meta.json` `seasons.<s>.baselines.<id>` gains `positions: { G: {games, fga, excluded}, F: ..., C: ... }`, so the page can show sizes without downloading files.

### D4. The toggle
- A checkbox in the filter row reads "Same position (G)", with the selected player's position filled in.
  - It's hidden for the whole team and for players with no known position.
  - It's off by default and remembered in browser storage, wrapped in try/catch like the other settings.
- **Which file it loads:** `<compare-with id>-<pos>`. Switching players or "Compare with" reloads the right file. Files are cached by season, id and position, as today.
- **Where it applies:**
  - The Hex view's colors and tooltips.
  - The Zones view's ratings, tooltips and table.
  - The freshness line, which names the position baseline and its size.
- **Heat:** unaffected. The toggle stays visible but notes that it doesn't apply.

### D5. Thin samples
Centers are about 7% of player entries, so an SEC-only center baseline is on the order of 1,000 shots. The existing safeguards handle thin areas:
- The hex map's smoothing pulls toward the baseline.
- Zones with no baseline shots are left unrated, as `rateZone` already does.

The freshness line always shows the baseline's shot count so thin comparisons are visible. Nothing is hidden or extrapolated.

## Risks / Trade-offs

- [ESPN lists a player at the wrong position, or positions change mid-season] → Use the most common position across the player's shots. The label shows which position is being used.
- [Six more requests' worth of files to download] → Not really: files load only when the toggle is on, and each is 10–25 KB.
- [Repo growth from re-fetching every game] → One-time rewrite of about 480 small files. The new per-game files are a little larger.
- [People forget the toggle is on] → Every label and the freshness line say "guards", "forwards" or "centers" while it's on.

## Migration Plan

1. Ship the code. The next run re-fetches every schema-3 game and publishes the position files.
2. Verify that `baseline/power.json` and `sec.json` have the same cells as before, and that the G, F and C files plus "-" add up to them.

Rollback: revert the commit. The data files go back with it.
