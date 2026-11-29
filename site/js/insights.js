import { Selection, applyFilters, getJSON, recall, remember } from "./data.js";
import { qualityRows } from "./quality.js";
import { assistNetwork, topConnections } from "./assists.js";
import { contextTable, filterPossessions, groupTable, onOffTable, playTypeTable } from "./possessions.js";
import { applySort, makeSortable, setSort } from "./tablesort.js";

// Re-apply each table's chosen sort after its rows are re-rendered.
const resort = () => { for (const t of document.querySelectorAll("table.sortable")) applySort(t); };

const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const state = { meta: null, season: null, shots: [], baseline: null, cells: [], samePos: false };
let sel;
let qSort = { key: "added", dir: -1 };
let minFga = 20;
// Lineups and combinations: group size and a minimum per size (design D2).
const GROUP_MIN_DEFAULTS = { 5: 25, 4: 50, 3: 100, 2: 150 };
const GROUP_TITLES = { 5: "Five-man units", 4: "Four-man groups", 3: "Three-man groups", 2: "Two-man pairs" };
const GROUP_NOUN = { 5: ["unit", "units"], 4: ["group", "groups"], 3: ["group", "groups"], 2: ["pair", "pairs"] };
let groupSize = 5;
const groupMin = { ...GROUP_MIN_DEFAULTS };
const possCache = {};   // season -> possessions (or null when unavailable); the page reloads to switch team

