// Shot quality vs shot making. Pure functions, no DOM, so they run in Node tests.
//
// A shot's expected points (xP) is what the selected baseline scores on the same
// kind of attempt (2 or 3) from that spot, Gaussian-smoothed over nearby cells.

import { CONFIG, smoothAt, toCourt } from "./efficiency.js";

// Baseline cells [x, y, pa, fga, fgm, pts] -> points by attempt type, plus overall PPS.
export function prepareBaseline(cells) {
  const byPa = { 2: [], 3: [] };
  const tot = { 2: [0, 0], 3: [0, 0] };
  for (const [x, y, pa, fga, , pts] of cells) {
    if (!byPa[pa]) continue;
    byPa[pa].push({ ...toCourt(x, y), fga, pts });
    tot[pa][0] += fga;
    tot[pa][1] += pts;
  }
  const overall = {
    2: tot[2][0] ? tot[2][1] / tot[2][0] : null,
    3: tot[3][0] ? tot[3][1] / tot[3][0] : null,
  };
  return { byPa, overall, memo: new Map() };
}

// Expected points for one shot ({x, y, pa}). Widens the smoothing, then falls
// back to the overall PPS for that attempt type when nearby data is thin.
export function expectedPoints(shot, prep, cfg = CONFIG) {
  const overall = prep.overall[shot.pa];
  if (shot.x == null || shot.y == null) return overall;
  const key = `${shot.x},${shot.y},${shot.pa}`;
  if (prep.memo.has(key)) return prep.memo.get(key);
  const { X, Y } = toCourt(shot.x, shot.y);
  const pts = prep.byPa[shot.pa] || [];
  let xp = overall;
  for (const sigma of [cfg.qualitySigma, cfg.qualityWideSigma]) {
    const { W, P } = smoothAt(X, Y, pts, sigma);
    if (W >= cfg.qualityMinNearby) { xp = P / W; break; }
  }
  prep.memo.set(key, xp);
  return xp;
}

function row(id, name, list, prep, cfg) {
  let pts = 0;
  let xp = 0;
  for (const s of list) {
    pts += s.pts;
    xp += expectedPoints(s, prep, cfg) ?? 0;
  }
  const fga = list.length;
  return {
    id, name, fga, pts, xp,
    pps: fga ? pts / fga : null,
    xpps: fga ? xp / fga : null,
    making: fga ? (pts - xp) / fga : null,
    added: pts - xp,
  };
}

// Per-player rows (sorted by points added) and a team row for the selected shots.
export function qualityRows(shots, cells, cfg = CONFIG, teamName = "LSU") {
  const prep = prepareBaseline(cells);
  const groups = new Map();
  for (const s of shots) {
    const g = groups.get(s.shooter_id) || { name: s.shooter || "Unknown", list: [] };
    g.list.push(s);
    groups.set(s.shooter_id, g);
  }
  const players = [...groups.entries()].map(([id, g]) => row(id, g.name, g.list, prep, cfg));
  players.sort((a, b) => b.added - a.added);
  return { players, team: row("TEAM", `${teamName}, whole team`, shots, prep, cfg) };
}
