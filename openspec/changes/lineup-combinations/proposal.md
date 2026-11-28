# Proposal

## Why

The lineups section only rates five-man units, and those samples are tiny: of 41 units used this season, 11 have 25+ possessions and only 2 have 100+. Smaller groups are far more reliable: 23 four-man groups, 40 three-man groups and 26 two-man pairs have 100+ possessions. They show which partnerships actually drive results; for example Dioubate, Dent and Ruzic are +61.7 per 100 over 282 possessions.

## What Changes

- The five-man table becomes a **lineups and combinations** table with a size switch: 5, 4, 3 or 2 players.
- For the chosen size, the table lists every group of that many LSU players who shared the floor. It shows possessions (offense/defense), ORtg, DRtg and net, sortable on every column, with Net high to low first.
- **Minimum possessions:** each size has its own default (25 for 5, 50 for 4, 100 for 3, 150 for 2) and its own remembered value. A note counts the groups hidden below the minimum.
- **Player filter:** a selected player limits the table to groups that include them.
- **Remembered:** the chosen size is saved in the browser. The page opens on 5, so it looks as it does today.
- **Unchanged:** the on/off table.
- **Out of scope:** a "vs team" adjusted-net column (a possible follow-up), and any pipeline or data change.

## Capabilities

### New Capabilities

None. `lsu-insights` is introduced by `shot-insights` and extended by `lsu-possessions`.

### Modified Capabilities
- `lsu-insights`: the lineups section rates groups of 2, 3, 4 or 5 players, with per-size minimums.

## Impact

- `site/js/possessions.js`: generalize `lineupTable` to any group size (its node tests are extended).
- `site/insights.html`, `site/js/insights.js`, `site/styles.css`: the size switch, the per-size minimum setting, labels and notes.
- No data, pipeline or workflow changes.
- Builds on `lsu-possessions` and the sortable tables, which are already on main.
