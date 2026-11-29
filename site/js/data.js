// Shared by the shot charts page and the Insights page: the team, data
// loading, the filter bar, browser-storage preferences and URL state.

import { setCourtGeometry } from "./court.js";
import { setZoneGeometry } from "./zones.js";

const STORE_PREFIX = "lsu-shot-charts.";

// ---------- browser storage (per-viewer conveniences; may be unavailable) ----------
export function remember(key, value) {
  try { localStorage.setItem(STORE_PREFIX + key, value); } catch { /* ignore */ }
}
export function recall(key) {
  try { return localStorage.getItem(STORE_PREFIX + key); } catch { return null; }
}

// ---------- formatting ----------
export const seasonLabel = (s) => `${Number(s) - 1}–${String(s).slice(2)}`;
export function fmtDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---------- loading ----------
export async function getJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

// ---------- teams ----------
// data/teams.json: {default, teams: {id: {name, short, code, league, data}},
// leagues: {id: {name, period, periods, baselines, court}}}.

// Which team to show: the address wins; a link that carries other selections
// but no team predates the toggle, so it opens the default team (LSU); a bare
// address opens the team the viewer last chose.
export function resolveTeam(search, recallFn, registry) {
  const q = new URLSearchParams(search || "");
  const known = (id) => id != null && Object.hasOwn(registry.teams, id);
  if (known(q.get("team"))) return q.get("team");
  const hasSelections = Object.keys(URL_KEYS).some((k) => q.has(k));
  if (!hasSelections) {
    const saved = recallFn("team");
    if (known(saved)) return saved;
  }
  return registry.default;
}

// The team's record plus its league, for pages to read.
export function teamInfo(registry, id) {
  const t = registry.teams[id];
  return { id, ...t, league: { id: t.league, ...registry.leagues[t.league] } };
}

// "1st half", "3rd quarter", "OT", "OT2" for a period number.
const ORDINAL = ["", "1st", "2nd", "3rd", "4th"];
export function periodLabel(n, league = { period: "half", periods: 2 }) {
  if (n > league.periods) return `OT${n - league.periods > 1 ? n - league.periods : ""}`;
  return `${ORDINAL[n] || `${n}th`} ${league.period}`;
}

// The period filter's options for a league: everything, each regulation period, overtime.
export function periodOptions(league = { period: "half", periods: 2 }) {
  const all = league.periods === 2 ? "Both" : "All";
  return [["", all], ...Array.from({ length: league.periods }, (_, i) => [String(i + 1), periodLabel(i + 1, league)]),
    ["ot", "Overtime"]];
}

