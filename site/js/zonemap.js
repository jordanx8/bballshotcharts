// Zone view: the ten zones drawn on the court in feet (rim at the origin,
// baseline at the top), each filled by its rating and labelled with
// makes/attempts and FG%.
//
// Shapes are simple paths (circles, the 3-point line, wedges from the rim)
// combined with SVG clip paths, so they tile the court exactly.

import { COURT, el } from "./court.js";
import { ARC, GEOMETRY, ZONES } from "./zones.js";

const RATING_FILL = {
  good: "var(--rate-good)",
  ok: "var(--rate-ok)",
  bad: "var(--rate-bad)",
  none: "var(--rate-none)",
};

// Where the arc meets its straight corner segment; read when drawn, since the
// court geometry is set for the selected team's league at startup.
const breakY = () => Math.sqrt(ARC.radius ** 2 - ARC.corner ** 2);
const FAR = 200;
const NARROW = new Set(["C3-L", "C3-R"]);
// Labels are drawn at 10x size inside a group scaled by 0.1: browsers clamp
// tiny font sizes (in user units) before the viewBox scaling is applied.
const S = 10;

const fmt = (v) => v.toFixed(3);

function circle(r) {
  return `M${-r},0 A${r},${r} 0 1 0 ${r},0 A${r},${r} 0 1 0 ${-r},0 Z`;
}

// Region inside the 3-point line (down to the baseline).
function inside3() {
  const c = ARC.corner;
  return `M${-c},${COURT.baselineY - 1} L${-c},${fmt(breakY())} ` +
    `A${ARC.radius},${ARC.radius} 0 0 0 ${c},${fmt(breakY())} L${c},${COURT.baselineY - 1} Z`;
}

// Wedge of angles from the rim: side "C" is |a| <= half; "L"/"R" are beyond it.
function wedge(half, side) {
  const a = (half * Math.PI) / 180;
  const sx = FAR * Math.sin(a);
  const sy = FAR * Math.cos(a);
  if (side === "C") return `M0,0 L${fmt(-sx)},${fmt(sy)} L${fmt(sx)},${fmt(sy)} Z`;
  const s = side === "L" ? -1 : 1;
  return `M0,0 L${fmt(s * sx)},${fmt(sy)} L${s * FAR},${fmt(sy)} L${s * FAR},${-FAR} L0,${-FAR} Z`;
}

function rect(x, y, w, h) {
  return `M${x},${y} h${w} v${h} h${-w} Z`;
}

// Each zone: the path to fill (fill-rule evenodd) and an optional clip.
function zoneShapes() {
  const G = GEOMETRY;
  const halfW = COURT.halfWidth;
  const top = COURT.baselineY;
  const bottom = COURT.halfCourtY;
  const annulus = `${circle(G.outer)} ${circle(G.inner)}`;
  const capAbove = `M${-ARC.corner},${fmt(breakY())} A${ARC.radius},${ARC.radius} 0 0 0 ${ARC.corner},${fmt(breakY())} Z`;
  const above3 = `${rect(-halfW, breakY(), 2 * halfW, bottom - breakY())} ${capAbove}`;
  return {
    "LT8": { d: circle(G.inner) },
    "MID8-L": { d: annulus, clip: wedge(G.midCenterHalfAngle, "L") },
    "MID8-C": { d: annulus, clip: wedge(G.midCenterHalfAngle, "C") },
    "MID8-R": { d: annulus, clip: wedge(G.midCenterHalfAngle, "R") },
    "LONG2": { d: `${inside3()} ${circle(G.outer)}` },
    "C3-L": { d: rect(-halfW, top, halfW - ARC.corner, breakY() - top) },
    "C3-R": { d: rect(ARC.corner, top, halfW - ARC.corner, breakY() - top) },
    "AB3-L": { d: above3, clip: wedge(G.threeCenterHalfAngle, "L") },
    "AB3-C": { d: above3, clip: wedge(G.threeCenterHalfAngle, "C") },
    "AB3-R": { d: above3, clip: wedge(G.threeCenterHalfAngle, "R") },
  };
}

