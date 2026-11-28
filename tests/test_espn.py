import copy

import pytest

from conftest import KANSAS, OPPONENT, conf_cells, conf_fga, relabel_team
from shotdata.espn import (
    LSU_ID,
    SourceFormatError,
    parse_game,
    parse_schedule,
    parse_standings,
    valid_coordinate,
)


def test_parses_lsu_field_goal_attempts(load_fixture, team_conf):
    summary = load_fixture("lsu_game_small.json")
    result = parse_game(summary, team_conf)
    raw_lsu_fga = [p for p in summary["plays"]
                   if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3)
                   and p["team"]["id"] == LSU_ID]
    assert len(result.lsu_shots) == len(raw_lsu_fga) > 0
    shot = result.lsu_shots[0]
    for key in ("game_id", "date", "opponent", "home_away", "half", "clock",
                "shooter_id", "shooter", "assister", "x", "y", "pa", "made", "pts",
                "shot_type", "desc"):
        assert key in shot
    assert result.game_id == "401921808"
    assert result.date == "2026-11-03"  # 01:00Z tip is the previous evening in Baton Rouge
    assert shot["opponent"] == "NOLA"
    assert shot["home_away"] == "home"


def test_free_throws_excluded(load_fixture, team_conf):
    summary = load_fixture("lsu_game_small.json")
    assert any(p.get("pointsAttempted") == 1 and p["team"]["id"] == LSU_ID
               for p in summary["plays"])
    result = parse_game(summary, team_conf)
    assert all(s["pa"] in (2, 3) for s in result.lsu_shots)
    assert not any("free throw" in (s["desc"] or "").lower() for s in result.lsu_shots)


def test_assisted_make_names_assister(load_fixture, team_conf):
    result = parse_game(load_fixture("lsu_game_small.json"), team_conf)
    assisted = [s for s in result.lsu_shots if s["assister"]]
    assert assisted
    for s in assisted:
        assert s["made"]
        assert s["assister"] in s["desc"]
        assert s["shooter"] in s["desc"]


def test_result_and_points_from_source_fields(load_fixture, team_conf):
    result = parse_game(load_fixture("lsu_game_shots.json"), team_conf)
    for s in result.lsu_shots:
        assert s["pts"] == (s["pa"] if s["made"] else 0)
        is_three_text = "three point" in s["desc"]
        assert (s["pa"] == 3) == is_three_text


def fga_by_team(summary):
    out = {}
    for p in summary["plays"]:
        if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3):
            out[p["team"]["id"]] = out.get(p["team"]["id"], 0) + 1
    return out


def test_non_power_opponent_ignored(load_fixture, team_conf):
    summary = load_fixture("lsu_game_small.json")
    counts = fga_by_team(summary)
    assert counts.get(OPPONENT), "fixture should include opponent shots"
    result = parse_game(summary, team_conf)
    assert set(result.fga) == {"SEC"} and conf_fga(result.fga, "SEC") == counts[LSU_ID]
    assert sum(c[0] for c in conf_cells(result.cells, "SEC").values()) == counts[LSU_ID]


def test_cross_conference_game_splits_by_conference(load_fixture, team_conf):
    summary = relabel_team(load_fixture("lsu_game_shots.json"), OPPONENT, KANSAS)
    # lsu_game_shots only keeps LSU plays; use the small fixture for both sides.
    small = relabel_team(load_fixture("lsu_game_small.json"), OPPONENT, KANSAS)
    counts = fga_by_team(small)
    result = parse_game(small, team_conf)
    assert set(result.fga) == {"SEC", "B12"}
    assert conf_fga(result.fga, "SEC") == counts[LSU_ID] and conf_fga(result.fga, "B12") == counts[KANSAS]
    assert sum(c[0] for c in conf_cells(result.cells, "B12").values()) == counts[KANSAS]
    assert all(s["opponent"] == "KU" for s in result.lsu_shots)
    assert conf_fga(parse_game(summary, team_conf).fga, "SEC") > 0


def test_missing_and_sentinel_coordinates_excluded(load_fixture, team_conf):
    result = parse_game(load_fixture("game_missing_coords.json"), team_conf)
    assert conf_fga(result.excluded, "SEC") == 2
    assert sum(c[0] for c in conf_cells(result.cells, "SEC").values()) == conf_fga(result.fga, "SEC") - 2
    no_coord = [s for s in result.lsu_shots if s["x"] is None]
    assert len(no_coord) == 2  # still recorded as LSU attempts, just without a location


@pytest.mark.parametrize("coord,ok", [
    ({"x": 25, "y": 0}, True),
    ({"x": 48, "y": -3}, True),     # deep corner, still in front of the baseline
    ({"x": 0, "y": 30}, True),
    ({"x": -214748340, "y": -214748365}, False),
    ({"x": 51, "y": 10}, False),
    ({"x": 10, "y": -6}, False),
    (None, False),
    ({"x": "a", "y": 1}, False),
])
def test_valid_coordinate(coord, ok):
    assert valid_coordinate(coord) is ok


def test_no_plays_game(load_fixture, team_conf):
    result = parse_game(load_fixture("game_no_plays.json"), team_conf)
    assert result.has_plays is False
    assert result.lsu_shots == [] and result.cells == {} and result.fga == {}


def test_missing_required_field_names_it(load_fixture, team_conf):
    summary = copy.deepcopy(load_fixture("lsu_game_small.json"))
    for p in summary["plays"]:
        if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3):
            del p["scoringPlay"]
            break
    with pytest.raises(SourceFormatError, match="scoringPlay"):
        parse_game(summary, team_conf)


