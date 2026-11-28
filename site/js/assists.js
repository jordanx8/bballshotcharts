// Assist network for the selected made field goals. Pure functions, no DOM.

// shots: LSU shot rows. Uses made shots only; the "Shots" filter doesn't apply.
export function assistNetwork(shots) {
  const names = new Map();
  const pairs = new Map();               // "passer|scorer" -> {makes, pts}
  const scorer = new Map();              // id -> {makes, assisted}
  const passer = new Map();              // id -> {assists, pts}
  for (const s of shots) {
    if (!s.made) continue;
    names.set(s.shooter_id, s.shooter || "Unknown");
    const sc = scorer.get(s.shooter_id) || { makes: 0, assisted: 0 };
    sc.makes += 1;
    if (s.assister_id) {
      sc.assisted += 1;
      names.set(s.assister_id, s.assister || "Unknown");
      const key = `${s.assister_id}|${s.shooter_id}`;
      const p = pairs.get(key) || { passer: s.assister_id, scorer: s.shooter_id, makes: 0, pts: 0 };
      p.makes += 1;
      p.pts += s.pts;
      pairs.set(key, p);
      const ps = passer.get(s.assister_id) || { assists: 0, pts: 0 };
      ps.assists += 1;
      ps.pts += s.pts;
      passer.set(s.assister_id, ps);
    }
    scorer.set(s.shooter_id, sc);
  }
  const pairList = [...pairs.values()].sort((a, b) => b.pts - a.pts || b.makes - a.makes);
  const passers = [...passer.entries()].map(([id, v]) => ({ id, name: names.get(id), ...v }))
    .sort((a, b) => b.pts - a.pts);
  const scorers = [...scorer.entries()].map(([id, v]) => ({
    id, name: names.get(id), ...v, share: v.makes ? v.assisted / v.makes : null,
  })).sort((a, b) => b.makes - a.makes);
  return { names, pairs: pairList, passers, scorers, cell: (p, s) => pairs.get(`${p}|${s}`) || null };
}

// Top connections, optionally only those involving one player.
export function topConnections(net, playerId = "", n = 8) {
  const list = playerId ? net.pairs.filter((p) => p.passer === playerId || p.scorer === playerId) : net.pairs;
  return list.slice(0, n);
}
