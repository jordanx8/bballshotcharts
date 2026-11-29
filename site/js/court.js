// Half court in feet, rim at the origin, baseline at the top. NCAA men's lines
// by default; setCourtGeometry() switches the 3-point line and lane for the NBA.
// SVG y grows toward half court, matching ESPN's y (feet from the rim).

const NS = "http://www.w3.org/2000/svg";

export const COURT = {
  halfWidth: 25,
  baselineY: -5.25,     // rim center is 5.25 ft from the baseline
  halfCourtY: 41.75,    // 47 ft from the baseline
  rimRadius: 0.75,
  backboardY: -1.25,    // 4 ft from the baseline
  backboardHalf: 3,
  laneHalf: 6,
  ftLineY: 13.75,       // 19 ft from the baseline
  ftCircle: 6,
  restricted: 4,
  arc3: 22.1458,        // 22' 1.75"
  corner3: 21.6563,     // 21' 7.875"
};

// League lines from data/teams.json: {arc3, corner3, laneHalf}. Everything else
// (rim, backboard, free-throw line, restricted area) is the same in both.
export function setCourtGeometry(g = {}) {
  for (const k of ["arc3", "corner3", "laneHalf"]) if (typeof g[k] === "number") COURT[k] = g[k];
}

export const VIEWBOX = {
  x: -COURT.halfWidth - 0.5,
  y: COURT.baselineY - 0.5,
  w: COURT.halfWidth * 2 + 1,
  h: COURT.halfCourtY - COURT.baselineY + 1,
};

export function el(name, attrs = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

export function drawCourt(svg) {
  const C = COURT;
  const g = el("g", { class: "court" }, svg);
  el("rect", {
    class: "court-floor",
    x: -C.halfWidth, y: C.baselineY, width: C.halfWidth * 2, height: C.halfCourtY - C.baselineY,
  }, g);
  const lines = el("g", { class: "court-lines" }, g);
  // Lane and free-throw circle
  el("rect", { x: -C.laneHalf, y: C.baselineY, width: C.laneHalf * 2, height: C.ftLineY - C.baselineY }, lines);
  el("path", { d: `M${-C.ftCircle},${C.ftLineY} A${C.ftCircle},${C.ftCircle} 0 0 0 ${C.ftCircle},${C.ftLineY}` }, lines);
  el("path", {
    class: "dashed",
    d: `M${-C.ftCircle},${C.ftLineY} A${C.ftCircle},${C.ftCircle} 0 0 1 ${C.ftCircle},${C.ftLineY}`,
  }, lines);
  // Restricted-area arc with short straight runs to the backboard
  el("path", {
    d: `M${-C.restricted},${C.backboardY} L${-C.restricted},0 A${C.restricted},${C.restricted} 0 0 0 ${C.restricted},0 L${C.restricted},${C.backboardY}`,
  }, lines);
  // 3-point line: straight corners from the baseline, then the arc
  const breakY = Math.sqrt(C.arc3 ** 2 - C.corner3 ** 2);
  el("path", {
    class: "three",
    d: `M${-C.corner3},${C.baselineY} L${-C.corner3},${breakY.toFixed(3)} A${C.arc3},${C.arc3} 0 0 0 ${C.corner3},${breakY.toFixed(3)} L${C.corner3},${C.baselineY}`,
  }, lines);
  // Half-court line and circle
  el("path", { d: `M${-C.halfWidth},${C.halfCourtY} L${C.halfWidth},${C.halfCourtY}` }, lines);
  el("path", { d: `M${-6},${C.halfCourtY} A6,6 0 0 1 6,${C.halfCourtY}` }, lines);
  // Backboard and rim
  el("path", { class: "backboard", d: `M${-C.backboardHalf},${C.backboardY} L${C.backboardHalf},${C.backboardY}` }, lines);
  el("circle", { class: "rim", cx: 0, cy: 0, r: C.rimRadius }, lines);
  return g;
}
