# Design

## Context

The motivation is in proposal.md (Why). The current setup:

- **Team registry:** `scripts/shotdata/teams.py` holds the two teams (LSU, ESPN id 99, college; Pelicans, id 3, NBA) and writes `data/teams.json` for the site.
- **Fetcher:** `scripts/fetch.py` runs one pass per league and writes `<root>/<season>/<team>/shots.json` and `possessions.json`.
- **Site:** `site/js/data.js` (`Selection.initTeam`) draws the team toggle and the team-named heading before any team data loads. `site/js/app.js` renders the chart title and subtitle for the selected player.

ESPN's stats endpoints (`site.api.espn.com`, `site.web.api.espn.com`) send no CORS header, so the browser can't call them; the data has to come from the nightly fetch. Images are not affected: `<img>` loads from `a.espncdn.com` without CORS.

Checked ESPN responses:

| Endpoint | Gives |
|---|---|
| `<league base>/teams/<id>` | `logos` (rel `default` and `dark`), `record.items[type=total].summary` ("6-14"), `standingSummary` ("12th in Western Conference Division", "1st in SEC") |
| `<league base>/teams/<id>/roster` | `athletes[]`: id, displayName, jersey, position.abbreviation, headshot.href (18 Pelicans, 14 LSU; all with headshots) |
| `site.web.api.espn.com/apis/common/v3/sports/basketball/<league>/athletes/<id>/overview` | `statistics.labels` [GP, MIN, FG%, 3P%, FT%, REB, AST, BLK, STL, PF, TO, PTS] and `splits[]`; the current season's row is named "Regular Season" (NBA) or "2026-27" (college) |

## Goals / Non-Goals

**Goals:**
- One nightly snapshot per team, labeled with its time, used by both pages.
- No failure in this new data can break or stop the shot data run, and missing data leaves the pages as they are today.

**Non-Goals:**
- Averages that follow the filters, a player card on Insights, and in-browser live data.
- Storing image files, and past-season records or averages (ESPN's endpoints only describe the current season).

## Decisions

### D1. Logo URLs live in the team registry

Both teams' logos are needed before any team data loads, since the toggle shows both. So each team's light and dark logo URLs go into the registry (`teams.py` -> `data/teams.json`):

```
lsu: logo  https://a.espncdn.com/i/teamlogos/ncaa/500/99.png
     logo_dark  .../ncaa/500-dark/99.png
nop: logo  https://a.espncdn.com/i/teamlogos/nba/500/no.png
     logo_dark  .../nba/500-dark/no.png
```

The nightly team snapshot also records the logo URLs ESPN reports. A test compares them with the registry, so a changed URL shows up as a test failure, not a broken image.

*Alternative:* read the logos from each team's `team.json`. Rejected, because the toggle would need both teams' snapshot files before it could draw.

### D2. Two profile files per team, current season only

```
<root>/<season>/<team>/team.json
  { "as_of": "...Z", "record": "6-14", "standing": "12th in the West",
    "logos": {"default": url, "dark": url}, "color": "0a2240" }

<root>/<season>/<team>/players.json
  { "as_of": "...Z", "season_label": "Regular Season",
    "players": { "<athlete id>": { "name", "jersey", "position", "headshot",
                 "averages": {"GP","MIN","PTS","REB","AST","FG%","3P%","FT%"} } } }
```

- **When they're written:** only for the current season (`default_season`). A `--season` backfill of a past season leaves profile files alone, because ESPN returns current-season numbers.
- **Who gets a record:** every player on the roster, plus anyone with shots in `shots.json` who has since left the roster. Those get averages but no roster fields; the card shows initials.
- **Stored values:** averages are kept as ESPN's strings ("25.2", "35.5") and shown as is.

### D3. Requests and failure handling

After a league's shot data is written:

1. `GET teams/<id>` and `GET teams/<id>/roster` (2 requests).
2. `GET .../athletes/<id>/overview` for each player from D2 (about 15-20).

That's about 40 requests a night across both teams, through the same rate-limited client.

Unlike shot data, profile data is a nice-to-have:
- A failed or oddly shaped team or roster response leaves that file unchanged and prints a warning. The run still succeeds.
- A failed player overview drops that player's averages, and the card shows "Season averages unavailable".
- The dry run lists these requests without making them.

### D4. Choosing the season row and shortening the standing

- **Season row:** take the split named "Regular Season". Otherwise take the one whose name equals the season label ("2026-27"). Otherwise there's no averages. Never take "Career".
- **Standing:** "Nth in Western Conference Division" becomes "Nth in the West", and "Eastern" becomes "the East". Any other text is kept (college "1st in SEC").

### D5. Site: heading, toggle and player card

- **Toggle:** each button gets a 20 px logo before its name. On narrow screens the names shorten to the team's short name ("LSU", "Pelicans").
- **Heading:** a 40 px logo before the `<h1>`. A `<picture>` with a `prefers-color-scheme: dark` source switches to the dark logo. The record line ("6-14 · 12th in the West") sits on the same row, right-aligned, and wraps under the heading on phones. If `team.json` is missing, there's no record line and nothing else changes.
- **Player card:** at the top of the chart card on the shot charts page, only when one player is selected.
  - Headshot through ESPN's resizer (`a.espncdn.com/combiner/i?img=<path>&w=160&h=116`, about 17 KB instead of about 200 KB).
  - Name, `#jersey` and position, then the averages row, labeled "ESPN season averages".
  - An image error or missing headshot falls back to an initials circle.
  - Hidden for "Whole team".
- **Loading:** `team.json` and `players.json` load with the team's other files. A load failure is caught and treated as missing.

## Risks / Trade-offs

- **[Risk] ESPN changes the overview response or the season-row names** → Mitigation: the D4 rules plus fixtures for both leagues. Unexpected shapes mean "no averages", not a failed run.
- **[Risk] Hotlinked images break or are blocked** → Mitigation: the initials fallback for headshots, and the team name stays next to every logo.
- **[Trade-off] Records are as of the nightly run, not live**, and are labeled with the update time.
- **[Trade-off] The nightly commit now changes every night during the season**, since records and averages change after each game. That's fine; the data commit already happens most nights.
- **[Note] Both logos are trademarks.** They're used on a personal, non-commercial fan site.

## Migration Plan

1. Ship the fetcher part and run it once (`python3 scripts/fetch.py`) to write both teams' profile files.
2. Ship the site part. It works with or without the files, so the order doesn't matter.
3. Rollback: revert the site commit. The profile files can stay.
