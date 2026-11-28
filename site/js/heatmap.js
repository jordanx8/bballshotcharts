// Heat view: filled contour bands of "nearby attempts" (see heat.js), drawn on
// the court floor under the court lines. Uses d3.contours from the page's D3.

import { COURT, el } from "./court.js";
import { CONFIG } from "./efficiency.js";
import { heatGrid, heatThresholds } from "./heat.js";

export class HeatMap {
  constructor(court, before) {
    this.layer = el("g", { class: "heat-layer" });
    court.insertBefore(this.layer, before);
    const defs = el("defs", {}, this.layer);
    const clip = el("clipPath", { id: "heat-court" }, defs);
    el("rect", {
      x: -COURT.halfWidth, y: COURT.baselineY,
      width: 2 * COURT.halfWidth, height: COURT.halfCourtY - COURT.baselineY,
    }, clip);
    this.bands = el("g", { "clip-path": "url(#heat-court)" }, this.layer);
    this.key = null;
    this.thresholds = [];
    this.max = 0;
  }

  show(visible) {
    this.layer.style.display = visible ? "" : "none";
  }

  // Recomputes only when `key` (the current selection) changes.
  update(shots, key) {
    if (key === this.key) return;
    this.key = key;
    const grid = heatGrid(shots);
    this.max = grid.max;
    this.thresholds = heatThresholds(grid.max, CONFIG.heatBands);
    this.bands.replaceChildren();
    if (!this.thresholds.length) return;

    // d3.contours treats each value as the center of a unit cell, so grid
    // coordinate g maps to court feet x0 + (g - 0.5) * step.
    const { x0, y0, step, cols, rows } = grid;
    const toFeet = d3.geoTransform({
      point(x, y) { this.stream.point(x0 + (x - 0.5) * step, y0 + (y - 0.5) * step); },
    });
    const path = d3.geoPath(toFeet);
    const contours = d3.contours().size([cols, rows]).thresholds(this.thresholds)(grid.values);
    contours.forEach((c, i) => {
      el("path", { class: "heat-band", d: path(c), fill: `var(--heat-${i + 1})` }, this.bands);
    });
  }

  // Legend steps: [{lower, label}] for each band, lowest first.
  legendSteps() {
    const t = this.thresholds;
    const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
    return t.map((v, i) => ({ band: i + 1, label: i === t.length - 1 ? `${fmt(v)}+` : fmt(v) }));
  }
}
