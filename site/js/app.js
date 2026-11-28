import { CONFIG, computeHexes, hexOf, hexPath, toCourt } from "./efficiency.js";
import { VIEWBOX, drawCourt, el } from "./court.js";
import { zoneAt, zoneTable } from "./zones.js";
import { ZoneMap } from "./zonemap.js";
import { HeatMap } from "./heatmap.js";
import { attemptsNear } from "./heat.js";

const $ = (id) => document.getElementById(id);
const MIN_FGA_RANGE = [1, 50];
const RATING_WORD = { good: "Above average", ok: "About average", bad: "Below average" };

const state = {
  meta: null,
  season: null,
  shots: [],
  cells: [],
  hexes: [],
  selected: [],
  baseline: null,     // {id, label, short, cells, games, fga}
  baselineCache: {},  // "season/id" -> baseline file
  pinned: null,       // tooltip target pinned by tap
  view: "hex",        // "hex" | "zones" | "heat"
  minFga: CONFIG.minZoneFga,
  samePos: false,     // compare a single player with same-position shooters
};

// ---------- data loading ----------
async function getJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

function showStatus(msg) {
  $("status").textContent = msg;
  $("status").hidden = false;
  $("content").hidden = true;
  $("filters").hidden = true;
}

// Per-viewer conveniences; storage can be unavailable (private mode, blocked).
function remember(key, value) {
  try { localStorage.setItem(`lsu-shot-charts.${key}`, value); } catch { /* ignore */ }
}
function clampMin(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return CONFIG.minZoneFga;
  return Math.min(MIN_FGA_RANGE[1], Math.max(MIN_FGA_RANGE[0], n));
}

function recall(key) {
  try { return localStorage.getItem(`lsu-shot-charts.${key}`); } catch { return null; }
}

function baselineChoices(season) {
  const b = (state.meta.seasons[season] || {}).baselines || {};
  const ids = Object.keys(b).sort((x, y) => (x === "power" ? -1 : y === "power" ? 1 : x.localeCompare(y)));
  return ids.map((id) => [id, b[id].label]);
}

async function loadBaseline(season, id) {
  const key = `${season}/${id}`;
  if (!state.baselineCache[key]) {
    state.baselineCache[key] = await getJSON(`data/${season}/baseline/${id}.json`);
  }
  state.baseline = state.baselineCache[key];
  state.cells = state.baseline.cells;
}

