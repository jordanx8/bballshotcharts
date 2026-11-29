# Design

## Context

See proposal.md for motivation.

- **Data:** `lsu/possessions.json` has every possession in LSU games (team LSU or OPP), each with the five LSU players on the floor (`lineup`).
- **`lineupTable(rows, {minPoss, player})`** in `site/js/possessions.js` groups possessions by the full five-player lineup. It counts offensive (LSU) and defensive (OPP) possessions and points, and computes ORtg, DRtg and net per 100 possessions.
- **Insights page today:** a "Five-man units" table with a "Min. possessions (lineups)" setting (default 25, browser storage key `insLineupMin`). Every Insights table is sortable through `tablesort.js`, which re-applies the chosen sort after each render.
- **Spike (2026-27, 614 LSU possessions, 14 players):**

  | Size | Groups used | 25+ poss | 100+ poss | Best net |
  |---|---|---|---|---|
  | 5 | 41 | 11 | 2 | +66.4 over 154 poss |
  | 4 | 105 | 46 | 23 | +71.4 over 177 |
  | 3 | 112 | 60 | 40 | +61.7 over 282 |
  | 2 | 59 | 37 | 26 | +50.6 over 560 |

## Goals / Non-Goals

**Goals:**
- One table that answers "which groups of N work best" for N = 2 to 5.
- Defaults that keep every size readable: a few dozen rows at most, with samples worth trusting.
- No change to the 5-man results people see today.

**Non-Goals:**
- Adjusting for the team's overall level ("vs team" net), or for opponent strength.
- Groups larger than five or smaller than two.
- Opponent lineups.

## Decisions

### D1. Generalize the grouping to any size
`groupTable(rows, { size, minPoss, player })`:
- Each possession whose lineup has exactly five players contributes to every `size`-subset of that lineup: 1 subset for 5, 5 for 4, 10 for 3 and 10 for 2. Subsets come from the lineup sorted by id, so each group has one stable key.
- Per group: offensive and defensive possessions and points, `ortg`, `drtg` and `net`, as `lineupTable` computes them today.
- Results are filtered to `poss >= minPoss` and, when `player` is set, to groups that include that player.

`lineupTable` stays as `groupTable(..., { size: 5 })`, so the existing tests and behavior are unchanged. Cost is trivial: about 1,200 possessions × 10 subsets.

*Alternative:* store combinations in the pipeline. That's unnecessary because the page computes them instantly, and it would add more data files.

### D2. Per-size minimum possessions
Defaults are `{5: 25, 4: 50, 3: 100, 2: 150}`, chosen so each size shows roughly 10–30 groups this season. Each size's value is remembered separately: storage key `insGroupMin.<size>`. The existing `insLineupMin` value seeds size 5, so anyone who changed it keeps their setting.

The input shows the current size's value. Switching sizes swaps in that size's remembered value or its default.

### D3. Size switch
- **Control:** a segmented control labelled 5 / 4 / 3 / 2, like the chart page's Hex | Zones | Heat switch. It's keyboard accessible, with `aria-checked` on the selected size.
- **Remembered:** the size is saved in browser storage (`insGroupSize`), defaulting to 5. It isn't part of the page address (it's a view setting, like min attempts).
- **Labels follow the size:**
  - table title: "Five-man units", "Four-man groups", "Three-man groups" or "Two-man pairs";
  - subtitle count: "N groups used";
  - hidden-groups note, which names the minimum.
- **Columns:** unchanged. "Players" holds last names, with full names on hover.

### D4. Sorting and the player filter
The table keeps `class="sortable"`, so `tablesort.js` handles every column, and the chosen sort survives size and filter changes because it's re-applied after each render. The initial order is by net, high to low. A selected player limits the groups to those including them, as today.

## Risks / Trade-offs

- [Groups overlap: a strong player inflates every group they're in] → Expected, and the player filter answers "who pairs best with X". The "vs team" column is noted as a follow-up.
- [Defaults tuned on one month of data may show too few or too many rows later] → Each size's minimum is adjustable and remembered; the defaults live in one constant.
- [2-man pairs between rarely used players look extreme] → The 150-possession default hides them; lowering the minimum reveals them on purpose.

## Open Questions

- Whether to add the "vs team" adjusted net later (separate change).
