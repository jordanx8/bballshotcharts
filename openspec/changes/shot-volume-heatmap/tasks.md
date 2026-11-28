# Tasks

## 1. Density math

- [x] 1.1 Add `site/js/heat.js` with the 0.5 ft grid and Gaussian "nearby attempts" sum from design D1 (σ and grid step in `CONFIG`), touching only cells within 3σ of each shot, plus `attemptsNear(shots, X, Y, 3)` returning exact attempts and makes within a radius. Verify with node tests that a lone shot gives 1.0 at its cell and about 0.61 at 1.5 ft, that stacked shots add up, that shots without a location are ignored, and that `attemptsNear` counts exactly.
- [x] 1.2 Add band thresholds: nice numbers from 0.5 up to the selection's maximum, about 7 bands. Verify with node tests for a small max (for example 3), a large max (for example 120), and an empty selection, which gives no bands.

## 2. Colors

- [x] 2.1 Define light and dark single-hue orange steps for the bands as CSS tokens. Check that lightness increases step by step against both court surfaces, using the data-visualization validator's ordinal mode. Verify by recording the result in the commit message.

## 3. Heat view on the court

- [x] 3.1 Add `site/js/heatmap.js`: draw the bands with `d3.contours` as SVG paths in feet, under the court lines and clipped to the court, recomputed only when the selection changes. Verify in the browser for the whole team and for a single player that the darkest area matches where the dot overlay is densest.
- [x] 3.2 Add "Heat" as a third option in the view switch (short labels below 400 px) with the Heat legend labelled in attempts, and the dots drawn above the bands. Verify in the browser that switching keeps the filters, that the view survives a reload, and that switching "Compare with" doesn't change the heatmap.
- [x] 3.3 Add Heat hover/tap details ("N attempts within 3 ft, M made"). Verify by hovering and tapping at desktop and 375 px widths, including an empty spot showing 0.

## 4. Docs and integration check

- [x] 4.1 Update `README.md` to describe the Heat view. Verify that the description matches the page.
- [x] 4.2 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, then check all three views in light and dark mode at desktop and 375 px. Verify all tests pass and there are no console errors and no horizontal scroll.

## Workflow follow-up

- A possible next change: a "vs baseline" toggle showing where a player shoots more or less often than typical (shot share minus baseline share, on the existing diverging scale).
- Archive after `zone-efficiency-view`, whose view switch this extends.
