# Design

## Context

See proposal.md for motivation. Current state:
- `site/js/zones.js` classifies shots into 11 zones: rim (4 ft), paint left/right, mid-range left/center/right, corner 3 left/right, wing 3 left/right, and top 3.
- It builds a table comparing points per shot with the baseline.
- `app.js` greys table rows below a hardcoded `THIN_ZONE = 10`.
- The court is drawn in feet with the rim at the origin and the baseline at the top (`court.js`).
- After `power-conference-baseline`, a "Compare with" choice supplies the baseline cells (`[x, y, pa, fga, fgm, pts]`).

Spike result (Nov 28, 2026), sorting this season's shots into a 14-zone NBA layout: the SEC took about 250 long 2s in total, and LSU 14. That's why the five NBA long-2 slices are merged into one.

## Goals / Non-Goals

**Goals:**
- One zone definition shared by the court view, the table and the tests.
- Ratings that mean the same thing in every zone: relative to that zone's baseline.
- Readable without color: numbers in every zone, distinct lightness for the three ratings.

**Non-Goals:**
- Reproducing NBA.com's exact 14-zone geometry or its wood-floor styling.
- Configurable rating bands in the UI. The ±3-point band is a constant.
- Zone views for multi-player comparisons.

## Decisions

### D1. Ten zones, classified by attempt type first
`classify(x, y, pa)`, using ESPN coordinates, the rim at `X = x - 25`, distance `d = hypot(X, y)`, and angle `a = atan2(X, y)` in degrees (0 = straight out from the rim):

| Zone id | Rule |
|---|---|
| `LT8` | `pa == 2` and `d < 8` |
| `MID8-L` / `MID8-C` / `MID8-R` | `pa == 2`, `8 <= d < 16`; C when `abs(a) <= 30`, otherwise L/R by the sign of X |
| `LONG2` | `pa == 2` and `d >= 16`, including the rare 2 recorded beyond the drawn arc |
| `C3-L` / `C3-R` | `pa == 3` and `y <= 4.6` (below the 3-point line's break) |
| `AB3-L` / `AB3-C` / `AB3-R` | `pa == 3`, above the break; C when `abs(a) <= 22.5` |

Two vs three comes from `pa`, as before. Left and right are as drawn, with the basket at the top.

*Alternatives:*
- The faithful NBA 14 zones: five near-empty zones in college data.
- Keeping today's 11 zones: they don't match the familiar NBA-style read, and a 4-ft "rim" is smaller than the usual < 8 ft area.

### D2. Rating by FG% difference with a ±3-point band
`diff = fg% - baseline fg%` for the same zone, in percentage points. Ratings:
- **good:** `diff > 3`
- **ok:** `-3 <= diff <= 3`
- **bad:** `diff < -3`
- **none:** `fga < minFga`, or the baseline has no shots in that zone

Within a zone every shot is worth the same, so ranking by FG% is equivalent to ranking by points per shot. The band (`RATING_BAND_PTS = 3`) lives in the existing config object.

### D3. Colors from the status steps, with distinct lightness
Good, ok and bad are a status-like rating, so they use green, yellow and red steps chosen to differ in lightness: mid green, light yellow, darker red. That way the three stay distinguishable in grayscale and for red/green colorblind viewers. Gray marks "no rating".

- Light-mode starting values: green `#0ca30c`, yellow `#fab219`, red `#d03b3b`, gray from the existing muted token.
- Dark-mode values are chosen separately for the dark surface.
- Both sets get checked with the data-visualization palette validator (lightness separation and contrast for the label text) and adjusted if a pair fails.
- Labels sit on a semi-opaque dark chip with light text, as in the reference image, so they read on all three fills.

### D4. Drawing zones with clip paths
Each zone is the court rectangle intersected with simple shapes, built as SVG paths and clip paths in feet. These are the same units as `court.js`, so no new coordinate math is needed.

- **Distance bands:** circles of radius 8 and 16 around the rim.
- **3-point boundary:** the arc plus its corner segments, reused from `court.js` as a closed "inside the arc" path.
- **Angular splits:** wedges (rays from the rim at ±30° for 8–16 ft and ±22.5° for above the break), with a horizontal cut at y = 4.6 for the corners.

Zone shapes are built once. Fills and labels update on filter changes. Each zone has a fixed label anchor point, the visual center chosen per zone, stored with the zone definition.

*Alternative:* compute polygon intersections in JS. That's more code and harder to test than letting SVG clip.

### D5. View switch and minimum-attempts setting
- A two-option segmented control, "Hex map" and "Zones", sits in the chart card header. The legend swaps to match the view.
- The dot overlay toggle works in both views; dots draw above the zones.
- "Minimum attempts" is a number input in the filter row. It's an integer from 1 to 50, defaults to 10, and is clamped on blur.
  - It drives zone ratings and table greying, replacing `THIN_ZONE`.
  - The hex map's muting is unchanged; it's based on weighted nearby shots.
- The view and the minimum are remembered in browser storage, with reads and writes wrapped in try/catch, as per-viewer conveniences.

### D6. Zone details and table
- **Hover or tap on a zone** shows its name, makes/attempts, FG%, the baseline's FG% (labelled "Power avg" or "SEC avg"), the difference in points, and the rating word ("Above", "Average", "Below", or "Fewer than N attempts").
- **Table columns:** Zone, FGM/FGA, FG%, baseline FG%, difference. Each row gets a rating swatch, and the totals row stays.
- Points per shot leaves the table, since FG% is equivalent within a zone. The totals row keeps points per shot as a subtitle figure, as today.

## Risks / Trade-offs

- [Red/green confusion for colorblind viewers] → Numbers are printed in every zone, the ratings differ in lightness, the legend names each color, and the table repeats everything as text.
- [Small zones on phones crowd their labels] → Label chips scale with the court. Below 400 px, the FG% line hides for zones narrower than the chip, and the full numbers stay in the tooltip and table. This is checked at 375 px.
- [Changing the zone table loses the points-per-shot view] → The hex map remains the points-per-shot view. The table's job is now to back up the zone view's numbers.
- [The setting interacts confusingly with the hex mute threshold] → The setting's label says it applies to zones, and its tooltip explains the hex outline separately.

## Open Questions

- Exact dark-mode color steps, settled by the validator during implementation.