export class ZoneMap {
  constructor(svg, before) {
    this.svg = svg;
    this.layer = el("g", { class: "zones-layer" });
    svg.insertBefore(this.layer, before);
    const defs = el("defs", {}, this.layer);
    const courtClip = el("clipPath", { id: "zone-court" }, defs);
    el("rect", {
      x: -COURT.halfWidth, y: COURT.baselineY,
      width: 2 * COURT.halfWidth, height: COURT.halfCourtY - COURT.baselineY,
    }, courtClip);

    const fills = el("g", { "clip-path": "url(#zone-court)" }, this.layer);
    // Labels go above the court lines (fills stay below them).
    this.labels = el("g", { class: "zone-labels", transform: `scale(${1 / S})` });
    svg.parentNode.insertBefore(this.labels, svg.nextSibling);
    this.zones = new Map();
    const shapes = zoneShapes();
    for (const z of ZONES) {
      const shape = shapes[z.id];
      let parent = fills;
      if (shape.clip) {
        const clip = el("clipPath", { id: `zone-clip-${z.id}` }, defs);
        el("path", { d: shape.clip }, clip);
        parent = el("g", { "clip-path": `url(#zone-clip-${z.id})` }, fills);
      }
      const path = el("path", { class: "zone", d: shape.d, "fill-rule": "evenodd", "data-zone": z.id }, parent);
      const chip = el("g", { class: "zone-chip" }, this.labels);
      const bg = el("rect", { class: "chip-bg", rx: 0.5 }, chip);
      const line1 = el("text", { class: "chip-main" }, chip);
      const line2 = el("text", { class: "chip-sub" }, chip);
      this.zones.set(z.id, { zone: z, path, chip, bg, line1, line2, row: null });
    }
  }

  show(visible) {
    this.layer.style.display = visible ? "" : "none";
    this.labels.style.display = visible ? "" : "none";
  }

  // rows: zoneTable rows. Font size is in feet, kept readable on narrow screens.
  update(rows) {
    const courtPx = this.svg.getBoundingClientRect().width;
    const pxPerFt = courtPx / (2 * COURT.halfWidth) || 12;
    const narrowScreen = courtPx > 0 && courtPx < 400;
    const main = Math.max(1.3, 12 / pxPerFt);
    const sub = Math.max(1.05, 10 / pxPerFt);
    for (const r of rows) {
      const z = this.zones.get(r.id);
      z.row = r;
      z.path.setAttribute("fill", RATING_FILL[r.rating]);
      z.path.setAttribute("class", `zone rating-${r.rating}`);
      const [ax, ay] = r.anchor;
      const narrow = NARROW.has(r.id);
      const mainSize = narrow ? main * 0.85 : main;
      const subSize = narrow ? sub * 0.85 : sub;
      const showSub = !(narrow && narrowScreen) && r.fga > 0;
      z.line1.textContent = `${r.fgm}/${r.fga}`;
      z.line2.textContent = r.fga ? `${(r.fgPct * 100).toFixed(1)}%` : "";
      z.line2.style.display = showSub ? "" : "none";
      z.line1.setAttribute("font-size", fmt(mainSize * S));
      z.line2.setAttribute("font-size", fmt(subSize * S));

      const h = showSub ? mainSize + subSize + 0.9 : mainSize + 0.7;
      const len = (t) => (t.getComputedTextLength ? t.getComputedTextLength() / S : 4);
      const w = Math.max(len(z.line1), showSub ? len(z.line2) : 0) + 1.0;
      // Keep chips inside the court.
      const cx = Math.min(COURT.halfWidth - w / 2 - 0.15, Math.max(-COURT.halfWidth + w / 2 + 0.15, ax));
      const top = ay - h / 2;
      z.bg.setAttribute("x", fmt((cx - w / 2) * S));
      z.bg.setAttribute("y", fmt(top * S));
      z.bg.setAttribute("width", fmt(w * S));
      z.bg.setAttribute("height", fmt(h * S));
      z.bg.setAttribute("rx", 5);
      z.line1.setAttribute("x", fmt(cx * S));
      z.line1.setAttribute("y", fmt((top + 0.35 + mainSize * 0.82) * S));
      z.line2.setAttribute("x", fmt(cx * S));
      z.line2.setAttribute("y", fmt((top + 0.35 + mainSize + 0.2 + subSize * 0.82) * S));
    }
  }

  row(id) {
    return this.zones.get(id)?.row || null;
  }

  path(id) {
    return this.zones.get(id)?.path || null;
  }
}
