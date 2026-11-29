# Proposal

## Why

The shot charts show where players shoot and how efficient they are, but not why. Two questions the existing data can already answer:
- **Shot quality vs shot making:** is a player taking good shots and missing them, or taking hard shots and making them?
- **Ball movement:** who creates for whom?

The assist network is lopsided. Donovan Dent is the passer on LSU's top five passer-to-scorer connections, which is the kind of thing a coach or fan wants to see at a glance.

## What Changes

- Add a separate **Insights page** (`insights.html`), with navigation between it and the shot charts page on both pages.
- Move shared data loading, filters and selection state into one module both pages use. Selections (season, player, "Compare with", Same position and the other filters) carry between pages through the URL, so a view can be shared as a link.
- **Shot quality vs shot making:**
  - Each LSU shot's **expected points** is what the selected baseline scores on that kind of attempt (2 or 3) from that spot.
  - Per player: attempts, actual points per shot, expected points per shot (shot quality), the difference (shot making), and total points added.
  - A quality-vs-making scatter, plus a minimum-attempts setting for which players are listed.
- **Assist network:** a passer-to-scorer matrix of assisted makes and points, the top connections, and each player's share of made shots that were assisted.
- Both sections follow the page's filters, and shot quality follows "Compare with" and Same position.
- Out of scope here: possession-level stats, play types, possession context and lineups (the separate `lsu-possessions` change).

## Capabilities

### New Capabilities
- `lsu-insights`: The Insights page, which explains LSU's offense beyond shot locations. It covers shot quality vs shot making, the assist network, and navigation and shared selections with the shot charts page.

### Modified Capabilities

None.

## Impact

- New: `site/insights.html`, `site/js/insights.js`, `site/js/quality.js` (pure math with node tests), `site/js/assists.js`, `site/js/data.js` (shared loading, filters and URL state).
- Changed: `site/index.html` and `site/js/app.js` (navigation; use the shared module; read and write URL state), and `site/styles.css`.
- No pipeline or data changes. Pages deploy already publishes everything in `site/`.
- Builds on the baseline, zone, position and all-D1 changes. Archive after them.
