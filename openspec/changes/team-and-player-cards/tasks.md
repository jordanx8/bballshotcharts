# Tasks

## 1. Profile data from ESPN

- [x] 1.1 Save trimmed fixtures from real responses for both teams (team, roster, and two player overviews per league: one NBA "Regular Season" row and one college "2026-27" row) under `tests/fixtures/profile_*`; verify that they load in a pytest
- [x] 1.2 Add logo and dark-logo URLs to the team registry (D1) and regenerate `data/teams.json`; verify with a test that the registry logos equal the ones in the team fixtures
- [x] 1.3 Parse the team endpoint into record, standing (with the D4 West/East shortening), logos and color; verify with tests for "12th in Western Conference Division" -> "12th in the West", "1st in SEC" kept, and a response without a record
- [x] 1.4 Parse the roster and player overview (D2, D4): pick "Regular Season" or the season label, never "Career", and map GP, MIN, PTS, REB, AST, FG%, 3P%, FT%; verify with tests for both leagues and a career-only response that yields no averages
- [x] 1.5 Add the profile step to `fetch.py` for the current season only: team and roster, then an overview for each roster player and each shooter off the roster. Write `<team>/team.json` and `<team>/players.json`, and treat every failure as a warning that keeps the previous file (D3). Verify with fake-client tests: a full run writes both files; a failed roster keeps the old `players.json` and still writes shots; `--season` for a past season writes no profile files; `--dry-run` makes no profile requests
- [x] 1.6 Document the profile files, their requests and the warning behavior in the README; verify that they match a real run

## 2. Site: logos and record

- [x] 2.1 Load `team.json` and `players.json` with the team's data in `site/js/data.js`, treating a missing or bad file as none; verify with a node test of the loader's fallback
- [x] 2.2 Add logos to the team toggle, with short names at phone width (D5); verify in the preview at desktop and 375 px that both logos show and nothing scrolls sideways
- [x] 2.3 Add the heading logo (with the dark-mode version) and the "record · standing" line on both pages, left out when there's no record; verify in the preview for both teams in light and dark mode, and with `team.json` moved aside
- [x] 2.4 Update the README site description for logos and the record line; verify it matches the preview

## 3. Site: player card

- [x] 3.1 Add a pure function that builds the player card's content (name, jersey, position, resized headshot URL, ordered averages, initials) from a `players.json` entry; verify with node tests for a full entry, an entry with no headshot, and one with no averages
- [x] 3.2 Render the card at the top of the chart card when one player is selected, hidden for the whole team, with the initials fallback on image error; verify in the preview for a Pelicans and an LSU player, then for the whole team and with an away-games filter (averages unchanged)
- [x] 3.3 Update the README for the player card; verify it matches the preview

## 4. Rollout

- [x] 4.1 Run `python3 scripts/fetch.py` once to write both teams' profile files, then run `.venv/bin/pytest` and `node --test 'site/tests/*.test.js'`; verify that all tests pass and both pages show logos, records and player cards in `scripts/serve.py`
