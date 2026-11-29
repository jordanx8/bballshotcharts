import copy

from shotdata.possessions import build_possessions, final_scores, reconcile, records

LSU, OPP = "99", "1"


def game(plays, starters=("a", "b", "c", "d", "e"), score=None):
    """A minimal summary: two teams, LSU starters, and the given plays."""
    comp = {"competitors": [
        {"id": LSU, "team": {"id": LSU}, "score": None if score is None else str(score[0])},
        {"id": OPP, "team": {"id": OPP}, "score": None if score is None else str(score[1])},
    ]}
    players = [{"team": {"id": LSU}, "statistics": [{"athletes": [
        {"starter": True, "athlete": {"id": s}} for s in starters] + [
        {"starter": False, "athlete": {"id": "f"}}]}]}]
    return {"header": {"competitions": [comp]}, "boxscore": {"players": players}, "plays": plays}


def P(clock, team, typ, text="", made=False, value=0, pa=None, who=None, half=1, who2=None):
    p = {"period": {"number": half}, "clock": {"displayValue": clock}, "type": {"text": typ}, "text": text}
    if team:
        p["team"] = {"id": team}
    if made:
        p["scoringPlay"] = True
    if value:
        p["scoreValue"] = value
    if pa is not None:
        p["shootingPlay"] = True
        p["pointsAttempted"] = pa
    if who:
        p["participants"] = [{"athlete": {"id": who}}]
    if who2:
        p["participants"].append({"athlete": {"id": who2}})
    return p


def lsu_poss(g):
    return [p for p in records(g) if p["team"] == "LSU"]


def test_offensive_rebound_continues_possession():
    g = build_possessions(game([
        P("19:40", LSU, "JumpShot", "a misses jumper", pa=2, value=2),
        P("19:38", LSU, "Offensive Rebound"),
        P("19:36", LSU, "LayUpShot", "b makes layup", made=True, value=2, pa=2),
        P("19:20", OPP, "JumpShot", "x misses jumper", pa=2, value=2),
    ]))
    [p] = lsu_poss(g)
    assert p["oreb"] and p["pts"] == 2 and p["second_chance_pts"] == 2 and p["fga"] == 2
    assert p["end"] == "made_fg"
    assert records(g)[1]["start"] == "opp_score"


def test_and_one_is_one_possession_worth_three():
    g = build_possessions(game([
        P("19:40", LSU, "LayUpShot", "a makes layup", made=True, value=2, pa=2),
        P("19:40", OPP, "PersonalFoul", "Foul on x."),
        P("19:40", LSU, "Substitution", "f subbing in for LSU", who="f"),
        P("19:40", LSU, "MadeFreeThrow", "a makes free throw 1 of 1", made=True, value=1, pa=1),
        P("19:20", OPP, "JumpShot", "x misses jumper", pa=2, value=2),
    ]))
    [p] = lsu_poss(g)
    assert p["pts"] == 3 and p["fga"] == 1 and p["fta"] == 1 and p["end"] == "made_ft"
    assert len(records(g)) == 2


def test_transition_after_defensive_rebound():
    g = build_possessions(game([
        P("19:40", OPP, "JumpShot", "x misses jumper", pa=2, value=2),
        P("19:38", LSU, "Defensive Rebound"),
        P("19:33", LSU, "DunkShot", "a makes dunk", made=True, value=2, pa=2),
        P("19:00", OPP, "JumpShot", "x misses jumper", pa=2, value=2),
        P("18:58", LSU, "Defensive Rebound"),
        P("18:40", LSU, "JumpShot", "b makes jumper", made=True, value=2, pa=2),
    ]))
    first, second = lsu_poss(g)
    assert first["start"] == "def_rebound" and first["context"] == "transition"
    assert second["start"] == "def_rebound" and second["context"] == "half_court"   # 18 s later


def test_turnovers_live_and_dead():
    g = build_possessions(game([
        P("19:40", OPP, "Lost Ball Turnover", "x bad pass\nturnover"),
        P("19:40", LSU, "Steal", "a Steal."),
        P("19:36", LSU, "LayUpShot", "a makes layup", made=True, value=2, pa=2),
        P("19:10", OPP, "Lost Ball Turnover", "x out of bounds\nturnover"),
        P("19:00", LSU, "JumpShot", "b misses jumper", pa=3, value=3),
    ]))
    recs = records(g)
    assert recs[0]["team"] == "OPP" and recs[0]["tov"] == 1 and recs[0]["end"] == "turnover"
    live, dead = lsu_poss(g)
    assert live["start"] == "live_turnover" and live["context"] == "transition"
    assert dead["start"] == "dead_turnover" and dead["context"] == "half_court"


def test_substitution_at_dead_ball_changes_next_lineup():
    g = build_possessions(game([
        P("19:40", LSU, "JumpShot", "a makes jumper", made=True, value=2, pa=2),
        P("19:20", OPP, "JumpShot", "x makes jumper", made=True, value=2, pa=2),
        P("19:20", LSU, "Substitution", "e subbing out for LSU", who="e"),
        P("19:20", LSU, "Substitution", "f subbing in for LSU", who="f"),
        P("19:05", LSU, "JumpShot", "f misses jumper", pa=2, value=2),
    ]))
    first, second = lsu_poss(g)
    assert first["lineup"] == ["a", "b", "c", "d", "e"]
    assert second["lineup"] == ["a", "b", "c", "d", "f"]
    assert g.flagged == 0


