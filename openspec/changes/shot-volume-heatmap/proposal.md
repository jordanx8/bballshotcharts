# Proposal

## Why

The page answers "how efficient is he from each spot?", but not "where does he actually shoot from?". In the hex map, shot volume only shows as hexagon size, mixed in with efficiency color, so a player's shot diet is hard to read at a glance. A heatmap of attempts makes volume its own view.

## What Changes

- Add a third view, "Heat", next to "Hex map" and "Zones", showing where the selected shots come from as a smoothed heatmap on the court.
- Color shows **raw attempts**: how many of the selected shots were taken in and around each spot, on a single-hue light-to-dark scale. Makes and misses count the same, and there's no efficiency or baseline comparison in this view.
- The color scale adapts to the current selection, and the legend shows the actual attempt numbers its colors stand for.
- Hovering or tapping a spot shows how many attempts came from within about 3 ft of it.
- The filters and the dot overlay work in the Heat view. The "Compare with" menu and the minimum-attempts setting don't affect it.
- Out of scope for now: comparing a player's shot distribution with the baseline ("shoots here more or less than typical"). That's noted as a possible follow-up.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `shot-efficiency-chart`: Adds the Heat view as a third option in the chart's view switch.

## Impact

- New `site/js/heat.js` for the pure density math (testable in Node) and `site/js/heatmap.js` for drawing. `app.js`, `index.html` and `styles.css` get the third view option, the legend and the tooltip.
- Uses `d3.contours`, which is already in the loaded D3 bundle, so there's no new dependency.
- No pipeline or data changes.
- Builds on `zone-efficiency-view`'s view switch and remembered view choice, so it should be archived after that change.
