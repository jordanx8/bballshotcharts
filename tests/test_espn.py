import copy

import pytest

from shotdata.espn import (
    LSU_ID,
    SEC_TEAM_IDS,
    SourceFormatError,
    parse_game,
    parse_schedule,
    valid_coordinate,
)


def test_parses_lsu_field_goal_attempts(load_fixture):
    summary = load_fixture("lsu_game_small.json")
    result = parse_game(summary)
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


def test_free_throws_excluded(load_fixture):
    summary = load_fixture("lsu_game_small.json")
    assert any(p.get("pointsAttempted") == 1 and p["team"]["id"] == LSU_ID
               for p in summary["plays"])
    result = parse_game(summary)
    assert all(s["pa"] in (2, 3) for s in result.lsu_shots)
    assert not any("free throw" in (s["desc"] or "").lower() for s in result.lsu_shots)


def test_assisted_make_names_assister(load_fixture):
    result = parse_game(load_fixture("lsu_game_small.json"))
    assisted = [s for s in result.lsu_shots if s["assister"]]
    assert assisted
    for s in assisted:
        assert s["made"]
        assert s["assister"] in s["desc"]
        assert s["shooter"] in s["desc"]


def test_result_and_points_from_source_fields(load_fixture):
    result = parse_game(load_fixture("lsu_game_shots.json"))
    for s in result.lsu_shots:
        assert s["pts"] == (s["pa"] if s["made"] else 0)
        is_three_text = "three point" in s["desc"]
        assert (s["pa"] == 3) == is_three_text


def test_sec_cells_only_count_sec_shooters(load_fixture):
    summary = load_fixture("lsu_game_small.json")
    result = parse_game(summary)
    sec_fga = [p for p in summary["plays"]
               if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3)
               and p["team"]["id"] in SEC_TEAM_IDS]
    opp_fga = [p for p in summary["plays"]
               if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3)
               and p["team"]["id"] not in SEC_TEAM_IDS]
    assert opp_fga, "fixture should include opponent shots"
    assert result.sec_fga == len(sec_fga)
    assert sum(c[0] for c in result.cells.values()) == len(sec_fga)


def test_missing_and_sentinel_coordinates_excluded(load_fixture):
    result = parse_game(load_fixture("game_missing_coords.json"))
    assert result.sec_excluded == 2
    assert sum(c[0] for c in result.cells.values()) == result.sec_fga - 2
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


def test_no_plays_game(load_fixture):
    result = parse_game(load_fixture("game_no_plays.json"))
    assert result.has_plays is False
    assert result.lsu_shots == [] and result.cells == {}


def test_missing_required_field_names_it(load_fixture):
    summary = copy.deepcopy(load_fixture("lsu_game_small.json"))
    for p in summary["plays"]:
        if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3):
            del p["scoringPlay"]
            break
    with pytest.raises(SourceFormatError, match="scoringPlay"):
        parse_game(summary)


def test_missing_header_names_it(load_fixture):
    summary = copy.deepcopy(load_fixture("lsu_game_small.json"))
    del summary["header"]["competitions"][0]["competitors"]
    with pytest.raises(SourceFormatError, match="competitors"):
        parse_game(summary)


def test_schedule_excludes_unfinished_games(load_fixture):
    games = parse_schedule(load_fixture("lsu_schedule.json"))
    completed = [g for g in games if g.completed]
    assert len(games) == 32
    assert len(completed) == 8
    assert all(LSU_ID in g.team_ids for g in games)
    assert completed[0].id == "401921808"
    assert completed[0].date == "2026-11-03"