// A player's position: the most common one across their shots (null if unknown).
function playerPosition(playerId) {
  if (!playerId) return null;
  const counts = {};
  for (const s of state.shots) {
    if (s.shooter_id === playerId && s.position) counts[s.position] = (counts[s.position] || 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : null;
}

// Baseline file for the current choices: "<compare with>" or "<compare with>-<g|f|c>".
function wantedBaselineId() {
  const base = $("f-baseline").value;
  const pos = playerPosition($("f-player").value);
  return state.samePos && pos ? `${base}-${pos.toLowerCase()}` : base;
}

async function refresh() {
  try {
    await loadBaseline(state.season, wantedBaselineId());
  } catch {
    showStatus("Comparison data is unavailable right now. Please try again later.");
    return;
  }
  render();
}

async function loadSeason(season) {
  const shots = await getJSON(`data/${season}/lsu/shots.json`);
  const choices = baselineChoices(season);
  setOptions($("f-baseline"), choices, $("f-baseline").value || recall("baseline"));
  await loadBaseline(season, $("f-baseline").value);
  state.season = season;
  state.shots = shots.shots;
  buildFilterOptions();
}

// ---------- formatting ----------
const fmtPps = (v) => (v == null ? "–" : v.toFixed(2));
const fmtPct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const fmtDelta = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`);
const fmtPct1 = (v) => (v == null ? "–" : `${(v * 100).toFixed(1)}%`);
const fmtPts = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);
const seasonLabel = (s) => `${Number(s) - 1}–${String(s).slice(2)}`;

function fmtDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function halfLabel(h) {
  return h === 1 ? "1st half" : h === 2 ? "2nd half" : `OT${h > 3 ? h - 2 : ""}`;
}

// ---------- filters ----------
function setOptions(select, options, keep) {
  select.replaceChildren(...options.map(([value, label]) => {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = label;
    return o;
  }));
  if (keep != null && options.some(([v]) => v === keep)) select.value = keep;
}

function buildFilterOptions() {
  const byPlayer = new Map();
  for (const s of state.shots) {
    const p = byPlayer.get(s.shooter_id) || { name: s.shooter || "Unknown", n: 0 };
    p.n += 1;
    byPlayer.set(s.shooter_id, p);
  }
  const players = [...byPlayer.entries()].sort((a, b) => b[1].n - a[1].n);
  setOptions($("f-player"), [["", "Whole team"], ...players.map(([id, p]) => [id, `${p.name} (${p.n})`])],
    $("f-player").value);

  const games = new Map();
  for (const s of state.shots) {
    if (!games.has(s.game_id)) games.set(s.game_id, s);
  }
  const gameOpts = [...games.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => [s.game_id, `${fmtDate(s.date)} ${s.home_away === "away" ? "at" : "vs"} ${s.opponent}`]);
  setOptions($("f-game"), [["", "All games"], ...gameOpts], $("f-game").value);
}

function currentFilters() {
  return {
    player: $("f-player").value,
    game: $("f-game").value,
    venue: $("f-venue").value,
    half: $("f-half").value,
    assist: $("f-assist").value,
  };
}

function applyFilters(shots, f) {
  return shots.filter((s) => {
    if (f.player && s.shooter_id !== f.player) return false;
    if (f.game && s.game_id !== f.game) return false;
    if (f.venue && s.home_away !== f.venue) return false;
    if (f.half === "ot" ? s.half <= 2 : f.half && s.half !== Number(f.half)) return false;
    if (f.assist === "assisted" && !(s.made && s.assister_id)) return false;
    if (f.assist === "unassisted" && !(s.made && !s.assister_id)) return false;
    return true;
  });
}

// ---------- color ----------
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function colorScale() {
  const interp = d3.piecewise(d3.interpolateLab, [cssVar("--div-low"), cssVar("--div-mid"), cssVar("--div-high")]);
  const sat = CONFIG.saturateAt;
  return (delta) => interp((Math.max(-sat, Math.min(sat, delta)) + sat) / (2 * sat));
}

function paintRamp(color) {
  const stops = [];
  for (let i = 0; i <= 10; i++) {
    const d = -CONFIG.saturateAt + (i / 10) * 2 * CONFIG.saturateAt;
    stops.push(`${color(d)} ${i * 10}%`);
  }
  $("ramp").style.background = `linear-gradient(to right, ${stops.join(",")})`;
}

// ---------- rendering ----------
let svg;
let hexLayer;
let dotLayer;
let zoneMap;
let heatMap;

function setupSvg() {
  svg = $("court");
  svg.setAttribute("viewBox", `${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`);
  svg.replaceChildren();
  const court = drawCourt(svg);
  // Zones sit on the floor, under the court lines; hexes and dots go on top.
  zoneMap = new ZoneMap(court, court.querySelector(".court-lines"));
  heatMap = new HeatMap(court, court.querySelector(".court-lines"));
  hexLayer = el("g", { class: "hexes" }, svg);
  dotLayer = el("g", { class: "dots" }, svg);
  svg.appendChild(zoneMap.labels);   // zone numbers stay readable above the dots

  const R = CONFIG.hexRadius;
  document.querySelector(".key-small").setAttribute("d", hexPath(R * 0.45));
  document.querySelector(".key-big").setAttribute("d", hexPath(R));
  document.querySelector(".key-muted").setAttribute("d", hexPath(R * 0.8));
  for (const k of document.querySelectorAll(".legend .key")) k.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`);
}

function renderFreshness() {
  const updated = new Date(state.meta.updated_at);
  const b = state.baseline;
  $("freshness").textContent =
    `Data updated ${updated.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}` +
    ` · Compared with: ${b.label}, ${b.games.toLocaleString()} games, ${b.fga.toLocaleString()} shots`;
}

function render() {
  const f = currentFilters();
  const shots = applyFilters(state.shots, f);
  state.selected = shots;
  hideTooltip(true);

  const color = colorScale();
  paintRamp(color);
  const short = state.baseline.short;
  $("legend-title").textContent = `Color: points per shot vs ${short}`;
  $("ramp-mid").textContent = short;
  $("th-base").textContent = `${short} FG%`;
  $("zone-legend-title").textContent = `FG% vs ${short} in each zone`;
  $("zone-legend-min").textContent = `Fewer than ${state.minFga} attempts`;
  renderFreshness();
  const zonesView = state.view === "zones";
  const heatView = state.view === "heat";
  const pos = playerPosition(f.player);
  $("samepos-wrap").hidden = !pos;
  $("samepos-label").textContent = `Same position (${pos || "–"})`;
  $("f-samepos").checked = state.samePos;
  $("heat-samepos-note").hidden = !(pos && state.samePos);
  $("legend").hidden = state.view !== "hex";
  $("legend-zones").hidden = !zonesView;
  $("legend-heat").hidden = !heatView;
  for (const b of document.querySelectorAll(".view-switch button")) {
    b.setAttribute("aria-checked", String(b.dataset.view === state.view));
  }

  // Title and subtitle
  const playerOpt = $("f-player").selectedOptions[0];
  $("chart-title").textContent = f.player ? playerOpt.textContent.replace(/ \(\d+\)$/, "") : "LSU, whole team";
  const made = shots.reduce((a, s) => a + (s.made ? 1 : 0), 0);
  const pts = shots.reduce((a, s) => a + s.pts, 0);
  $("chart-sub").textContent = shots.length
    ? `${shots.length} attempts · ${fmtPct(made / shots.length)} FG · ${fmtPps(pts / shots.length)} points per shot · ${seasonLabel(state.season)}`
    : seasonLabel(state.season);

  const table = zoneTable(shots, state.cells, state.minFga);

  // Zones
  zoneMap.show(zonesView && shots.length > 0);
  if (zonesView) zoneMap.update(table.rows);

  // Heat (recomputed only when the selected shots change)
  heatMap.show(heatView && shots.length > 0);
  if (heatView) {
    heatMap.update(shots, JSON.stringify([state.season, f]));
    renderHeatLegend();
  }

  // Hexes
  state.hexes = state.view === "hex" ? computeHexes(shots, state.cells) : [];
  const visible = state.hexes.filter((h) => h.cy <= 41.75);
  hexLayer.replaceChildren();
  for (const h of visible) {
    const node = el("path", {
      class: h.muted ? "hex muted" : "hex",
      d: hexPath(h.sizeRadius),
      transform: `translate(${h.cx.toFixed(3)},${h.cy.toFixed(3)})`,
    }, hexLayer);
    if (!h.muted) node.setAttribute("fill", color(h.delta));
    h.node = node;
  }

  // Dots
  const showDots = $("f-dots").checked;
  for (const k of document.querySelectorAll(".dots-key")) k.hidden = !showDots;
  dotLayer.replaceChildren();
  state.dots = [];
  if (showDots) {
    for (const s of shots) {
      if (s.x == null) continue;
      const { X, Y } = toCourt(s.x, s.y);
      if (Y > 41.75) continue;
      let node;
      if (s.made) {
        node = el("circle", { class: "dot-make", cx: X, cy: Y, r: 0.55 }, dotLayer);
      } else {
        const d = `M${X - 0.45},${Y - 0.45}L${X + 0.45},${Y + 0.45}M${X + 0.45},${Y - 0.45}L${X - 0.45},${Y + 0.45}`;
        el("path", { class: "dot-miss-ring", d }, dotLayer);
        node = el("path", { class: "dot-miss", d }, dotLayer);
      }
      state.dots.push({ X, Y, shot: s, node });
    }
  }

  $("empty").hidden = shots.length > 0;
  renderTable(table);
}

function renderHeatLegend() {
  const wrap = $("heat-steps");
  wrap.replaceChildren(...heatMap.legendSteps().map((s) => {
    const step = document.createElement("div");
    step.className = "heat-step";
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.style.background = `var(--heat-${s.band})`;
    const label = document.createElement("span");
    label.textContent = s.label;
    step.append(chip, label);
    return step;
  }));
}

function renderTable(t) {
  const body = $("zone-body");
  const cellsFor = (r, isTotal) => {
    const tr = document.createElement("tr");
    if (!isTotal && r.fga < state.minFga) tr.className = "thin";
    const name = document.createElement("td");
    name.className = "zone-name";
    if (!isTotal && r.rating !== "none") {
      const sw = document.createElement("span");
      sw.className = `swatch rate-${r.rating}`;
      sw.title = RATING_WORD[r.rating];
      name.appendChild(sw);
    }
    name.appendChild(document.createTextNode(r.label));
    tr.appendChild(name);
    for (const v of [`${r.fgm}/${r.fga}`, fmtPct1(r.fgPct), fmtPct1(r.baseFgPct), fmtPts(r.diff)]) {
      const td = document.createElement("td");
      td.className = "num";
      td.textContent = v;
      tr.appendChild(td);
    }
    return tr;
  };
  body.replaceChildren(...t.rows.map((r) => cellsFor(r, false)));
  $("zone-foot").replaceChildren(cellsFor(t.total, true));
}

// ---------- tooltip ----------
function svgPoint(evt) {
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

function findTarget(evt) {
  const p = svgPoint(evt);
  if ($("f-dots").checked && state.dots.length) {
    let best = null;
    let bestD = 1.6; // ft; hit area much larger than the mark
    for (const d of state.dots) {
      const dist = Math.hypot(d.X - p.x, d.Y - p.y);
      if (dist < bestD) { best = d; bestD = dist; }
    }
    if (best) return { kind: "dot", item: best };
  }
  if (state.view === "heat") {
    if (!state.selected.length || p.y < -5.25 || p.y > 41.75 || Math.abs(p.x) > 25) return null;
    return { kind: "heat", item: { X: p.x, Y: p.y, node: null, ...attemptsNear(state.selected, p.x, p.y, 3) } };
  }
  if (state.view === "zones") {
    if (!state.selected.length || p.y < -5.25 || p.y > 41.75 || Math.abs(p.x) > 25) return null;
    const id = zoneAt(p.x, p.y);
    const r = zoneMap.row(id);
    return r ? { kind: "zone", item: { row: r, node: zoneMap.path(id) } } : null;
  }
  const key = hexOf(p.x, p.y).key;
  const hex = state.hexes.find((h) => h.key === key);
  return hex ? { kind: "hex", item: hex } : null;
}

function row(label, value) {
  const r = document.createElement("div");
  r.className = "tt-row";
  const a = document.createElement("span");
  a.className = "tt-label";
  a.textContent = label;
  const b = document.createElement("span");
  b.textContent = value;
  r.append(a, b);
  return r;
}

function fillTooltip(target) {
  const tt = $("tooltip");
  tt.replaceChildren();
  const head = document.createElement("div");
  head.className = "tt-value";
  if (target.kind === "heat") {
    const h = target.item;
    head.textContent = `${h.attempts} attempt${h.attempts === 1 ? "" : "s"} within 3 ft`;
    tt.append(head, row("Made", `${h.made}`), row("Missed", `${h.attempts - h.made}`));
  } else if (target.kind === "zone") {
    const r = target.item.row;
    const short = state.baseline.short;
    head.textContent = r.label;
    const rating = r.rating === "none"
      ? (r.fga < state.minFga ? `Fewer than ${state.minFga} attempts` : "No baseline here")
      : RATING_WORD[r.rating];
    tt.append(
      head,
      row("Makes / attempts", `${r.fgm}/${r.fga}`),
      row("FG%", fmtPct1(r.fgPct)),
      row(`${short} FG%`, fmtPct1(r.baseFgPct)),
      row("Difference", r.diff == null ? "–" : `${fmtPts(r.diff)} pts`),
      row("Rating", rating),
    );
  } else if (target.kind === "hex") {
    const h = target.item;
    if (h.muted) {
      head.textContent = "Not enough shots to judge";
    } else {
      head.textContent = `${fmtDelta(h.delta)} points per shot vs ${state.baseline.short}`;
    }
    tt.append(
      head,
      row("Attempts here", `${h.made}/${h.count}`),
      row("Points per shot here", fmtPps(h.pps)),
      row("Smoothed, with nearby shots", fmtPps(h.ppsAdj)),
      row(`${state.baseline.short} points per shot`, fmtPps(h.secPps)),
    );
  } else {
    const s = target.item.shot;
    head.textContent = `${s.made ? "Make" : "Miss"} · ${s.pa === 3 ? "3PT" : "2PT"}`;
    const desc = document.createElement("div");
    desc.className = "tt-desc";
    desc.textContent = s.desc || "";
    tt.append(
      head,
      row(`${fmtDate(s.date)} ${s.home_away === "away" ? "at" : "vs"} ${s.opponent}`, `${halfLabel(s.half)} ${s.clock}`),
      desc,
    );
  }
}

let activeNode = null;
function setActive(node) {
  if (activeNode) activeNode.classList.remove("active");
  activeNode = node;
  if (node) node.classList.add("active");
}

function placeTooltip(evt) {
  const tt = $("tooltip");
  tt.hidden = false;
  const pad = 12;
  const { width, height } = tt.getBoundingClientRect();
  let x = evt.clientX + pad;
  let y = evt.clientY + pad;
  if (x + width > window.innerWidth - 8) x = evt.clientX - width - pad;
  if (y + height > window.innerHeight - 8) y = evt.clientY - height - pad;
  tt.style.left = `${Math.max(8, x)}px`;
  tt.style.top = `${Math.max(8, y)}px`;
}

function showTooltip(evt, target) {
  fillTooltip(target);
  setActive(target.item.node);
  placeTooltip(evt);
}

function hideTooltip(force) {
  if (state.pinned && !force) return;
  state.pinned = null;
  $("tooltip").hidden = true;
  setActive(null);
}

function wireTooltip() {
  svg.addEventListener("pointermove", (evt) => {
    if (evt.pointerType !== "mouse" || state.pinned) return;
    const t = findTarget(evt);
    if (t) showTooltip(evt, t);
    else hideTooltip();
  });
  svg.addEventListener("pointerleave", (evt) => {
    if (evt.pointerType === "mouse") hideTooltip();
  });
  svg.addEventListener("click", (evt) => {
    const t = findTarget(evt);
    if (!t) { hideTooltip(true); return; }
    state.pinned = t;
    showTooltip(evt, t);
    evt.stopPropagation();
  });
  document.addEventListener("click", (evt) => {
    if (!svg.contains(evt.target)) hideTooltip(true);
  });
  window.addEventListener("scroll", () => hideTooltip(true), { passive: true });
}

// ---------- boot ----------
async function main() {
  if (typeof d3 === "undefined") {
    showStatus("The chart library couldn't load. Check your connection and refresh the page.");
    return;
  }
  try {
    state.meta = await getJSON("data/meta.json");
  } catch {
    showStatus("Shot data is unavailable right now. Please try again later.");
    return;
  }
  const seasons = Object.keys(state.meta.seasons || {}).sort((a, b) => b - a);
  if (!seasons.length) {
    showStatus("No seasons have been loaded yet.");
    return;
  }
  setOptions($("f-season"), seasons.map((s) => [s, seasonLabel(s)]), state.meta.current_season);

  try {
    await loadSeason($("f-season").value);
  } catch {
    showStatus("Shot data is unavailable right now. Please try again later.");
    return;
  }

  const savedView = recall("view");
  state.view = ["hex", "zones", "heat"].includes(savedView) ? savedView : "hex";
  state.minFga = clampMin(recall("minFga") ?? CONFIG.minZoneFga);
  state.samePos = recall("samePos") === "1";
  $("f-min").value = String(state.minFga);

  $("status").hidden = true;
  $("content").hidden = false;
  setupSvg();
  wireTooltip();
  render();

  for (const id of ["f-game", "f-venue", "f-half", "f-assist", "f-dots"]) {
    $(id).addEventListener("change", render);
  }
  $("f-player").addEventListener("change", refresh);
  $("f-samepos").addEventListener("change", () => {
    state.samePos = $("f-samepos").checked;
    remember("samePos", state.samePos ? "1" : "0");
    refresh();
  });
  for (const b of document.querySelectorAll(".view-switch button")) {
    b.addEventListener("click", () => {
      state.view = b.dataset.view;
      remember("view", state.view);
      render();
    });
  }
  const applyMin = () => {
    const raw = $("f-min").value.trim();
    // A blank or non-numeric entry keeps the current minimum.
    const n = raw === "" || !Number.isFinite(Number(raw)) ? state.minFga : clampMin(raw);
    $("f-min").value = String(n);
    if (n !== state.minFga) {
      state.minFga = n;
      remember("minFga", String(n));
      render();
    }
  };
  $("f-min").addEventListener("change", applyMin);
  $("f-min").addEventListener("blur", applyMin);
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state.view === "zones") render(); }, 150);
  });
  $("f-baseline").addEventListener("change", () => {
    remember("baseline", $("f-baseline").value);
    refresh();
  });
  $("f-season").addEventListener("change", async () => {
    try {
      await loadSeason($("f-season").value);
      await refresh();
    } catch {
      showStatus("Shot data for that season is unavailable right now.");
    }
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
}

main();