def test_period_end_closes_possession():
    g = build_possessions(game([
        P("0:05", LSU, "JumpShot", "a misses jumper", pa=3, value=3),
        P("0:00", None, "End Period", "End of 1st half"),
        P("20:00", OPP, "JumpShot", "x makes jumper", made=True, value=2, pa=2, half=2),
    ]))
    recs = records(g)
    assert recs[0]["end"] == "period_end" and recs[1]["half"] == 2 and recs[1]["start"] == "period_start"


def test_fixture_reconciles_and_every_lineup_has_five(load_fixture):
    summary = load_fixture("lsu_game_full.json")
    g = build_possessions(summary)
    scores = final_scores(summary)
    assert scores == {"99": 100, "2443": 57}
    assert reconcile(g, scores) is None
    assert g.flagged == 0
    recs = records(g)
    lsu = sum(r["team"] == "LSU" for r in recs)
    opp = len(recs) - lsu
    assert abs(lsu - opp) <= 3
    assert all(len(r["lineup"]) == 5 for r in recs)


def test_dropped_free_throw_fails_reconciliation(load_fixture):
    summary = copy.deepcopy(load_fixture("lsu_game_full.json"))
    i = next(i for i, p in enumerate(summary["plays"])
             if "makes free throw" in p["text"] and p.get("team", {}).get("id") == "99")
    del summary["plays"][i]
    reason = reconcile(build_possessions(summary), final_scores(summary))
    assert reason and "possessions 99 vs final 100" in reason


import json
from datetime import datetime, timezone

import fetch
from shotdata.espn import team_conferences
from shotdata.store import SeasonStore, membership_hash


def test_process_game_withholds_unreconciled_game(load_fixture, team_conf):
    summary = copy.deepcopy(load_fixture("lsu_game_full.json"))
    i = next(i for i, p in enumerate(summary["plays"])
             if "makes free throw" in p["text"] and p.get("team", {}).get("id") == "99")
    del summary["plays"][i]
    payload, reason, _ = fetch.process_game(summary, team_conf, "h")
    assert payload is None
    assert "possessions 99 vs final 100" in reason


def test_lsu_shots_reference_possessions_and_rebuild_is_stable(tmp_path, load_fixture, membership, team_conf):
    summary = load_fixture("lsu_game_full.json")
    mhash = membership_hash(membership)
    payload, reason, flagged = fetch.process_game(summary, team_conf, mhash)
    assert reason is None and flagged == 0
    poss = payload["lsu_possessions"]
    lsu_idx = {p["i"] for p in poss if p["team"] == "LSU"}
    assert payload["lsu_shots"] and all(s["possession"] in lsu_idx for s in payload["lsu_shots"])
    # Each shot's possession is LSU's and accounts for that shot.
    by_i = {p["i"]: p for p in poss}
    for s in payload["lsu_shots"]:
        assert by_i[s["possession"]]["fga"] >= 1

    store = SeasonStore(tmp_path, 2027)
    index = {payload["game_id"]: {"id": payload["game_id"], "date": payload["date"], "team_ids": ["99", "2443"],
                                  "processed": True, "reason": None}}
    t = datetime(2026, 11, 28, tzinfo=timezone.utc)
    store.write_outputs(store.build_outputs(index, {payload["game_id"]: payload}, membership, now=t))
    data = json.loads((tmp_path / "2027" / "lsu" / "possessions.json").read_text())["possessions"]
    assert len(data) == len(poss)
    assert {r["opponent"] for r in data} == {"NOLA"} and {r["home_away"] for r in data} == {"home"}
    assert sum(r["pts"] for r in data if r["team"] == "LSU") == 100
    meta = json.loads((tmp_path / "meta.json").read_text())["seasons"]["2027"]
    assert meta["lsu_possessions"] == len(lsu_idx)
    before = {p: p.read_bytes() for p in sorted(tmp_path.rglob("*.json"))}
    assert store.write_outputs(store.build_outputs(index, {payload["game_id"]: payload}, membership, now=t)) == []
    assert {p: p.read_bytes() for p in sorted(tmp_path.rglob("*.json"))} == before


def test_nba_rules_steal_in_turnover_text_and_enters_the_game():
    g = build_possessions(game([
        P("11:40", OPP, "Bad Pass\nTurnover", "x bad pass\nturnover (a steals)"),
        P("11:36", LSU, "Driving Layup Shot", "a makes driving layup", made=True, value=2, pa=2),
        P("11:20", LSU, "Substitution", "f enters the game for e", who="f", who2="e"),
        P("45.3", OPP, "Jump Shot", "x misses jumper", pa=2, value=2),
        P("44.0", LSU, "Defensive Rebound"),
        P("40.1", LSU, "Jump Shot", "f misses jumper", pa=2, value=2),
    ]))
    recs = records(g)
    mine = [r for r in recs if r["team"] == "LSU"]
    assert mine[0]["start"] == "live_turnover" and mine[0]["context"] == "transition"
    assert "f" in mine[1]["lineup"] and "e" not in mine[1]["lineup"]
    assert mine[1]["start_clock"] == 44.0


def test_nba_and_one_after_shooting_foul_stays_one_possession():
    g = build_possessions(game([
        P("11:40", LSU, "Driving Layup Shot", "a makes driving layup", made=True, value=2, pa=2),
        P("11:40", OPP, "Shooting Foul", "x shooting foul"),
        P("11:40", LSU, "Free Throw - 1 of 1", "a makes free throw 1 of 1", made=True, value=1, pa=1),
        P("11:20", OPP, "Jump Shot", "x misses jumper", pa=2, value=2),
    ]))
    recs = records(g)
    assert recs[0]["team"] == "LSU" and recs[0]["pts"] == 3 and recs[0]["fta"] == 1
    assert recs[1]["team"] == "OPP"
