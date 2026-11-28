// Hex binning and smoothed efficiency vs the selected baseline (power conferences or SEC).
// Pure functions, no DOM, so they run in Node tests too.
//
// Court coordinates here are feet with the rim at the origin:
//   X = espn.x - 25   (negative = left side as drawn)
//   Y = espn.y        (feet from the rim toward half court)

export const CONFIG = {
  hexRadius: 2.5,    // ft, center to corner (pointy-top hexes)
  sigma: 4,          // ft, Gaussian smoothing radius
  shrinkK: 10,       // pseudo-shots pulling thin samples toward the baseline value
  muteBelow: 8,      // weighted nearby shots below which a hex makes no claim
  saturateAt: 0.4,   // |Δ points per shot| where the color scale saturates
  sizeCapQuantile: 0.95,
  ratingBandPts: 3,  // zone view: within ±3 FG% points of the baseline is "average"
  minZoneFga: 10,    // default minimum attempts before a zone is rated
  heatSigma: 1.5,    // ft, smoothing for the Heat view (ESPN coordinates are whole feet)
  heatStep: 0.5,     // ft, Heat grid spacing
  qualitySigma: 2,   // ft, expected-points smoothing for shot quality (Insights)
  qualityWideSigma: 4, // ft, used when fewer than qualityMinNearby attempts are near
  qualityMinNearby: 30,
  heatBands: 6,      // color bands in the Heat view (6 is the most the dark-mode ramp fits with visible steps)
};

const SQRT3 = Math.sqrt(3);

export function toCourt(x, y) {
  return { X: x - 25, Y: y };
}

// Axial coordinates of the pointy-top hex containing (X, Y), and its center.
export function hexOf(X, Y, r = CONFIG.hexRadius) {
  const qf = (SQRT3 / 3 * X - Y / 3) / r;
  const rf = (2 / 3 * Y) / r;
  const sf = -qf - rf;
  let q = Math.round(qf);
  let rr = Math.round(rf);
  let s = Math.round(sf);
  const dq = Math.abs(q - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -rr - s;
  else if (dr > ds) rr = -q - s;
  return {
    key: `${q},${rr}`,
    cx: r * SQRT3 * (q + rr / 2),
    cy: r * 1.5 * rr,
  };
}

// SVG path for a pointy-top hexagon of radius r centered at the origin.
export function hexPath(r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (60 * i - 30);
    pts.push(`${(r * Math.cos(a)).toFixed(3)},${(r * Math.sin(a)).toFixed(3)}`);
  }
  return `M${pts.join("L")}Z`;
}

// Gaussian-weighted sums of attempts and points around (cx, cy).
// points: [{X, Y, fga, pts}]
export function smoothAt(cx, cy, points, sigma = CONFIG.sigma) {
  const cutoff2 = (3 * sigma) ** 2;
  const denom = 2 * sigma * sigma;
  let W = 0;
  let P = 0;
  for (const p of points) {
    const dx = p.X - cx;
    const dy = p.Y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 > cutoff2) continue;
    const w = Math.exp(-d2 / denom);
    W += w * p.fga;
    P += w * p.pts;
  }
  return { W, P };
}

// Shrink the player's smoothed points per shot toward the baseline value.
export function adjustedDelta(W, P, S, k = CONFIG.shrinkK) {
  const ppsAdj = (P + k * S) / (W + k);
  return { ppsAdj, delta: ppsAdj - S };
}

export function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

// shots: LSU shot rows ({x, y, made, pts, ...}); cells: baseline [x, y, pa, fga, fgm, pts]
export function computeHexes(shots, cells, cfg = CONFIG) {
  const located = shots.filter((s) => s.x != null && s.y != null);
  const lsuPts = located.map((s) => ({ ...toCourt(s.x, s.y), fga: 1, pts: s.pts }));
  const secPts = cells.map(([x, y, , fga, , pts]) => ({ ...toCourt(x, y), fga, pts }));

  const bins = new Map();
  for (const s of located) {
    const { X, Y } = toCourt(s.x, s.y);
    const h = hexOf(X, Y, cfg.hexRadius);
    let b = bins.get(h.key);
    if (!b) {
      b = { key: h.key, cx: h.cx, cy: h.cy, count: 0, made: 0, pts: 0, shots: [] };
      bins.set(h.key, b);
    }
    b.count += 1;
    b.made += s.made ? 1 : 0;
    b.pts += s.pts;
    b.shots.push(s);
  }

  const hexes = [];
  for (const b of bins.values()) {
    const { W, P } = smoothAt(b.cx, b.cy, lsuPts, cfg.sigma);
    const sec = smoothAt(b.cx, b.cy, secPts, cfg.sigma);
    const S = sec.W > 0 ? sec.P / sec.W : null;
    const muted = W < cfg.muteBelow || S == null;
    const adj = S == null ? { ppsAdj: null, delta: null } : adjustedDelta(W, P, S, cfg.shrinkK);
    hexes.push({
      ...b,
      pps: b.pts / b.count,
      nearby: W,
      secPps: S,
      ppsAdj: adj.ppsAdj,
      delta: adj.delta,
      muted,
    });
  }

  const counts = hexes.map((h) => h.count).sort((a, b) => a - b);
  const cap = Math.max(1, quantile(counts, cfg.sizeCapQuantile));
  for (const h of hexes) {
    // Area proportional to volume, capped so the rim hex doesn't dwarf the rest.
    const frac = Math.min(1, h.count / cap);
    h.sizeRadius = cfg.hexRadius * Math.max(0.3, Math.sqrt(frac)) * 0.96;
  }
  return hexes;
}
