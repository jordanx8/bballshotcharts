// Ten shooting zones (an NBA-style zone chart with the five long-2 slices
// merged). The same zones serve both leagues; setZoneGeometry() moves the
// 3-point boundaries to the selected league's line.
//
// Two vs three comes from the attempt itself (pa), never from location;
// location only picks the zone within that family. Left/right are as drawn,
// with the basket at the top.

import { CONFIG } from "./efficiency.js";

// `anchor` is the label position in court feet (X from the rim, Y toward half court).
export const ZONES = [
  { id: "LT8", label: "Under 8 ft", anchor: [0, 3.2] },
  { id: "MID8-L", label: "8–16 ft, left", anchor: [-11, 4.5] },
  { id: "MID8-C", label: "8–16 ft, center", anchor: [0, 12] },
  { id: "MID8-R", label: "8–16 ft, right", anchor: [11, 4.5] },
  { id: "LONG2", label: "Long 2", anchor: [0, 19] },
  { id: "C3-L", label: "Corner 3, left", anchor: [-23.3, -0.5] },
  { id: "C3-R", label: "Corner 3, right", anchor: [23.3, -0.5] },
  { id: "AB3-L", label: "Above-break 3, left", anchor: [-17.5, 20] },
  { id: "AB3-C", label: "Above-break 3, center", anchor: [0, 27.5] },
  { id: "AB3-R", label: "Above-break 3, right", anchor: [17.5, 20] },
];

export const GEOMETRY = {
  inner: 8,               // ft from the rim
  outer: 16,
  midCenterHalfAngle: 30, // degrees either side of straight out
  threeCenterHalfAngle: 22.5,
  cornerBreak: 4.6,       // y where the 3-point arc meets its straight corner segment
};

// x, y are ESPN coordinates (x 0..50 with the rim at 25; y feet from the rim).
export function classify(x, y, pa) {
  if (x == null || y == null) return null;
  const X = x - 25;
  const side = X < 0 ? "L" : "R";
  const angle = Math.abs(Math.atan2(X, y) * 180 / Math.PI);
  const G = GEOMETRY;
  if (pa === 3) {
    if (y <= G.cornerBreak) return `C3-${side}`;
    return angle <= G.threeCenterHalfAngle ? "AB3-C" : `AB3-${side}`;
  }
  const d = Math.hypot(X, y);
  if (d < G.inner) return "LT8";
  if (d < G.outer) return angle <= G.midCenterHalfAngle ? "MID8-C" : `MID8-${side}`;
  return "LONG2";
}

// FG% difference from the baseline in percentage points, and a rating:
// "good" (> +band), "ok" (within ±band), "bad" (< -band), or "none" when the
// zone has fewer than minFga attempts or the baseline has no shots there.
export function rateZone(fgm, fga, baseFgm, baseFga, minFga = CONFIG.minZoneFga,
  band = CONFIG.ratingBandPts) {
  const fgPct = fga ? fgm / fga : null;
  const baseFgPct = baseFga ? baseFgm / baseFga : null;
  const diff = fgPct != null && baseFgPct != null
    ? Math.round((fgPct - baseFgPct) * 100 * 1e6) / 1e6
    : null;
  let rating = "none";
  if (fga >= minFga && diff != null) {
    rating = diff > band ? "good" : diff < -band ? "bad" : "ok";
  }
  return { fgPct, baseFgPct, diff, rating };
}

function empty() {
  return { fga: 0, fgm: 0, pts: 0 };
}

// Rows in ZONES order plus a total, each with LSU and baseline figures and a rating.
export function zoneTable(shots, cells, minFga = CONFIG.minZoneFga) {
  const mine = Object.fromEntries(ZONES.map((z) => [z.id, empty()]));
  const base = Object.fromEntries(ZONES.map((z) => [z.id, empty()]));
  const total = empty();
  const baseTotal = empty();
  for (const s of shots) {
    total.fga += 1;
    total.fgm += s.made ? 1 : 0;
    total.pts += s.pts;
    const z = classify(s.x, s.y, s.pa);
    if (!z) continue;
    mine[z].fga += 1;
    mine[z].fgm += s.made ? 1 : 0;
    mine[z].pts += s.pts;
  }
  for (const [x, y, pa, fga, fgm, pts] of cells) {
    baseTotal.fga += fga;
    baseTotal.fgm += fgm;
    baseTotal.pts += pts;
    const z = classify(x, y, pa);
    base[z].fga += fga;
    base[z].fgm += fgm;
    base[z].pts += pts;
  }
  const row = (zone, a, b, minimum) => ({
    ...zone,
    fga: a.fga,
    fgm: a.fgm,
    pps: a.fga ? a.pts / a.fga : null,
    basePps: b.fga ? b.pts / b.fga : null,
    ...rateZone(a.fgm, a.fga, b.fgm, b.fga, minimum),
  });
  return {
    rows: ZONES.map((z) => row(z, mine[z.id], base[z.id], minFga)),
    total: { ...row({ id: "TOTAL", label: "All shots" }, total, baseTotal, Infinity) },
  };
}

// Zone under a point on the court (court feet: X from the rim, Y toward half
// court), from geometry alone. Used for pointer hit-testing; shots use classify().
export const ARC = { radius: 22.1458, corner: 21.6563 };

// League lines from data/teams.json: {arc3, corner3, cornerBreak}.
export function setZoneGeometry(g = {}) {
  if (typeof g.arc3 === "number") ARC.radius = g.arc3;
  if (typeof g.corner3 === "number") ARC.corner = g.corner3;
  if (typeof g.cornerBreak === "number") GEOMETRY.cornerBreak = g.cornerBreak;
}

export function zoneAt(X, Y) {
  const G = GEOMETRY;
  const side = X < 0 ? "L" : "R";
  const d = Math.hypot(X, Y);
  const inside3 = Y <= G.cornerBreak ? Math.abs(X) <= ARC.corner : d <= ARC.radius;
  if (inside3) {
    const angle = Math.abs(Math.atan2(X, Y) * 180 / Math.PI);
    if (d < G.inner) return "LT8";
    if (d < G.outer) return angle <= G.midCenterHalfAngle ? "MID8-C" : `MID8-${side}`;
    return "LONG2";
  }
  if (Y <= G.cornerBreak) return `C3-${side}`;
  const angle = Math.abs(Math.atan2(X, Y) * 180 / Math.PI);
  return angle <= G.threeCenterHalfAngle ? "AB3-C" : `AB3-${side}`;
}