// A file that may be missing (team and player profiles): null instead of an error.
export async function getOptionalJSON(path, get = getJSON) {
  try {
    const v = await get(path);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

// "6-14 · 12th in the West" from a team profile, the record alone, or null.
export function recordLine(profile) {
  if (!profile || !profile.record) return null;
  return profile.standing ? `${profile.record} · ${profile.standing}` : profile.record;
}

// A team logo that switches to its dark-background version in dark mode.
export function logoPicture(light, dark, className) {
  const pic = document.createElement("picture");
  if (dark) {
    const src = document.createElement("source");
    src.media = "(prefers-color-scheme: dark)";
    src.srcset = dark;
    pic.append(src);
  }
  const img = document.createElement("img");
  img.src = light;
  img.alt = "";
  img.className = className;
  img.decoding = "async";
  pic.append(img);
  return pic;
}

export function baselineChoices(meta, season) {
  const b = (meta.seasons[season] || {}).baselines || {};
  const ids = Object.keys(b).sort((x, y) => (x === "power" ? -1 : y === "power" ? 1 : x.localeCompare(y)));
  return ids.map((id) => [id, b[id].label]);
}

// ---------- filtering ----------
export function applyFilters(shots, f) {
  return shots.filter((s) => {
    if (f.player && s.shooter_id !== f.player) return false;
    if (f.game && s.game_id !== f.game) return false;
    if (f.venue && s.home_away !== f.venue) return false;
    if (f.half === "ot" ? s.half <= (f.periods || 2) : f.half && s.half !== Number(f.half)) return false;
    if (f.assist === "assisted" && !(s.made && s.assister_id)) return false;
    if (f.assist === "unassisted" && !(s.made && !s.assister_id)) return false;
    return true;
  });
}

// A player's position: the most common one across their shots (null if unknown).
export function playerPosition(shots, playerId) {
  if (!playerId) return null;
  const counts = {};
  for (const s of shots) {
    if (s.shooter_id === playerId && s.position) counts[s.position] = (counts[s.position] || 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : null;
}

// ---------- URL state ----------
// Selections that live in the address: query key -> state field.
export const URL_KEYS = {
  season: "season", base: "base", samepos: "samePos",
  player: "player", game: "game", venue: "venue", half: "half", shots: "assist",
};

// URL wins, then browser storage, then defaults. Pure: pass the query string
// and a storage lookup so it can be tested without a browser.
export function readState(search, recallFn = recall) {
  const q = new URLSearchParams(search || "");
  const get = (k) => (q.has(k) ? q.get(k) : null);
  const samepos = get("samepos");
  return {
    team: get("team"),
    season: get("season"),
    base: get("base") ?? recallFn("baseline") ?? "power",
    samePos: samepos != null ? samepos === "1" : recallFn("samePos") === "1",
    player: get("player") ?? "",
    game: get("game") ?? "",
    venue: get("venue") ?? "",
    half: get("half") ?? "",
    assist: get("shots") ?? "",
  };
}

export function stateQuery(s) {
  const q = new URLSearchParams();
  if (s.team) q.set("team", s.team);
  if (s.season) q.set("season", s.season);
  if (s.base) q.set("base", s.base);
  if (s.samePos) q.set("samepos", "1");
  for (const [k, field] of Object.entries(URL_KEYS)) {
    if (["season", "base", "samepos"].includes(k)) continue;
    if (s[field]) q.set(k, s[field]);
  }
  return q.toString();
}

export function writeState(s) {
  const query = stateQuery(s);
  try {
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  } catch { /* file:// or sandboxed: the page still works without a shareable address */ }
  for (const a of document.querySelectorAll("a[data-nav]")) {
    a.href = `${a.dataset.nav}${query ? `?${query}` : ""}`;
  }
}

// ---------- the shared filter bar ----------
const FILTER_BAR = `
  <label class="filter"><span>Season</span><select id="f-season"></select></label>
  <label class="filter"><span>Compare with</span><select id="f-baseline"></select></label>
  <label class="filter"><span>Player</span><select id="f-player"></select></label>
  <label class="filter"><span>Game</span><select id="f-game"></select></label>
  <label class="filter"><span>Venue</span>
    <select id="f-venue">
      <option value="">All</option><option value="home">Home</option>
      <option value="away">Away</option><option value="neutral">Neutral</option>
    </select>
  </label>
  <label class="filter"><span id="f-half-label">Half</span>
    <select id="f-half">
      <option value="">Both</option><option value="1">1st half</option>
      <option value="2">2nd half</option><option value="ot">Overtime</option>
    </select>
  </label>
  <label class="filter"><span>Shots</span>
    <select id="f-assist">
      <option value="">All attempts</option>
      <option value="assisted">Assisted makes</option>
      <option value="unassisted">Unassisted makes</option>
    </select>
  </label>`;

const SAMEPOS = `
  <label class="toggle" id="samepos-wrap" hidden title="Compare this player with players at the same position (guards, forwards or centers) in the Compare with baseline.">
    <input type="checkbox" id="f-samepos"> <span id="samepos-label">Same position</span>
  </label>`;

const $ = (id) => document.getElementById(id);

export function setOptions(select, options, keep) {
  select.replaceChildren(...options.map(([value, label]) => {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = label;
    return o;
  }));
  if (keep != null && options.some(([v]) => v === keep)) select.value = keep;
}

// Owns the shared filters and the loaded data. `state` gets meta, season,
// shots, baseline, cells and samePos; `onChange` re-renders the page.
export class Selection {
  // page: "Shot Charts" or "Insights", for the team-named title and heading.
  // carry(): extra query parameters to keep when switching team (e.g. dots).
  constructor(state, { container, extras = "", onChange, onError, page = "", carry = () => ({}) }) {
    this.state = state;
    this.onChange = onChange;
    this.onError = onError;
    this.page = page;
    this.carry = carry;
    this.cache = {};
    this.team = null;
    // Shared controls, then this page's own extras. A page can place the Same
    // position toggle with a <!--samepos--> marker; otherwise it goes last.
    const tail = extras.includes("<!--samepos-->") ? extras.replace("<!--samepos-->", SAMEPOS) : extras + SAMEPOS;
    container.insertAdjacentHTML("afterbegin", FILTER_BAR + tail);
  }

  filters() {
    return {
      player: $("f-player").value,
      game: $("f-game").value,
      venue: $("f-venue").value,
      half: $("f-half").value,
      assist: $("f-assist").value,
      periods: this.team ? this.team.league.periods : 2,
    };
  }

  position() {
    return playerPosition(this.state.shots, $("f-player").value);
  }

  // Shared selection state, for the URL and navigation links.
  snapshot() {
    return { team: this.team ? this.team.id : null, season: this.state.season, base: $("f-baseline").value,
      samePos: this.state.samePos, ...this.filters() };
  }

  // Pick the team, set the court lines and headings, and draw the team toggle.
  // Runs before any team data loads, so the toggle works even when it can't.
  async initTeam() {
    const registry = await getJSON("data/teams.json");
    const id = resolveTeam(location.search, recall, registry);
    const team = teamInfo(registry, id);
    this.team = team;
    this.state.team = team;
    setCourtGeometry(team.league.court);
    setZoneGeometry(team.league.court);
    const name = `${team.short} ${this.page}`.trim();
    document.title = name;
    const h1 = document.querySelector("h1");
    if (h1) h1.textContent = name;
    const logoBox = $("team-logo");
    if (logoBox && team.logo) logoBox.replaceChildren(logoPicture(team.logo, team.logo_dark, "team-logo"));
    $("f-half-label").textContent = team.league.period === "half" ? "Half" : "Quarter";
    setOptions($("f-half"), periodOptions(team.league), "");
    this.drawTeamSwitch(registry);
  }

  drawTeamSwitch(registry) {
    const box = $("team-switch");
    if (!box) return;
    box.replaceChildren(...Object.entries(registry.teams).map(([id, t]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(id === this.team.id));
      b.dataset.team = id;
      const full = document.createElement("span");
      full.className = "name-full";
      full.textContent = t.name;
      const short = document.createElement("span");
      short.className = "name-short";
      short.textContent = t.short;
      if (t.logo) b.append(logoPicture(t.logo, t.logo_dark, "toggle-logo"));
      b.append(full, short);
      b.addEventListener("click", () => {
        if (id === this.team.id) return;
        remember("team", id);
        // A new team starts from its own defaults; view settings (chart view,
        // minimums) live in browser storage and carry over by themselves.
        const q = new URLSearchParams({ team: id, ...this.carry() });
        location.assign(`${location.pathname}?${q}`);
      });
      return b;
    }));
  }

  async init() {
    const s = this.state;
    await this.initTeam();
    remember("team", this.team.id);
    s.meta = await getJSON(`${this.team.data}/meta.json`);
    const seasons = Object.keys(s.meta.seasons || {}).sort((a, b) => b - a);
    if (!seasons.length) throw new Error("no seasons");
    const want = readState(location.search);
    setOptions($("f-season"), seasons.map((x) => [x, seasonLabel(x)]),
      seasons.includes(want.season) ? want.season : s.meta.current_season);
    s.samePos = want.samePos;
    await this.loadSeason($("f-season").value, want);
    this.wire();
  }

  async loadSeason(season, want = null) {
    const s = this.state;
    const base = `${this.team.data}/${season}/${this.team.id}`;
    const [shots, profile, players] = await Promise.all([
      getJSON(`${base}/shots.json`), getOptionalJSON(`${base}/team.json`), getOptionalJSON(`${base}/players.json`)]);
    s.season = season;
    s.shots = shots.shots;
    s.teamProfile = profile;
    s.players = (players && players.players) || {};
    const line = $("team-record");
    if (line) {
      const text = recordLine(profile);
      line.textContent = text || "";
      line.hidden = !text;
    }
    const choices = baselineChoices(s.meta, season);
    setOptions($("f-baseline"), choices, want ? want.base : $("f-baseline").value);
    // A single option stays visible, so its label still names the baseline.
    $("f-baseline").disabled = choices.length < 2;
    this.buildOptions();
    if (want) {
      for (const [id, v] of [["f-player", want.player], ["f-game", want.game], ["f-venue", want.venue],
        ["f-half", want.half], ["f-assist", want.assist]]) {
        const el = $(id);
        if ([...el.options].some((o) => o.value === v)) el.value = v;
      }
    }
    await this.loadBaseline();
  }

  buildOptions() {
    const shots = this.state.shots;
    const byPlayer = new Map();
    for (const x of shots) {
      const p = byPlayer.get(x.shooter_id) || { name: x.shooter || "Unknown", n: 0 };
      p.n += 1;
      byPlayer.set(x.shooter_id, p);
    }
    const players = [...byPlayer.entries()].sort((a, b) => b[1].n - a[1].n);
    setOptions($("f-player"), [["", "Whole team"], ...players.map(([id, p]) => [id, `${p.name} (${p.n})`])],
      $("f-player").value);
    const games = new Map();
    for (const x of shots) if (!games.has(x.game_id)) games.set(x.game_id, x);
    const gameOpts = [...games.values()].sort((a, b) => a.date.localeCompare(b.date))
      .map((x) => [x.game_id, `${fmtDate(x.date)} ${x.home_away === "away" ? "at" : "vs"} ${x.opponent}`]);
    setOptions($("f-game"), [["", "All games"], ...gameOpts], $("f-game").value);
  }

  // Baseline file for the current choices: "<compare with>" or "<compare with>-<g|f|c>".
  baselineId() {
    const base = $("f-baseline").value;
    const pos = this.position();
    return this.state.samePos && pos ? `${base}-${pos.toLowerCase()}` : base;
  }

  async loadBaseline() {
    const s = this.state;
    const id = this.baselineId();
    const key = `${s.season}/${id}`;
    if (!this.cache[key]) this.cache[key] = await getJSON(`${this.team.data}/${s.season}/baseline/${id}.json`);
    s.baseline = this.cache[key];
    s.cells = s.baseline.cells;
  }

  // Same-position toggle visibility and label for the current player.
  syncSamePos() {
    const pos = this.position();
    $("samepos-wrap").hidden = !pos;
    $("samepos-label").textContent = `Same position (${pos || "–"})`;
    $("f-samepos").checked = this.state.samePos;
    return pos;
  }

  changed() {
    this.syncSamePos();
    writeState(this.snapshot());
    this.onChange();
  }

  async refresh() {
    try {
      await this.loadBaseline();
    } catch {
      this.onError("Comparison data is unavailable right now. Please try again later.");
      return;
    }
    this.changed();
  }

  wire() {
    for (const id of ["f-game", "f-venue", "f-half", "f-assist"]) {
      $(id).addEventListener("change", () => this.changed());
    }
    $("f-player").addEventListener("change", () => this.refresh());
    $("f-samepos").addEventListener("change", () => {
      this.state.samePos = $("f-samepos").checked;
      remember("samePos", this.state.samePos ? "1" : "0");
      this.refresh();
    });
    $("f-baseline").addEventListener("change", () => {
      remember("baseline", $("f-baseline").value);
      this.refresh();
    });
    $("f-season").addEventListener("change", async () => {
      try {
        await this.loadSeason($("f-season").value);
        this.changed();
      } catch {
        this.onError("Shot data for that season is unavailable right now.");
      }
    });
  }

  freshness() {
    const s = this.state;
    const updated = new Date(s.meta.updated_at);
    const b = s.baseline;
    return `Data updated ${updated.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}` +
      ` · Compared with: ${b.label}, ${b.games.toLocaleString()} games, ${b.fga.toLocaleString()} shots`;
  }
}
