# Tasks

## 1. Zone model

- [ ] 1.1 Rewrite `site/js/zones.js` with the ten zones from design D1 (ids, labels, label anchors) and `classify(x, y, pa)`. Verify with rewritten `site/tests/zones.test.js` covering a point in every zone, the 8 ft and 16 ft edges, a 3PA at the arc landing in a 3-point zone, and a 2 recorded beyond the arc landing in `LONG2`.
- [ ] 1.2 Add `rateZone(fgm, fga, baseFgm, baseFga, minFga)`, returning good/ok/bad/none per design D2, with the band in the config object. Update `zoneTable` to return FGM/FGA, FG%, baseline FG%, difference and rating per zone plus totals. Verify with node tests for each rating boundary (exactly ±3 is "ok"), below-minimum, and empty-baseline cases.

## 2. Colors

- [ ] 2.1 Define light and dark tokens for good/ok/bad/none and the label chip. Run the data-visualization palette validator on both sets and adjust steps until lightness separation and label contrast pass. Verify by recording the validator output in the commit message.

## 3. Zone view on the court

- [ ] 3.1 Add `site/js/zonemap.js`: build the ten zone shapes once with clip paths (design D4), plus label chips at each anchor showing makes/attempts and FG%, filled by rating. Verify in the browser that zones tile the half court with no gaps or overlaps, that the borders line up with the drawn 3-point line, and that labels match the table.
- [ ] 3.2 Add the "Hex map | Zones" control in the chart header, with view-specific legends and the dot overlay drawn above zones in both views. Remember the view in browser storage. Verify in the browser that switching keeps filters and baseline, dots show in both views, and the view survives a reload.
- [ ] 3.3 Add zone hover/tap details per design D6. Verify by hovering and tapping zones at desktop and 375 px widths, including a gray zone that shows "Fewer than N attempts".
- [ ] 3.4 Hide each zone's FG% line where its chip doesn't fit below 400 px, keeping makes/attempts. Verify at 375 px with no overlapping chips and no horizontal scroll.

## 4. Minimum attempts setting and table

- [ ] 4.1 Add the "Minimum attempts" number input (1–50, default 10, clamped, remembered in browser storage) driving zone ratings and table greying, and remove `THIN_ZONE`. Verify in the browser that 9 attempts is gray at the default, rated after lowering to 5, and that entering 0 or 99 is clamped.
- [ ] 4.2 Rebuild the zone table on the ten zones with FGM/FGA, FG%, baseline FG%, difference, rating swatches and a totals row. Update the table note. Verify that the team totals still equal the box-score figures and that each row matches its zone label on the court.
- [ ] 4.3 Update `README.md` to describe the two views and the minimum-attempts setting. Verify that the description matches the page.

## 5. Integration check

- [ ] 5.1 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, then check both views with both baselines in light and dark mode at desktop and 375 px. Verify all tests pass and there are no console errors.
