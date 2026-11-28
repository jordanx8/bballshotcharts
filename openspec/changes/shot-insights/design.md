# Design

## Context

See proposal.md for motivation. Current state:
- One page (`index.html` and `app.js`). `app.js` owns data loading (`meta.json`, `lsu/shots.json`, `baseline/<id>.json` cached by season and id), the filter controls, and browser-storage preferences.
- LSU shot rows carry `shooter_id`, `shooter`, `position`, `assister_id`, `assister`, `x`, `y`, `pa`, `made`, `pts`, `desc`, and game fields.
- Baselines are cells `[x, y, pa, fga, fgm, pts]` in whole feet. `efficiency.js` already has Gaussian smoothing (`smoothAt`) used by the hex map.

## Goals / Non-Goals

**Goals:**
- **One source of truth for filters and data:** both pages use the same module, so selections behave the same everywhere.
- **Linkable views:** the URL fully describes the selection.
- **Testable metrics:** the math lives in pure modules with node tests.

**Non-Goals:**
- Possession stats, play types, context or lineups (`lsu-possessions`).
- Opponent analysis or defense.
- A single-page router or framework. Two plain HTML pages are enough.

## Decisions

### D1. Shared module `data.js` and URL state
`data.js` exports:
- `loadMeta()`, `loadSeason(season)` and `loadBaseline(season, id)`, using the cache that exists today;
- `applyFilters(shots, filters)`, moved out of `app.js`;
- `playerPosition(shots, id)`;
- `readState()` and `writeState(state)`.

`readState()` merges three layers, in priority order: URL query parameters (`season`, `base`, `samepos`, `player`, `game`, `venue`, `half`, `shots`), then browser-storage preferences (as today), then defaults.

`writeState()` updates the query with `history.replaceState`, so the back button isn't flooded and links stay current. Each page's navigation link carries the current query.

View-only settings stay per page and in browser storage, not in the URL: the chart view, min attempts and dots on the chart page, and the insights-only settings.

*Alternative:* browser storage only. That makes views impossible to share and confusing across tabs.

### D2. Expected points per shot (shot quality)
For an LSU shot of type `pa` at court point `p`:

  `xP = Σ w·pts / Σ w·fga` over selected-baseline cells with the same `pa`, with `w = exp(-d²/(2σ²))`, `σ = 2 ft`, and only cells within 3σ.

- Using the same attempt type matters: a 2 taken right at the arc and a 3 just behind it have very different expected values.
- If nearby baseline attempts total less than 30, widen to `σ = 4 ft`. If that's still too few, use the baseline's overall PPS for that `pa`.
- Shots without a location use the baseline's overall PPS for their `pa`.

Per player (the selected shots):
- `FGA`
- `PPS = Σ pts / FGA`
- `xPPS = Σ xP / FGA` (shot quality)
- `making = PPS − xPPS`
- `points added = Σ (pts − xP)`

The same row is computed for the whole team selection. `σ` and the fallback thresholds live in `CONFIG`.

*Alternatives:* the zone-average FG% from the zone view, which is too coarse (one value for all of "Long 2"); hex-level values, which tie the result to hex grid edges.

### D3. Quality vs making display
- **Table:** sortable by any column, defaulting to points added. A "Min. attempts" setting (default 20, remembered) hides players below it, and a "Show all" link lists them greyed out.
- **Scatter:** x = xPPS, y = making, point size = FGA. There are reference lines at the team's xPPS and at making = 0. Direct labels go on the players with the most attempts and on outliers. The data-viz guidance applies: one categorical color, a 2px surface ring on overlapping dots, and a tooltip with every number.
- **Quadrants:** labelled lightly, e.g. "good shots, made them" (top right).

### D4. Assist network
From the selected shots' makes with an `assister_id`:
- **Matrix:** passers by scorers, with assisted makes and points per cell. Cell shading is a single-hue sequential scale by points.
- **Top connections:** the top 8 pairs by points.
- **Per scorer:** share of made field goals that were assisted.
- **Per passer:** assists and points created.

When a player is selected, their row and column are highlighted, and "Top connections" is limited to pairs that include them. The other filters (game, venue, half) apply as usual. The "Shots" filter (assisted/unassisted makes) is ignored here, because the network needs all makes; the page says so when that filter is set.

### D5. Page structure
- **Header and navigation:** "Shot charts | Insights", the same filter bar component (built by shared code), and a freshness line.
- **Sections:** (1) Shot quality vs shot making; (2) Assist network. Placeholders say "Coming with possession data" for play type and lineups until `lsu-possessions` lands. They're omitted if that change ships first.
- **Layout:** responsive down to 375 px. The matrix scrolls horizontally inside its card; the page itself never does.

## Risks / Trade-offs

- [Small samples: a player with 15 shots shows a large making number] → The minimum-attempts setting, with FGA always shown next to the numbers.
- [Expected points depend on the baseline] → Labelled ("expected vs Power avg"). That's a feature: switching to D1 or Same position answers a different question.
- [Refactoring `app.js` into `data.js` could break the chart page] → Move the code without changing behavior, keep the existing node tests passing, add tests for `readState`, and re-check the chart page in the browser.
- [URL and browser-storage precedence confusing people] → The URL always wins, and storage only fills in what the URL doesn't say. A link reproduces exactly what the sender saw.

## Open Questions

- Exact scatter label placement, settled visually during implementation.
