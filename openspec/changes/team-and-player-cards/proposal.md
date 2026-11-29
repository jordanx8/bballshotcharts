# Proposal

## Why

The site shows where and how well each team shoots, but nothing about who the team is or how its season is going, and a selected player is just a name in a dropdown. Team logos and the current record make the page recognizable at a glance. A headshot and season averages give context to a single player's shot chart. ESPN already provides all of this for both teams.

## What Changes

- **Team logos:** a small logo next to each name in the team toggle, and a larger logo beside the page heading on both pages. The dark-background version is used in dark mode.
- **Team record:** the selected team's overall record and standing on the heading line, e.g. "6-14 · 12th in the West" or "8-0 · 1st in SEC", as of the last data update.
- **Player card:** when one player is selected on the shot charts page, a card at the top of the chart shows their headshot, name, jersey number and position, and ESPN's season averages: GP, MIN, PTS, REB, AST, FG%, 3P% and FT%. A player without a headshot shows their initials.
- **Nightly data:** the nightly update also saves each team's logos, record and standing, and each of its players' headshot and season averages, from ESPN. That's about 40 more requests a night.
- If the team or player data is missing, the pages look as they do today.

Out of scope: averages that follow the filters, a player card on the Insights page, live (in-browser) records, and copying images into the repository.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `shot-data-ingest`: adds saving each team's record, standing and logos, and each player's headshot and ESPN season averages, during the nightly update.
- `team-selection`: the team toggle shows each team's logo, and the page heading shows the selected team's logo and its record and standing.
- `shot-efficiency-chart`: adds the player card shown when a single player is selected.

## Impact

- **Code:** `scripts/fetch.py`, `scripts/shotdata/` (a new parser for the team and player endpoints, and the store); `site/js/data.js`, `site/js/app.js`, `site/index.html`, `site/insights.html`, `site/styles.css`.
- **Data:** two small files per team and season: `<team>/team.json` and `<team>/players.json`.
- **External:** two more ESPN endpoints, the team endpoint (`.../teams/<id>`) and the player overview (`site.web.api.espn.com/apis/common/v3/.../athletes/<id>/overview`). Images load from ESPN's image servers (`a.espncdn.com`) in the viewer's browser.
- **Tests:** fixtures from real team and player responses for both leagues.
