// Nine shooting zones. Two vs three comes from the attempt itself (pa),
// never from location; location only picks the zone within that family.

export const ZONES = [
  { id: "RIM", label: "Rim" },
  { id: "PAINT-L", label: "Paint, left" },
  { id: "PAINT-R", label: "Paint, right" },
  { id: "MID-L", label: "Mid-range, left" },
  { id: "MID-C", label: "Mid-range, center" },
  { id: "MID-R", label: "Mid-range, right" },
  { id: "C3-L", label: "Corner 3, left" },
  { id: "C3-R", label: "Corner 3, right" },
  { id: "WING3-L", label: "Wing 3, left" },
  { id: "TOP3", label: "Top of the key 3" },
  { id: "WING3-R", label: "Wing 3, right" },
];

const RIM_RADIUS = 4;          // restricted-area arc
const LANE_HALF_WIDTH = 6;     // 12 ft lane
const LANE_DEPTH = 13.75;      // free-throw line is 19 ft from the baseline, rim 5.25 ft
const CORNER_BREAK = 4.6;      // y where the 3-point arc meets its straight corner segment
const CENTER_HALF_ANGLE = 22.5;

// x, y are ESPN coordinates (x 0..50 with the rim at 25; y feet from the rim).
export function classify(x, y, pa) {
  if (x == null || y == null) return null;
  const X = x - 25;
  const side = X < 0 ? "L" : "R";
  const angle = Math.abs(Math.atan2(X, y) * 180 / Math.PI);
  if (pa === 3) {
    if (y <= CORNER_BREAK) return `C3-${side}`;
    if (angle <= CENTER_HALF_ANGLE) return "TOP3";
    return `WING3-${side}`;
  }
  if (Math.hypot(X, y) <= RIM_RADIUS) return "RIM";
  if (Math.abs(X) <= LANE_HALF_WIDTH && y <= LANE_DEPTH) return `PAINT-${side}`;
  if (angle <= CENTER_HALF_ANGLE) return "MID-C";
  return `MID-${side}`;
}

function empty() {
  return { fga: 0, fgm: 0, pts: 0 };
}

// Returns rows in ZONES order plus a total, each with LSU and baseline figures.
export function zoneTable(shots, cells) {
  const lsu = Object.fromEntries(ZONES.map((z) => [z.id, empty()]));
  const sec = Object.fromEntries(ZONES.map((z) => [z.id, empty()]));
  const total = empty();
  const secTotal = empty();
  for (const s of shots) {
    total.fga += 1;
    total.fgm += s.made ? 1 : 0;
    total.pts += s.pts;
    const z = classify(s.x, s.y, s.pa);
    if (!z) continue;
    lsu[z].fga += 1;
    lsu[z].fgm += s.made ? 1 : 0;
    lsu[z].pts += s.pts;
  }
  for (const [x, y, pa, fga, fgm, pts] of cells) {
    secTotal.fga += fga;
    secTotal.fgm += fgm;
    secTotal.pts += pts;
    const z = classify(x, y, pa);
    sec[z].fga += fga;
    sec[z].fgm += fgm;
    sec[z].pts += pts;
  }
  const row = (id, label, a, b) => {
    const pps = a.fga ? a.pts / a.fga : null;
    const secPps = b.fga ? b.pts / b.fga : null;
    return {
      id, label, fga: a.fga, fgm: a.fgm,
      fgPct: a.fga ? a.fgm / a.fga : null,
      pps, secPps,
      delta: pps != null && secPps != null ? pps - secPps : null,
    };
  };
  return {
    rows: ZONES.map((z) => row(z.id, z.label, lsu[z.id], sec[z.id])),
    total: row("TOTAL", "All shots", total, secTotal),
  };
}