const fmt2 = (v) => (v == null ? "–" : v.toFixed(2));
const fmtSigned2 = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`);
const fmtSigned1 = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);
const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);

function showStatus(msg) {
  $("status").textContent = msg;
  $("status").hidden = false;
  $("content").hidden = true;
  $("filters").hidden = true;
}

function svgEl(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

function cell(tr, text, cls) {
  const td = document.createElement("td");
  if (cls) td.className = cls;
  td.textContent = text;
  tr.appendChild(td);
  return td;
}

// ---------- tooltip ----------
let pinned = false;
function showTip(evt, lines) {
  const tt = $("tooltip");
  tt.replaceChildren(...lines.map(([label, value], i) => {
    const div = document.createElement("div");
    if (i === 0) {
      div.className = "tt-value";
      div.textContent = label;
    } else {
      div.className = "tt-row";
      const a = document.createElement("span");
      a.className = "tt-label";
      a.textContent = label;
      const b = document.createElement("span");
      b.textContent = value;
      div.append(a, b);
    }
    return div;
  }));
  tt.hidden = false;
  const { width, height } = tt.getBoundingClientRect();
  let x = evt.clientX + 12;
  let y = evt.clientY + 12;
  if (x + width > innerWidth - 8) x = evt.clientX - width - 12;
  if (y + height > innerHeight - 8) y = evt.clientY - height - 12;
  tt.style.left = `${Math.max(8, x)}px`;
  tt.style.top = `${Math.max(8, y)}px`;
}
function hideTip(force) {
  if (pinned && !force) return;
  pinned = false;
  $("tooltip").hidden = true;
}

// ---------- shot quality ----------
function playerTip(r, short) {
  return [
    [r.name, ""],
    ["Attempts", String(r.fga)],
    ["Points per shot", fmt2(r.pps)],
    [`Expected vs ${short}`, fmt2(r.xpps)],
    ["Shot making", fmtSigned2(r.making)],
    ["Points added", fmtSigned1(r.added)],
  ];
}

function renderScatter(rows, team, short) {
  const svg = $("q-scatter");
  // Draw at the real pixel width so text stays readable on phones.
  const W = Math.max(300, Math.round(svg.parentElement.clientWidth || 640));
  const H = W < 520 ? Math.round(W * 0.8) : 360;
  const m = { l: 48, r: 12, t: 16, b: 44 };
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const shown = rows.filter((r) => r.fga >= minFga);
  if (!shown.length) {
    svgEl("text", { x: W / 2, y: H / 2, class: "chart-empty", "text-anchor": "middle" }, svg).textContent =
      `No player has ${minFga}+ attempts in this selection.`;
    return;
  }
  const xs = shown.map((r) => r.xpps).concat(team.xpps ?? []);
  const ys = shown.map((r) => r.making).concat(0);
  const pad = (lo, hi, p) => [lo - (hi - lo || 0.1) * p, hi + (hi - lo || 0.1) * p];
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs), 0.15);
  const [y0, y1] = pad(Math.min(...ys), Math.max(...ys), 0.18);
  const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const Y = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const maxF = Math.max(...shown.map((r) => r.fga));
  const R = (f) => 4 + 10 * Math.sqrt(f / maxF);

  const axes = svgEl("g", { class: "axes" }, svg);
  for (let i = 0; i <= 4; i++) {
    const v = x0 + ((x1 - x0) * i) / 4;
    svgEl("text", { x: X(v), y: H - m.b + 16, "text-anchor": "middle", class: "tick" }, axes).textContent = v.toFixed(2);
    const w = y0 + ((y1 - y0) * i) / 4;
    svgEl("line", { x1: m.l, x2: W - m.r, y1: Y(w), y2: Y(w), class: "grid" }, axes);
    svgEl("text", { x: m.l - 6, y: Y(w) + 4, "text-anchor": "end", class: "tick" }, axes).textContent =
      `${w >= 0 ? "+" : "−"}${Math.abs(w).toFixed(2)}`;
  }
  svgEl("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", class: "axis-title" }, axes).textContent =
    `Shot quality: expected points per shot vs ${short}`;
  svgEl("text", { x: 14, y: (m.t + H - m.b) / 2, "text-anchor": "middle", class: "axis-title",
    transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, axes).textContent = "Shot making";

  svgEl("line", { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), class: "ref" }, svg);
  if (team.xpps != null) svgEl("line", { x1: X(team.xpps), x2: X(team.xpps), y1: m.t, y2: H - m.b, class: "ref" }, svg);
  const q = svgEl("g", { class: "quadrants" }, svg);
  svgEl("text", { x: W - m.r - 4, y: m.t + 12, "text-anchor": "end" }, q).textContent = "good shots, made them";
  svgEl("text", { x: m.l + 6, y: m.t + 12 }, q).textContent = "hard shots, made them";
  svgEl("text", { x: W - m.r - 4, y: H - m.b - 6, "text-anchor": "end" }, q).textContent = "good shots, missed them";
  svgEl("text", { x: m.l + 6, y: H - m.b - 6 }, q).textContent = "hard shots, missed them";

  // Label everyone when few players are plotted; otherwise the busiest five and the two biggest outliers.
  const labelled = new Set(shown.length <= 10 ? shown.map((r) => r.id)
    : [...shown].sort((a, b) => b.fga - a.fga).slice(0, 5).map((r) => r.id));
  if (shown.length > 10) {
    [...shown].sort((a, b) => Math.abs(b.making) - Math.abs(a.making)).slice(0, 2).forEach((r) => labelled.add(r.id));
  }
  const dots = svgEl("g", { class: "dots-layer" }, svg);
  const pts = [];
  for (const r of [...shown].sort((a, b) => b.fga - a.fga)) {
    const cx = X(r.xpps);
    const cy = Y(r.making);
    const c = svgEl("circle", { cx, cy, r: R(r.fga), class: "pt" }, dots);
    pts.push({ r, cx, cy, node: c });
    if (labelled.has(r.id)) {
      const last = r.name.split(" ").filter((w) => !/^(Jr\.|Sr\.|II|III|IV)$/.test(w)).pop();
      svgEl("text", { x: cx + R(r.fga) + 4, y: cy + 4, class: "pt-label" }, dots).textContent = last;
    }
  }
  const nearest = (evt) => {
    const p = svg.createSVGPoint();
    p.x = evt.clientX;
    p.y = evt.clientY;
    const loc = p.matrixTransform(svg.getScreenCTM().inverse());
    let best = null;
    let bd = 26;
    for (const d of pts) {
      const dist = Math.hypot(d.cx - loc.x, d.cy - loc.y);
      if (dist < bd) { best = d; bd = dist; }
    }
    return best;
  };
  const activate = (d) => pts.forEach((x) => x.node.classList.toggle("active", x === d));
  svg.onpointermove = (evt) => {
    if (evt.pointerType !== "mouse" || pinned) return;
    const d = nearest(evt);
    activate(d);
    if (d) showTip(evt, playerTip(d.r, short)); else hideTip();
  };
  svg.onpointerleave = () => { if (!pinned) { activate(null); hideTip(); } };
  svg.onclick = (evt) => {
    const d = nearest(evt);
    activate(d);
    if (!d) { hideTip(true); return; }
    pinned = true;
    showTip(evt, playerTip(d.r, short));
    evt.stopPropagation();
  };
}

function renderQualityTable(rows, team) {
  const body = $("q-table").tBodies[0];
  const sorted = [...rows].sort((a, b) => {
    const k = qSort.key;
    if (k === "name") return qSort.dir * a.name.localeCompare(b.name);
    return qSort.dir * ((a[k] ?? -Infinity) - (b[k] ?? -Infinity));
  });
  const line = (r, isTeam) => {
    const tr = document.createElement("tr");
    if (!isTeam && r.fga < minFga) tr.className = "thin";
    cell(tr, r.name, "name");
    cell(tr, String(r.fga), "num");
    cell(tr, fmt2(r.pps), "num");
    cell(tr, fmt2(r.xpps), "num");
    cell(tr, fmtSigned2(r.making), "num");
    cell(tr, fmtSigned1(r.added), "num");
    return tr;
  };
  body.replaceChildren(...sorted.map((r) => line(r, false)));
  $("q-table").tFoot.replaceChildren(line(team, true));
  for (const th of $("q-table").tHead.rows[0].cells) {
    th.setAttribute("aria-sort", th.dataset.key === qSort.key ? (qSort.dir > 0 ? "ascending" : "descending") : "none");
  }
}

function renderQuality(shots) {
  const short = state.baseline.short;
  const { players, team } = qualityRows(shots, state.cells, undefined, state.team.short);
  $("q-sub").textContent = `${team.fga} attempts · ${fmt2(team.pps)} points per shot, ${fmt2(team.xpps)} expected vs ${short} · ${fmtSigned1(team.added)} points added`;
  $("q-table").tHead.rows[0].cells[3].textContent = `Expected (${short})`;
  renderScatter(players, team, short);
  renderQualityTable(players, team);
  const below = players.filter((r) => r.fga < minFga).length;
  $("q-note").textContent = below
    ? `${below} player${below === 1 ? "" : "s"} with fewer than ${minFga} attempts ${below === 1 ? "is" : "are"} greyed and left off the chart.`
    : "";
}

// ---------- assists ----------
function renderAssists(allMakesShots, playerId, assistFilterOn) {
  const net = assistNetwork(allMakesShots);
  $("a-filter-note").hidden = !assistFilterOn;
  const total = net.pairs.reduce((a, p) => a + p.makes, 0);
  const made = net.scorers.reduce((a, s) => a + s.makes, 0);
  $("a-sub").textContent = `${total} assisted makes of ${made} made field goals (${pct(made ? total / made : null)})`;

  const top = topConnections(net, playerId);
  $("a-top").replaceChildren(...top.map((p) => {
    const li = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = `${net.names.get(p.passer)} → ${net.names.get(p.scorer)}`;
    const val = document.createElement("span");
    val.className = "val";
    val.textContent = `${p.makes} makes · ${p.pts} pts`;
    li.append(who, val);
    return li;
  }));
  if (!top.length) {
    const li = document.createElement("li");
    li.textContent = "No assisted makes in this selection.";
    $("a-top").replaceChildren(li);
  }

  // Matrix: passers (rows) by scorers (columns), shaded by points.
  const passers = net.passers;
  const scorers = net.scorers.filter((s) => s.assisted > 0);
  const maxPts = Math.max(1, ...net.pairs.map((p) => p.pts));
  const table = $("a-matrix");
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  const corner = document.createElement("th");
  corner.textContent = "Passer ↓ / Scorer →";
  hr.appendChild(corner);
  for (const s of scorers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.className = "num";
    th.textContent = s.name.split(" ").filter((w) => !/^(Jr\.|Sr\.|II|III|IV)$/.test(w)).pop();
    th.title = s.name;
    if (s.id === playerId) th.classList.add("hl");
    hr.appendChild(th);
  }
  thead.appendChild(hr);
  const tbody = document.createElement("tbody");
  for (const p of passers) {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = p.name;
    if (p.id === playerId) tr.classList.add("hl");
    tr.appendChild(th);
    for (const s of scorers) {
      const c = net.cell(p.id, s.id);
      const td = cell(tr, c ? `${c.makes} · ${c.pts}` : "", "num mcell");
      if (c) {
        const share = c.pts / maxPts;
        td.style.setProperty("--fill", `${Math.round(12 + share * 78)}%`);
        if (share > 0.55) td.classList.add("strong");
        td.title = `${p.name} → ${s.name}: ${c.makes} assisted makes, ${c.pts} points`;
      }
      if (s.id === playerId) td.classList.add("hl");
    }
    tbody.appendChild(tr);
  }
  table.replaceChildren(thead, tbody);

  // By player: assists and points created as a passer, assisted share as a scorer.
  const ids = new Set([...net.passers.map((p) => p.id), ...net.scorers.map((s) => s.id)]);
  const rows = [...ids].map((id) => {
    const p = net.passers.find((x) => x.id === id) || { assists: 0, pts: 0 };
    const s = net.scorers.find((x) => x.id === id) || { makes: 0, share: null };
    return { id, name: net.names.get(id), assists: p.assists, pts: p.pts, makes: s.makes, share: s.share };
  }).sort((a, b) => b.pts - a.pts || b.makes - a.makes);
  $("a-players").tBodies[0].replaceChildren(...rows.map((r) => {
    const tr = document.createElement("tr");
    if (r.id === playerId) tr.classList.add("hl");
    cell(tr, r.name, "name");
    cell(tr, String(r.assists), "num");
    cell(tr, String(r.pts), "num");
    cell(tr, String(r.makes), "num");
    cell(tr, pct(r.share), "num");
    return tr;
  }));
}

// ---------- possessions: context, play type, lineups ----------
const fmtRtg = (v) => (v == null ? "–" : v.toFixed(1));
const fmtNet = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);

function playerNames() {
  const names = new Map();
  for (const s of state.shots) {
    if (s.shooter_id) names.set(s.shooter_id, s.shooter);
    if (s.assister_id) names.set(s.assister_id, s.assister);
  }
  return names;
}

const lastName = (n) => String(n || "?").split(" ").filter((w) => !/^(Jr\.|Sr\.|II|III|IV)$/.test(w)).pop();

async function loadPossessions(season) {
  if (!(season in possCache)) {
    try {
      possCache[season] = (await getJSON(`${state.team.data}/${season}/${state.team.id}/possessions.json`)).possessions;
    } catch {
      possCache[season] = null;
    }
  }
  return possCache[season];
}

function renderContext(rows, shots, f, names) {
  const t = contextTable(rows, state.team.league.period);
  const who = f.player ? ` with ${names.get(f.player) || "this player"} on the floor` : "";
  $("p-sub").textContent = `${t.total.poss} ${state.team.short} possessions${who} · ${fmt2(t.total.ppp)} points per possession`;
  const line = (label, r, cls) => {
    const tr = document.createElement("tr");
    if (cls) tr.className = cls;
    cell(tr, label, "name");
    cell(tr, String(r.poss), "num");
    cell(tr, pct(r.share), "num");
    cell(tr, fmt2(r.ppp), "num");
    cell(tr, pct(r.tovRate), "num");
    return tr;
  };
  const sc = t.secondChance;
  const scRow = line(`With an offensive rebound (included above; ${sc.secondChancePts} second-chance pts)`, sc, "subset");
  $("p-context").tBodies[0].replaceChildren(...t.rows.map((r) => line(r.label, r)), scRow);
  $("p-context").tFoot.replaceChildren(line("All possessions", t.total));

  const types = playTypeTable(shots, 10, state.team.league.id);
  $("p-types").tBodies[0].replaceChildren(...types.map((r) => {
    const tr = document.createElement("tr");
    if (r.thin) tr.className = "thin";
    cell(tr, r.type, "name");
    cell(tr, String(r.fga), "num");
    cell(tr, pct(r.share), "num");
    cell(tr, pct(r.fgPct), "num");
    cell(tr, fmt2(r.pps), "num");
    return tr;
  }));
}

function renderLineups(rows, f, names) {
  $("l-filter-note").hidden = !f.assist;
  const size = groupSize;
  const minPoss = groupMin[size];
  const [one, many] = GROUP_NOUN[size];
  const units = groupTable(rows, { size, minPoss, player: f.player });
  const all = groupTable(rows, { size, minPoss: 1, player: f.player });
  const lsuPoss = rows.filter((p) => p.team !== "OPP").length;
  $("l-units-title").textContent = GROUP_TITLES[size];
  $("l-units-player-th").textContent = size === 5 ? "Lineup" : "Players";
  $("l-min").value = String(minPoss);
  for (const b of $("l-size").querySelectorAll("button")) b.setAttribute("aria-checked", String(Number(b.dataset.size) === size));
  $("l-sub").textContent = `${all.length} ${size === 5 ? "five-man units" : GROUP_TITLES[size].toLowerCase()} used${f.player ? ` with ${names.get(f.player) || "this player"}` : ""} · ${lsuPoss} ${state.team.short} and ${rows.length - lsuPoss} opponent possessions`;
  $("l-units").tBodies[0].replaceChildren(...units.map((u) => {
    const tr = document.createElement("tr");
    const td = cell(tr, u.players.map((id) => lastName(names.get(id) || id)).join(", "), "name lineup");
    td.title = u.players.map((id) => names.get(id) || id).join(", ");
    cell(tr, `${u.offPoss}/${u.defPoss}`, "num");
    cell(tr, fmtRtg(u.ortg), "num");
    cell(tr, fmtRtg(u.drtg), "num");
    cell(tr, fmtNet(u.net), "num");
    return tr;
  }));
  const hidden = all.length - units.length;
  $("l-units-note").textContent = units.length
    ? (hidden ? `${hidden} ${hidden === 1 ? one : many} with fewer than ${minPoss} possessions not shown.` : "")
    : `No ${one} has ${minPoss}+ possessions in this selection.`;

  const onoff = onOffTable(rows).filter((r) => r.on.offPoss + r.on.defPoss > 0);
  $("l-onoff").tBodies[0].replaceChildren(...onoff.map((r) => {
    const tr = document.createElement("tr");
    if (r.id === f.player) tr.classList.add("hl");
    cell(tr, names.get(r.id) || r.id, "name");
    cell(tr, String(r.on.offPoss + r.on.defPoss), "num");
    cell(tr, fmtNet(r.on.net), "num");
    cell(tr, String(r.off.offPoss + r.off.defPoss), "num");
    cell(tr, fmtNet(r.off.net), "num");
    cell(tr, r.on.net != null && r.off.net != null ? fmtNet(r.on.net - r.off.net) : "–", "num");
    return tr;
  }));
}

async function renderPossessions(f, shots) {
  const season = state.season;
  const rows = await loadPossessions(season);
  if (season !== state.season) return;   // a newer render is in charge
  const names = playerNames();
  const missing = !rows;
  for (const id of ["p-context", "p-types", "l-units", "l-onoff"]) $(id).closest(".table-scroll").hidden = missing;
  if (missing) {
    $("p-sub").textContent = "Possession data isn't available for this season yet.";
    $("l-sub").textContent = "Possession data isn't available for this season yet.";
    return;
  }
  renderContext(filterPossessions(rows, f), shots, f, names);
  renderLineups(filterPossessions(rows, { ...f, player: "" }), f, names);
  resort();
}

// ---------- page ----------
function render() {
  hideTip(true);
  $("freshness").textContent = sel.freshness();
  const f = sel.filters();
  renderQuality(applyFilters(state.shots, f));
  // The network spans every player (the selected one is highlighted) and every made shot.
  renderAssists(applyFilters(state.shots, { ...f, player: "", assist: "" }), f.player, Boolean(f.assist));
  renderPossessions(f, applyFilters(state.shots, f));
  resort();
}

async function main() {
  sel = new Selection(state, { container: $("filters"), onChange: render, onError: showStatus, page: "Insights" });
  try {
    await sel.init();
  } catch {
    showStatus(sel.team ? `${sel.team.name} data is unavailable right now. Please try again later, or switch team above.`
      : "Shot data is unavailable right now. Please try again later.");
    return;
  }
  const saved = Number(recall("insMin"));
  minFga = Number.isFinite(saved) && saved >= 1 ? Math.min(200, Math.round(saved)) : 20;
  $("q-min").value = String(minFga);
  $("q-min").addEventListener("change", () => {
    const n = Math.round(Number($("q-min").value));
    if (!Number.isFinite(n) || $("q-min").value.trim() === "") { $("q-min").value = String(minFga); return; }
    minFga = Math.min(200, Math.max(1, n));
    $("q-min").value = String(minFga);
    remember("insMin", String(minFga));
    render();
  });
  // Group size and per-size minimums; size 5 is seeded from the older lineup setting.
  const savedSize = Number(recall("insGroupSize"));
  groupSize = [2, 3, 4, 5].includes(savedSize) ? savedSize : 5;
  for (const size of [5, 4, 3, 2]) {
    const saved = Number(recall(`insGroupMin.${size}`) ?? (size === 5 ? recall("insLineupMin") : null));
    if (Number.isFinite(saved) && saved >= 1) groupMin[size] = Math.min(2000, Math.round(saved));
  }
  $("l-min").value = String(groupMin[groupSize]);
  $("l-min").addEventListener("change", () => {
    const n = Math.round(Number($("l-min").value));
    if (!Number.isFinite(n) || $("l-min").value.trim() === "") { $("l-min").value = String(groupMin[groupSize]); return; }
    groupMin[groupSize] = Math.min(2000, Math.max(1, n));
    remember(`insGroupMin.${groupSize}`, String(groupMin[groupSize]));
    render();
  });
  for (const b of $("l-size").querySelectorAll("button")) {
    b.addEventListener("click", () => {
      groupSize = Number(b.dataset.size);
      remember("insGroupSize", String(groupSize));
      render();
    });
  }
  for (const th of $("q-table").tHead.rows[0].cells) {
    th.tabIndex = 0;
    const sortBy = () => {
      const k = th.dataset.key;
      qSort = { key: k, dir: qSort.key === k ? -qSort.dir : (k === "name" ? 1 : -1) };
      render();
    };
    th.addEventListener("click", sortBy);
    th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sortBy(); } });
  }
  document.addEventListener("click", (evt) => { if (!$("q-scatter").contains(evt.target)) hideTip(true); });
  window.addEventListener("scroll", () => hideTip(true), { passive: true });
  let resizeTimer;
  let lastWidth = $("q-scatter").parentElement.clientWidth;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = $("q-scatter").parentElement.clientWidth;
      if (w !== lastWidth) { lastWidth = w; render(); }
    }, 150);
  });

  for (const t of document.querySelectorAll("table.sortable")) makeSortable(t);
  setSort($("l-units"), 4, -1);   // lineups and combinations start by net, high to low

  $("status").hidden = true;
  $("content").hidden = false;
  sel.changed();
}

main();
