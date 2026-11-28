// Click-to-sort for tables rendered from data. Sorting works on the rendered
// cells, so it survives re-renders: call applySort(table) after each render.

// Cell text -> sortable value: a number when the text is numeric, otherwise
// lowercase text; null for empty cells ("–" or blank), which always sort last.
//   "36.2%" -> 36.2   "+0.42" -> 0.42   "−5.1" -> -5.1   "147/146" -> 293 (total)
//   "14 · 42" -> 42 (assist matrix: makes · points, sorted by points)
export function cellValue(text) {
  const t = String(text ?? "").trim().replace(/−/g, "-");
  if (t === "" || t === "–" || t === "-") return null;
  const pair = t.match(/^(-?[\d.]+)\s*·\s*(-?[\d.]+)$/);
  if (pair) return Number(pair[2]);
  const slash = t.match(/^(-?[\d.]+)\s*\/\s*(-?[\d.]+)$/);
  if (slash) return Number(slash[1]) + Number(slash[2]);
  const num = t.replace(/[%,+]/g, "");
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(num)) return Number(num);
  return t.toLowerCase();
}

// Compare two values in the given direction; empty values always go last.
export function compareValues(a, b, dir) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === "number" && typeof b === "number") return dir * (a - b);
  return dir * String(a).localeCompare(String(b));
}

const state = new WeakMap();   // table -> {col, dir}

function headerCells(table) {
  const rows = table.tHead ? [...table.tHead.rows] : [];
  const cells = [];
  for (const row of rows) {
    for (const th of row.cells) {
      if (th.scope === "colgroup") continue;   // group labels aren't columns
      const col = th.dataset.col != null ? Number(th.dataset.col) : (rows.length === 1 ? th.cellIndex : null);
      if (col != null) cells.push([th, col]);
    }
  }
  return cells;
}

// Re-sort the body rows and refresh the header indicators. Rows marked
// .pinned (or .subset) stay at the bottom in their original order.
export function applySort(table) {
  const s = state.get(table);
  for (const [th, col] of headerCells(table)) {
    th.tabIndex = 0;
    th.classList.add("sort-th");
    th.setAttribute("aria-sort", s && s.col === col ? (s.dir > 0 ? "ascending" : "descending") : "none");
  }
  if (!s) return;
  for (const body of table.tBodies) {
    const rows = [...body.rows];
    const pinned = rows.filter((r) => r.classList.contains("pinned") || r.classList.contains("subset"));
    const sortable = rows.filter((r) => !pinned.includes(r))
      .map((r, i) => ({ r, i, v: cellValue(r.cells[s.col]?.textContent) }));
    sortable.sort((a, b) => compareValues(a.v, b.v, s.dir) || a.i - b.i);
    body.replaceChildren(...sortable.map((x) => x.r), ...pinned);
  }
}

// Wire a table once: clicking (or Enter/Space on) a header sorts by it.
// Numbers start high-to-low, text starts A-to-Z; a second click reverses.
export function makeSortable(table) {
  const choose = (th) => {
    const hit = headerCells(table).find(([cell]) => cell === th);
    if (!hit) return;
    const col = hit[1];
    const cur = state.get(table);
    let dir;
    if (cur && cur.col === col) {
      dir = -cur.dir;
    } else {
      const sample = [...table.tBodies].flatMap((b) => [...b.rows])
        .map((r) => cellValue(r.cells[col]?.textContent)).find((v) => v !== null);
      dir = typeof sample === "number" ? -1 : 1;
    }
    state.set(table, { col, dir });
    applySort(table);
  };
  table.addEventListener("click", (e) => {
    const th = e.target.closest("th");
    if (th && table.tHead && table.tHead.contains(th)) choose(th);
  });
  table.addEventListener("keydown", (e) => {
    const th = e.target.closest("th");
    if (th && table.tHead && table.tHead.contains(th) && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      choose(th);
    }
  });
  applySort(table);
}

// Set a table's sort (column, direction 1 or -1) unless the viewer already chose one.
export function setSort(table, col, dir) {
  if (!state.has(table)) state.set(table, { col, dir });
  applySort(table);
}
