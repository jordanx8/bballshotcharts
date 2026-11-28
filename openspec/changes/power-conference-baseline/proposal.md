# Proposal

## Why

The efficiency baseline is built only from the 16 SEC teams, so "above average" means above the SEC rather than above high-major college basketball as a whole. Expanding the baseline to the five power conferences (ACC, Big Ten, Big 12, SEC, Big East: 79 teams this season) makes comparisons more representative. Keeping an SEC-only option preserves the conference comparison.

## What Changes

- Build the baseline from shots by every team in the ACC, Big Ten, Big 12, SEC and Big East, in all their completed games. Opponents outside those conferences still don't count.
- Look up each season's conference membership from ESPN standings instead of a hardcoded SEC team list, so realignment is handled per season.
- Keep baseline totals per conference, and publish a combined "power conferences" baseline and an "SEC only" baseline.
- Add a "Compare with" dropdown to the page: Power conferences (default) or SEC only. It drives every comparison on the page.
- Name the selected baseline in tooltips, the zone table header and the freshness line, instead of hardcoding "SEC".
- **BREAKING** (data layout): `data/<season>/sec/cells.json` is replaced by `data/<season>/baseline/<id>.json`, and per-game files gain per-conference cell counts. Existing per-game files are reprocessed automatically.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `shot-data-ingest`: The baseline changes from SEC-only to per-conference totals across five power conferences, with membership looked up from the source each season.
- `shot-efficiency-chart`: Comparisons use the baseline chosen in a new "Compare with" dropdown instead of a fixed SEC baseline.

## Impact

- `scripts/fetch.py`, `scripts/shotdata/espn.py` and `scripts/shotdata/store.py`: membership lookup, per-conference cells, schema version on per-game files.
- `data/`: about 1,600 games per season instead of about 370, roughly 8–9 MB per season in the repo. The first backfill for 2026-27 is about 500 games so far, a few minutes at the current throttle.
- `site/js/app.js` and `site/index.html`: baseline dropdown, labels, and lazy loading of baseline files.
- One more ESPN endpoint (standings) is depended on. The nightly Action runs longer: about 80 schedule requests plus new games.
- Must land before `zone-efficiency-view`, which colors zones against the selected baseline.
