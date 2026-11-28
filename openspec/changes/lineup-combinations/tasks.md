# Tasks

## 1. Grouping

- [x] 1.1 Add `groupTable(rows, { size, minPoss, player })` to `site/js/possessions.js` (design D1) and make `lineupTable` call it with size 5. Verify the existing node tests pass, and add tests for: subset counts (one possession credits 5 four-man, 10 three-man and 10 two-man groups); a hand-computed 2-man ORtg/DRtg; the player filter; and spike numbers on a small set (a pair's possessions equal the possessions with both on the floor).

## 2. Page

- [x] 2.1 Add the 5 / 4 / 3 / 2 size switch (remembered as `insGroupSize`, default 5) to the lineups card. The title, subtitle and hidden-groups note follow the size. Verify in the browser that each size renders and that the size survives a reload.
- [x] 2.2 Give each size its own minimum (defaults 25/50/100/150, keys `insGroupMin.<size>`, size 5 seeded from `insLineupMin`), shown in the existing input. Verify in the browser the 150 default for pairs, and that a custom minimum for size 3 comes back after switching away and back.
- [x] 2.3 Start the table sorted by net (high to low) and keep the chosen sort across size and filter changes, through `tablesort.js`. Verify in the browser that sorting by possessions survives a switch from 4 to 3, and that a selected player limits every size to groups including them.
- [x] 2.4 Update `README.md` (lineups and combinations, per-size minimums). Verify the description matches the page.

## 3. Integration check

- [x] 3.1 Run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`, then check the lineups card at every size in light and dark mode at desktop and 375 px. Verify all tests pass, with no console errors and no page-level horizontal scroll.

## Workflow follow-up

- Possible later change: a "vs team" adjusted-net column (group net minus the team's overall net).
- Archive after `lsu-possessions`.
