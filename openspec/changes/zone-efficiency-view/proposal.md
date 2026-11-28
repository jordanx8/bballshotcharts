# Proposal

## Why

The hex map shows fine-grained patterns, but people often want the simpler, familiar read used by NBA.com shot charts: the court split into a handful of zones, each labelled with makes/attempts and FG%, and colored red, yellow or green by how the player compares with average. Today's zone table holds those numbers, but not on the court.

The NBA layout itself doesn't fit college: its five long-2 zones held only about 250 of 7,269 SEC shots this season. So this view uses a college-adapted ten-zone layout.

## What Changes

- Add a "Hex map | Zones" switch to the chart. The Zones view draws ten zones on the court:
  - < 8 ft
  - 8–16 ft left / center / right
  - long 2 (16 ft to the arc)
  - corner 3 left / right
  - above-the-break 3 left / center / right
- Label each zone with makes/attempts and FG%, and color it against the selected baseline's FG% for the same zone:
  - **green:** more than 3 percentage points above;
  - **yellow:** within 3;
  - **red:** more than 3 below.
- Add a "Minimum attempts" setting (default 10) that viewers can change. Zones below it are drawn gray with their numbers still shown and no rating.
- Switch the zone table to the same ten zones and the same FG%-vs-baseline comparison, and grey its rows with the same setting.
- Keep the filters, "Compare with" baseline, dot overlay and tooltips working in both views. Remember the chosen view and minimum in browser storage.
- **BREAKING** (UI): the zone table's old zones (rim, paint left/right, mid-range left/center/right, wing 3s, top 3) are replaced.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `shot-efficiency-chart`: Adds the zone view, the minimum-attempts setting and the view switch, and redefines the zone table on the new ten-zone layout.

## Impact

- `site/js/zones.js`: new zone geometry and FG%-based rating; the old zone set is removed.
- New `site/js/zonemap.js` for zone shapes and labels on the court. `app.js`, `index.html` and `styles.css` get the view switch, the setting, the legend and the tooltips.
- `site/tests/zones.test.js` is rewritten for the new zones and ratings.
- No pipeline or data changes. Depends on `power-conference-baseline` landing first, because it colors against the selected baseline.
