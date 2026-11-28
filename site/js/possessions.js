// Possession-level insights: context, play type, lineups and on/off.
// Pure functions, no DOM, so they run in Node tests.

// ESPN shot wording -> play type. Order matters: "tip in dunk" is a tip-in,
// "alley oop dunk" an alley-oop, "driving layup" before plain "layup".
export function playType(desc, pa) {
  const t = String(desc || "").toLowerCase();
  if (/\btip(ped)? in\b|\btip shot\b|\bputback\b/.test(t)) return "Tip-in";
  if (/alley[ -]?oop/.test(t)) return "Alley-oop";
  if (/\bdunk\b/.test(t)) return "Dunk";
  if (/driving (layup|lay up)/.test(t)) return "Driving layup";
  if (/\blay ?up\b/.test(t)) return "Layup";
  if (/float/.test(t)) return "Floater";
  if (/\bhook\b/.test(t)) return "Hook";
  if (/step ?back/.test(t)) return pa === 3 ? "Step-back 3" : "Step-back 2";
  if (/pull ?-?up/.test(t)) return pa === 3 ? "Pull-up 3" : "Pull-up 2";
  if (/turnaround/.test(t)) return "Turnaround";
  return pa === 3 ? "Catch-and-shoot 3" : "Mid-range jumper";
}

export function playTypeTable(shots, minFga = 10) {
  const groups = new Map();
  for (const s of shots) {
    const k = playType(s.desc, s.pa);
    const g = groups.get(k) || { type: k, fga: 0, fgm: 0, pts: 0 };
    g.fga += 1;
    g.fgm += s.made ? 1 : 0;
    g.pts += s.pts;
    groups.set(k, g);
  }
  const total = shots.length;
  return [...groups.values()].map((g) => ({
    ...g, share: total ? g.fga / total : null, fgPct: g.fga ? g.fgm / g.fga : null,
    pps: g.fga ? g.pts / g.fga : null, thin: g.fga < minFga,
  })).sort((a, b) => b.pps - a.pps || b.fga - a.fga);
}

// Filters for possessions: game, venue and half apply; the player filter means
// "with this player on the floor"; the Shots filter doesn't apply.
export function filterPossessions(rows, f) {
  return rows.filter((p) => {
    if (f.game && p.game_id !== f.game) return false;
    if (f.venue && p.home_away !== f.venue) return false;
    if (f.half === "ot" ? p.half <= 2 : f.half && p.half !== Number(f.half)) return false;
    if (f.player && !(p.lineup || []).includes(f.player)) return false;
    return true;
  });
}

const CONTEXTS = [
  ["transition", "Transition", (p) => p.context === "transition"],
  ["after_stop", "Half court after a stop", (p) => p.context !== "transition"
    && ["def_rebound", "live_turnover", "dead_turnover", "dead_ball"].includes(p.start)],
  ["after_score", "After opponent score", (p) => p.context !== "transition" && p.start === "opp_score"],
  ["period_start", "Start of a half", (p) => p.context !== "transition" && p.start === "period_start"],
];

function summarize(list, total) {
  const n = list.length;
  const pts = list.reduce((a, p) => a + p.pts, 0);
  const tov = list.reduce((a, p) => a + p.tov, 0);
  return { poss: n, pts, share: total ? n / total : null, ppp: n ? pts / n : null, tovRate: n ? tov / n : null };
}

// LSU possessions by how they started. Rows partition the possessions; the
// second-chance row is a subset (possessions that included an offensive rebound).
export function contextTable(rows) {
  const lsu = rows.filter((p) => p.team === "LSU");
  const out = CONTEXTS.map(([id, label, test]) => ({ id, label, ...summarize(lsu.filter(test), lsu.length) }))
    .filter((r) => r.poss > 0);
  const oreb = lsu.filter((p) => p.oreb);
  const second = summarize(oreb, lsu.length);
  return {
    rows: out,
    secondChance: { ...second, secondChancePts: oreb.reduce((a, p) => a + p.second_chance_pts, 0) },
    total: summarize(lsu, lsu.length),
  };
}

const per100 = (pts, n) => (n ? (100 * pts) / n : null);

// Five-man units: LSU possessions are offense, opponent possessions defense.
export function lineupTable(rows, { minPoss = 25, player = "" } = {}) {
  const units = new Map();
  for (const p of rows) {
    if (!p.lineup || p.lineup.length !== 5) continue;
    const key = p.lineup.join(",");
    const u = units.get(key) || { key, players: p.lineup, offPoss: 0, offPts: 0, defPoss: 0, defPts: 0 };
    if (p.team === "LSU") { u.offPoss += 1; u.offPts += p.pts; } else { u.defPoss += 1; u.defPts += p.pts; }
    units.set(key, u);
  }
  return [...units.values()]
    .map((u) => {
      const ortg = per100(u.offPts, u.offPoss);
      const drtg = per100(u.defPts, u.defPoss);
      return { ...u, poss: u.offPoss + u.defPoss, ortg, drtg, net: ortg != null && drtg != null ? ortg - drtg : null };
    })
    .filter((u) => u.poss >= minPoss && (!player || u.players.includes(player)))
    .sort((a, b) => b.poss - a.poss);
}

// Each player's ratings with them on the floor and off it.
export function onOffTable(rows) {
  const ids = new Set();
  for (const p of rows) for (const id of p.lineup || []) ids.add(id);
  const valid = rows.filter((p) => p.lineup && p.lineup.length === 5);
  return [...ids].map((id) => {
    const acc = { onOff: [0, 0], onDef: [0, 0], offOff: [0, 0], offDef: [0, 0] };
    for (const p of valid) {
      const on = p.lineup.includes(id);
      const k = (on ? "on" : "off") + (p.team === "LSU" ? "Off" : "Def");
      acc[k][0] += 1;
      acc[k][1] += p.pts;
    }
    const side = (o, d) => {
      const ortg = per100(o[1], o[0]);
      const drtg = per100(d[1], d[0]);
      return { offPoss: o[0], defPoss: d[0], ortg, drtg, net: ortg != null && drtg != null ? ortg - drtg : null };
    };
    return { id, on: side(acc.onOff, acc.onDef), off: side(acc.offOff, acc.offDef) };
  }).sort((a, b) => (b.on.offPoss + b.on.defPoss) - (a.on.offPoss + a.on.defPoss));
}
