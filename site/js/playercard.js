// The player card's content, from a players.json entry. Pure, so it runs in Node tests.

export const AVERAGE_LABELS = ["GP", "MIN", "PTS", "REB", "AST", "FG%", "3P%", "FT%"];

export function initials(name) {
  const parts = String(name || "").replace(/\b(Jr|Sr|II|III|IV)\.?$/i, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

// ESPN's resizer serves a ~17 KB copy instead of the ~200 KB original.
export function resizedHeadshot(url, w = 160, h = 116) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname !== "a.espncdn.com") return url;
    return `https://a.espncdn.com/combiner/i?img=${u.pathname}&w=${w}&h=${h}`;
  } catch {
    return null;
  }
}

// entry: {name, jersey, position, headshot, averages} or undefined; fallbackName
// comes from the shots when the player has no entry.
export function playerCard(entry, fallbackName) {
  const e = entry || {};
  const name = e.name || fallbackName || "Unknown";
  const avg = e.averages;
  return {
    name,
    jersey: e.jersey ? `#${e.jersey}` : null,
    position: e.position || null,
    headshot: resizedHeadshot(e.headshot),
    initials: initials(name),
    averages: avg ? AVERAGE_LABELS.filter((k) => avg[k] != null).map((k) => [k, avg[k]]) : null,
  };
}
