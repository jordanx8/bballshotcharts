# Proposal

## Why

When you look at one player, comparing them with every power-conference shooter mixes guards, forwards and centers. A center's 60% inside 8 ft can look "average" against all players but strong against other centers, and a guard's corner 3 means more next to other guards. A same-position comparison makes individual players' strengths and weaknesses easier to read.

## What Changes

- Record each shooter's position (guard, forward or center) from ESPN's box scores, for LSU shots and for every baseline shot.
- Publish same-position baselines alongside the existing ones: power conferences and SEC only, each split into guards, forwards and centers.
- Add a "Same position" toggle, off by default, shown only when a single player with a known position is selected. When on, the Hex and Zones views compare that player against same-position shooters from the conferences chosen in "Compare with". The choice is remembered in the browser.
- Labels name the position, for example "Power avg, guards".
- The Heat view, the whole-team view, and the "Compare with" choices themselves are unchanged.
- Out of scope: positions finer than G/F/C, which ESPN doesn't provide reliably. The all-D1 baseline is set aside for now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `shot-data-ingest`: Shots record the shooter's position, and baselines are also published per position.
- `shot-efficiency-chart`: Adds the "Same position" comparison toggle for individual players.

## Impact

- `scripts/shotdata/espn.py` and `store.py`: position lookup and normalization, per-position cells, a new per-game file schema version (every stored game is re-fetched once, about 3–4 minutes for 2026-27).
- `data/`: six more small baseline files per season, about 10–25 KB each, and slightly larger per-game files.
- `site/js/app.js`, `index.html`, `styles.css`: the toggle, labels, and loading the position file.
- Builds on `power-conference-baseline` (per-conference baselines and the "Compare with" menu) and `zone-efficiency-view` (the Zones view). Archive after both.