def test_missing_header_names_it(load_fixture, team_conf):
    summary = copy.deepcopy(load_fixture("lsu_game_small.json"))
    del summary["header"]["competitions"][0]["competitors"]
    with pytest.raises(SourceFormatError, match="competitors"):
        parse_game(summary, team_conf)


def test_schedule_excludes_unfinished_games(load_fixture, team_conf):
    games = parse_schedule(load_fixture("lsu_schedule.json"))
    completed = [g for g in games if g.completed]
    assert len(games) == 32
    assert len(completed) == 8
    assert all(LSU_ID in g.team_ids for g in games)
    assert completed[0].id == "401921808"
    assert completed[0].date == "2026-11-03"


def test_parse_standings(load_fixture):
    ids = parse_standings(load_fixture("standings_sec.json"), "SEC")
    assert len(ids) == 16 and LSU_ID in ids


def test_empty_standings_names_conference(load_fixture):
    empty = load_fixture("standings_sec.json")
    empty["standings"]["entries"] = []
    with pytest.raises(SourceFormatError, match="SEC standings list no teams"):
        parse_standings(empty, "SEC")


def test_malformed_standings_names_conference():
    with pytest.raises(SourceFormatError, match="ACC standings"):
        parse_standings({"children": []}, "ACC")


def test_points_attempted_zero_falls_back_to_score_value(load_fixture, team_conf):
    original = load_fixture("lsu_game_shots.json")
    zeroed = copy.deepcopy(original)
    for p in zeroed["plays"]:
        if p.get("shootingPlay"):
            p["pointsAttempted"] = 0
    a = parse_game(original, team_conf)
    b = parse_game(zeroed, team_conf)
    assert b.lsu_shots == a.lsu_shots
    assert b.cells == a.cells and b.fga == a.fga
    # Free throws (scoreValue 1) are still excluded.
    assert any(p.get("scoreValue") == 1 for p in zeroed["plays"])
    assert all(s["pa"] in (2, 3) for s in b.lsu_shots)


from shotdata.espn import UNKNOWN_POSITION, normalize_position


@pytest.mark.parametrize("abbr,pos", [
    ("G", "G"), ("PG", "G"), ("SG", "G"), ("F", "F"), ("SF", "F"), ("PF", "F"),
    ("C", "C"), ("c", "C"), ("NA", None), ("", None), (None, None), ("GF", None),
])
def test_normalize_position(abbr, pos):
    assert normalize_position(abbr) == pos


def test_lsu_shots_carry_positions(load_fixture, team_conf):
    shots = parse_game(load_fixture("lsu_game_shots.json"), team_conf).lsu_shots
    assert shots and all(s["position"] in ("G", "F", "C") for s in shots)
    by_name = {s["shooter"]: s["position"] for s in shots}
    assert by_name["Donovan Dent"] == "G"
    assert by_name["Brice Dessert"] == "C"


def test_shot_without_position_lands_under_unknown(load_fixture, team_conf):
    summary = copy.deepcopy(load_fixture("lsu_game_shots.json"))
    dent = None
    for t in summary["boxscore"]["players"]:
        for a in t["statistics"][0]["athletes"]:
            if a["athlete"]["displayName"] == "Donovan Dent":
                a["athlete"]["position"] = {"abbreviation": "NA"}
                dent = a["athlete"]["id"]
    result = parse_game(summary, team_conf)
    dent_fga = sum(1 for s in result.lsu_shots if s["shooter_id"] == dent)
    assert dent_fga > 0
    assert result.fga["SEC"][UNKNOWN_POSITION] == dent_fga
    assert all(s["position"] is None for s in result.lsu_shots if s["shooter_id"] == dent)
    # Totals across positions are unchanged.
    assert conf_fga(result.fga, "SEC") == len(result.lsu_shots)


from shotdata.espn import parse_d1_standings


def test_parse_d1_standings(load_fixture):
    membership, groups = parse_d1_standings(load_fixture("standings_d1.json"))
    assert len(membership) == 32
    assert sum(len(v) for v in membership.values()) == 365
    for key, group in {"ACC": 2, "BE": 4, "B10": 7, "B12": 8, "SEC": 23}.items():
        assert groups[key] == group and membership[key]
    assert LSU_ID in membership["SEC"]
    assert "MWEST" in membership and "ATL10" in membership


@pytest.mark.parametrize("edit,message", [
    (lambda d: d.pop("children"), "missing field 'children'"),
    (lambda d: d.update(children=[c for c in d["children"] if c["id"] != "23"]), "missing power conference(s): SEC"),
    (lambda d: next(c for c in d["children"] if c["id"] == "2")["standings"].update(entries=[]), "ACC standings list no teams"),
    (lambda d: d.update(children=[c for c in d["children"] if c["id"] in ("2", "4", "7", "8", "23")]), "list only 79 teams"),
])
def test_d1_standings_failures(load_fixture, edit, message):
    d = copy.deepcopy(load_fixture("standings_d1.json"))
    edit(d)
    with pytest.raises(SourceFormatError, match=message.replace("(", r"\(").replace(")", r"\)")):
        parse_d1_standings(d)


def test_empty_non_power_conference_is_skipped(load_fixture):
    d = copy.deepcopy(load_fixture("standings_d1.json"))
    next(c for c in d["children"] if c["id"] == "12")["standings"]["entries"] = []   # Ivy
    membership, _ = parse_d1_standings(d)
    assert "IVY" not in membership and len(membership) == 31
