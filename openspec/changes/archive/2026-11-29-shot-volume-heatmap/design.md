# Design

## Context

See proposal.md for motivation. Current state:
- The chart draws a court in feet with the rim at the origin and the baseline at the top (`court.js`).
- `zone-efficiency-view` adds a "Hex map | Zones" switch, remembered in browser storage, and draws its zone fills under the court lines with labels on top.
- Shots carry ESPN coordinates in whole feet (`x` 0..50 with the rim at 25, `y` feet from the rim).
- D3 v7 is loaded from a pinned CDN URL and includes `d3.contours`.
- The hex map's diverging colors are blue (below baseline) and red (above), with gray as average.

## Goals / Non-Goals

**Goals:**
- A smooth, readable picture of where the selected shots come from, at sample sizes from one bench player (about 30 shots) to the whole team (about 500).
- Numbers behind the colors: the legend and tooltip speak in attempts, not abstract densities.
- The density math lives in a pure module with Node tests, like `efficiency.js`.

**Non-Goals:**
- Comparing shot distribution with the baseline (a possible follow-up).
- Per-game or share-of-shots normalization. The user chose raw attempts.
- A color scale fixed across players or seasons.

## Decisions

### D1. Smoothed density on a fine grid, measured in "nearby attempts"
For each point of a 0.5 ft grid covering the half court, compute

  `N(p) = Σ exp(-d(p, shot)² / (2σ²))`, with `σ = 1.5 ft`,

over the selected shots that have a location.

A shot exactly at `p` adds 1, a shot 1.5 ft away adds about 0.61, and shots more than about 4.5 ft away add almost nothing. So `N` reads as "attempts at and right around this spot", in the same units as a raw count. Shots stacked on the same ESPN coordinate, like layups at (25, 1), add up naturally.

- **Why σ = 1.5 ft:** ESPN coordinates are whole feet. A smaller σ would show the 1-ft grid as dots, and a larger one would blur the corner and the wing into one blob.
- **Configuration:** `σ` and the grid step sit in the same `CONFIG` object as the hex map's smoothing, so they're tunable without a spec change.

*Alternatives:*
- `d3.contourDensity`, which works in screen pixels with its own bandwidth and normalizes to a probability density, so its values aren't attempts.
- Coloring the existing hexes by count. That looks almost identical to the hex map.

### D2. Filled contour bands, single-hue scale fitted to the selection
- `d3.contours` turns the grid into 6 filled bands. The design first said about 7, but six is the most the dark-mode orange ramp fits while keeping visibly distinct steps that stand out from the court.
- **Thresholds:** nice numbers from 0.5 attempts up to the selection's maximum `N`. Below 0.5 nothing is drawn, so empty floor stays empty.
- **Color:** a single hue, light to dark. That's orange, because blue and red already mean "below" and "above" in the hex map. The steps are checked for monotonic lightness against both court surfaces, with separate light-mode and dark-mode steps.
- **Legend:** a stepped bar labelled with the band edges in attempts, such as "1, 3, 6, 12, 25+".

Because the scale fits the current selection, a bench player's darkest spot and the team's darkest spot use the same color but different legend numbers. That's an accepted trade-off of raw attempts, and the legend makes it explicit.

### D3. Layering and interaction
- Bands sit on the court floor, under the court lines, like the zone fills. Dots draw above them when the dot overlay is on.
- The view switch gains a third option, "Heat", using the same remembered-view mechanism.
- Hover or tap shows "N attempts within 3 ft", counting the selected shots whose location is within 3 ft of the pointer, plus how many of them were made. It's an exact count, not the smoothed value, so the tooltip is always a whole number of real shots.
- The Heat view ignores the "Compare with" menu and the minimum-attempts setting. The legend says what the colors mean, so viewers aren't left wondering.

### D4. Rendering cost
- The grid is 101 × 95 cells (about 9,600). Each shot only touches cells within 3σ (about a 9 × 9 cell window), so a 500-shot selection costs about 40,000 operations per render.
- `d3.contours` on that grid is fast. The bands are SVG paths in feet, so they scale with the court like everything else.
- The grid is recomputed only when the selected shots change, not on hover.

## Risks / Trade-offs

- [Colors aren't comparable between players, since the scale fits each selection] → The legend always shows the numbers. A fixed scale was considered and rejected: one heavy-volume player would wash out everyone else.
- [Small samples look spotty] → σ = 1.5 ft smooths whole-foot coordinates, and the dot overlay shows the actual shots. A 30-shot selection is expected to look sparse, and that's honest.
- [Orange next to red might read as "hot = good"] → The view and legend title say "Attempts", and no efficiency colors appear in this view.
- [The third segmented option crowds the header on phones] → Short labels ("Hex", "Zones", "Heat") at narrow widths. Checked at 375 px.

## Open Questions

- Exact orange steps, settled with the lightness check during implementation.
