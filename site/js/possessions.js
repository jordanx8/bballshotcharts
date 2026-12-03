// Possession-level insights: context, play type, lineups and on/off.
// Pure functions, no DOM, so they run in Node tests.

// Player id -> name for the lineup and on/off tables. The roster file
// (players.json) names everyone who played, including players who never took
// or assisted a shot; shot names fill in anyone the roster lacks, such as a
// past season with no roster file.
export function nameMap(shots, roster = {}) {
  const names = new Map();
  for (const [id, p] of Object.entries(roster || {})) if (p && p.name) names.set(id, p.name);
  for (const s of shots || []) {
    if (s.shooter_id && s.shooter && !names.has(s.shooter_id)) names.set(s.shooter_id, s.shooter);
    if (s.assister_id && s.assister && !names.has(s.assister_id)) names.set(s.assister_id, s.assister);
  }
  return names;
}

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

// NBA shots: ESPN's play text is often generic ("makes 2-foot two point
// shot"), so the shot type ("Driving Finger Roll Layup", "Step Back Jump Shot")
// decides. College keeps playType() on the text, unchanged.
export function nbaPlayType(type, pa) {
  const t = String(type || "").toLowerCase();
  if (/\btip\b|putback/.test(t)) return "Tip-in";
  if (/alley[ -]?oop/.test(t)) return "Alley-oop";
  if (/\bdunk\b/.test(t)) return "Dunk";
  if (/driving.*(lay ?up|finger roll)|lay ?up driving/.test(t)) return "Driving layup";
  if (/lay ?up|finger roll/.test(t)) return "Layup";
  if (/float/.test(t)) return "Floater";
  if (/\bhook\b/.test(t)) return "Hook";
  if (/step ?back/.test(t)) return pa === 3 ? "Step-back 3" : "Step-back 2";
  if (/pull ?-?up/.test(t)) return pa === 3 ? "Pull-up 3" : "Pull-up 2";
  if (/turnaround|fade ?away/.test(t)) return "Turnaround / fade-away";
  return pa === 3 ? "Catch-and-shoot 3" : "Mid-range jumper";
}

// league: "nba" classifies by shot type; anything else by the play text.
export function playTypeTable(shots, minFga = 10, league = "ncaam") {
  const groups = new Map();
  for (const s of shots) {
    const k = league === "nba" ? nbaPlayType(s.shot_type, s.pa) : playType(s.desc, s.pa);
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
    if (f.half === "ot" ? p.half <= (f.periods || 2) : f.half && p.half !== Number(f.half)) return false;
    if (f.player && !(p.lineup || []).includes(f.player)) return false;
    return true;
  });
}

const CONTEXTS = [
  ["transition", "Transition", (p) => p.context === "transition"],
  ["after_stop", "Half court after a stop", (p) => p.context !== "transition"
    && ["def_rebound", "live_turnover", "dead_turnover", "dead_ball"].includes(p.start)],
  ["after_score", "After opponent score", (p) => p.context !== "transition" && p.start === "opp_score"],
  ["period_start", "Start of a {period}", (p) => p.context !== "transition" && p.start === "period_start"],
];

// The tracked team's rows are labelled with its code ("LSU", "NOP"); the other side is "OPP".
const ours = (p) => p.team !== "OPP";

function summarize(list, total) {
  const n = list.length;
  const pts = list.reduce((a, p) => a + p.pts, 0);
  const tov = list.reduce((a, p) => a + p.tov, 0);
  return { poss: n, pts, share: total ? n / total : null, ppp: n ? pts / n : null, tovRate: n ? tov / n : null };
}

// The team's possessions by how they started. Rows partition the possessions; the
// second-chance row is a subset (possessions that included an offensive rebound).
// period: "half" (college) or "quarter" (NBA), for the start-of-period row.
export function contextTable(rows, period = "half") {
  const lsu = rows.filter(ours);
  const out = CONTEXTS.map(([id, label, test]) => ({ id, label: label.replace("{period}", period),
    ...summarize(lsu.filter(test), lsu.length) }))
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

// All `size`-player subsets of a sorted lineup (size 5 -> the lineup itself).
export function subsets(ids, size) {
  const out = [];
  const pick = (start, acc) => {
    if (acc.length === size) { out.push(acc.slice()); return; }
    for (let i = start; i <= ids.length - (size - acc.length); i++) {
      acc.push(ids[i]);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);
  return out;
}

// Groups of `size` LSU players who shared the floor: every possession with a
// full five credits each size-subset of that five. LSU possessions are offense,
// opponent possessions defense.
export function groupTable(rows, { size = 5, minPoss = 25, player = "" } = {}) {
  const groups = new Map();
  for (const p of rows) {
    if (!p.lineup || p.lineup.length !== 5) continue;
    const five = [...p.lineup].sort();
    for (const players of subsets(five, size)) {
      const key = players.join(",");
      const g = groups.get(key) || { key, players, offPoss: 0, offPts: 0, defPoss: 0, defPts: 0 };
      if (ours(p)) { g.offPoss += 1; g.offPts += p.pts; } else { g.defPoss += 1; g.defPts += p.pts; }
      groups.set(key, g);
    }
  }
  return [...groups.values()]
    .map((g) => {
      const ortg = per100(g.offPts, g.offPoss);
      const drtg = per100(g.defPts, g.defPoss);
      return { ...g, poss: g.offPoss + g.defPoss, ortg, drtg, net: ortg != null && drtg != null ? ortg - drtg : null };
    })
    .filter((g) => g.poss >= minPoss && (!player || g.players.includes(player)))
    .sort((a, b) => (b.net ?? -Infinity) - (a.net ?? -Infinity) || b.poss - a.poss);
}

// Five-man units (kept for existing callers): groupTable at size 5, by possessions.
export function lineupTable(rows, { minPoss = 25, player = "" } = {}) {
  return groupTable(rows, { size: 5, minPoss, player }).sort((a, b) => b.poss - a.poss);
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
      const k = (on ? "on" : "off") + (ours(p) ? "Off" : "Def");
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
