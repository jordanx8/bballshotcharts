import json

from conftest import ROOT
from shotdata.espn import parse_game, team_conferences
from shotdata.store import SeasonStore, game_payload, membership_hash
from shotdata.teams import LSU, PELICANS, TEAMS, registry, registry_json


def test_published_registry_matches_code():
    published = (ROOT / "data" / "teams.json").read_text()
    assert published == registry_json()
    reg = json.loads(published)
    assert reg["default"] == "lsu"
    assert set(reg["teams"]) == {"lsu", "nop"}
    assert reg["teams"]["nop"]["data"] == "data/nba" and reg["teams"]["lsu"]["data"] == "data"


def test_registry_has_exactly_two_teams_in_two_leagues():
    assert set(TEAMS) == {"lsu", "nop"}
    assert LSU.league.id == "ncaam" and PELICANS.league.id == "nba"
    assert registry()["leagues"]["nba"]["baselines"] == ["nba"]
    assert registry()["leagues"]["nba"]["period"] == "quarter"


def _nba_membership(load_fixture):
    teams = load_fixture("nba_teams.json")["sports"][0]["leagues"][0]["teams"]
    return {"NBA": sorted((t["team"]["id"] for t in teams), key=int)}


def test_nba_store_layout_and_meta(tmp_path, load_fixture, membership):
    # College data first, so we can check the NBA run leaves it alone.
    college = SeasonStore(tmp_path, 2027)
    college.write_outputs(college.build_outputs({}, {}, membership))
    college_meta = (tmp_path / "meta.json").read_text()

    nba_members = _nba_membership(load_fixture)
    store = SeasonStore(tmp_path, 2027, PELICANS)
    r = parse_game(load_fixture("nba_game_nop_lac.json"), team_conferences(nba_members), PELICANS.espn_id)
    mhash = membership_hash(nba_members)
    index = {r.game_id: {"id": r.game_id, "date": r.date, "team_ids": sorted(r.teams),
                         "processed": True, "reason": None, "season_type": 2}}
    store.write_outputs(store.build_outputs(index, {r.game_id: game_payload(r, mhash, [], PELICANS)},
                                            nba_members))

    root = tmp_path / "nba" / "2027"
    shots = json.loads((root / "nop" / "shots.json").read_text())["shots"]
    assert shots and len(shots) == len(r.lsu_shots)
    assert (root / "baseline" / "nba.json").exists()
    assert {p.name for p in (root / "baseline").iterdir()} == {"nba.json", "nba-g.json", "nba-f.json", "nba-c.json"}
    payload = json.loads((root / "games" / f"{r.game_id}.json").read_text())
    assert "nop_shots" in payload and "lsu_shots" not in payload

    meta = json.loads((tmp_path / "nba" / "meta.json").read_text())
    assert meta["current_season"] == "2027"
    season = meta["seasons"]["2027"]
    assert season["nop_fga"] == len(shots)
    assert list(season["baselines"]) == ["nba"]
    assert season["baselines"]["nba"]["short"] == "NBA avg"
    # The college meta.json is untouched, and no LSU folder appears under nba/.
    assert (tmp_path / "meta.json").read_text() == college_meta
    assert not (root / "lsu").exists()
