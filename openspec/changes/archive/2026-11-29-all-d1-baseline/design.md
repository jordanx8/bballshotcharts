# Design

## Context

See proposal.md for motivation. Current state:
- **Membership:** `BASELINE_CONFERENCES = {ACC: 2, BE: 4, B10: 7, B12: 8, SEC: 23}`. Each run fetches those five standings pages, writes `conferences.json`, and computes a membership hash. Per-game files record the hash, and a changed hash re-fetches every game.
- **Per-game files** (schema 4): `cells[conf][pos]`, `fga[conf][pos]`, `excluded[conf][pos]` for teams in the baseline conferences.
- **Published baselines:** `power` (five conferences) and `sec`, each also in G/F/C versions. `meta.json` lists them, and the page builds the "Compare with" menu from that list, with `power` first.
- **Spike (Nov 28, 2026):** `standings?group=50&season=2027` returns `children`, one per Division I conference (32), each with `id`, `abbreviation` and `standings.entries[].team`: 365 teams in all, including the five power conferences under their usual group ids. A random sample of about 290 D1 games earlier this season had 99.8% of shots with valid coordinates.

## Goals / Non-Goals

**Goals:**
- One membership request covers all of D1. The power and SEC baselines keep the same totals.
- Power conferences stays the page's default.
- Run time stays well inside a GitHub Actions job, even for a full-season backfill.

**Non-Goals:**
- A menu option for each conference.
- Pruning or compressing per-game files. That's noted as a risk and left for later if the repo grows uncomfortably.
- Division II or other non-D1 teams.

## Decisions

### D1. Membership from the Division I standings in one request
- **Lookup:** fetch `standings?group=50&season=YYYY` and read every child conference's teams.
- **Conference keys:** the five power conferences keep their existing keys (ACC, BE, B10, B12, SEC), matched by group id. Every other conference is keyed by its ESPN abbreviation, uppercased (for example `MWEST` or `ATL10`).
- **Fail loudly:** the run stops without writing anything if the response is malformed, if any of the five power conferences is missing or empty, or if fewer than 300 teams are listed. Silently dropping conferences would skew every baseline.

`conferences.json` keeps its shape, with more entries. Because the hash covers every conference's team list, the first run after this change re-fetches each stored game once to split it under the new membership.

*Alternatives:*
- Five per-conference requests plus 27 more. That's 32 requests where one does.
- The `teams?limit=1000` list. It gives 365 teams but no conference for each.

### D2. Baselines
`BASELINES` gains `d1`: label "All Division I", short label "D1 avg", summing every conference in that season's membership. The `power` and `sec` definitions are unchanged.

Position versions (`d1-g`, `d1-f` and `d1-c`) come from the existing per-position logic. `meta.json` lists `d1` with its sizes and positions, and the page's menu reads that list.

### D3. Menu order and default
The page puts `power` first and default, as today. The other ids sort alphabetically, so the menu reads Power conferences, All Division I, SEC only.

A viewer who saved a choice in browser storage keeps it. A new viewer gets Power conferences.

### D4. Run time and politeness
- **Schedules:** about 365 requests per run, about 2 minutes at the existing 3-per-second throttle.
- **Games:** the first backfill fetches every completed D1 game, about 1,700 now, which is about 10 minutes. A full season is about 5,500 games and about 30 minutes, within Actions' 6-hour job limit.
- **Nightly:** about 2 minutes of schedules plus that day's games, typically 30–150.
- **Unchanged:** retry with backoff, the 3-day re-fetch window, and the fail-loud format checks.

### D5. Verification
For the same games, the power and SEC baselines (all positions and per position) must have the same cells as before this change. The run summary prints each baseline's games, shots and excluded attempts, so coverage problems at low-major arenas show up immediately.

## Risks / Trade-offs

- [The repo grows by about 25–35 MB per season of per-game files] → Acceptable for now. GitHub handles it, and per-game files are needed for idempotent rebuilds. A later change could prune old seasons' per-game files once the season ends.
- [ESPN rate-limits about 2,000 requests in one run] → The existing throttle and backoff apply. A failed game is retried on the next run, not fatal.
- [Missing coordinates at small arenas] → Counted as excluded and reported per baseline. The spike sample was 99.8% valid.
- [Some D1 games lack play-by-play entirely] → Already handled: the game is marked unprocessed with a reason and retried.

## Migration Plan

1. Ship the code, run the backfill locally, and commit the data.
2. Verify that the power and SEC baselines are unchanged, that the D1 totals are sensible, and that LSU's box scores still match.

Rollback: revert the commit.
