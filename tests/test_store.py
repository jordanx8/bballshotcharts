import copy
import json
from datetime import datetime, timezone

from shotdata.espn import LSU_ID, box_score_totals, parse_game
from shotdata.store import SeasonStore, game_payload

T1 = datetime(2026, 11, 28, 10, 0, tzinfo=timezone.utc)
T2 = datetime(2026, 11, 29, 10, 0, tzinfo=timezone.utc)


def entry(result, processed=True, reason=None):
    return {"id": result.game_id, "date": result.date, "team_ids": sorted(result.teams),
            "processed": processed, "reason": reason}


def run(store, results, now):
    index = store.game_index()
    payloads = {}
    for r in results:
        index[r.game_id] = entry(r)
        payloads[r.game_id] = game_payload(r)
    return store.write_outputs(store.build_outputs(index, payloads, now=now))


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes()
            for p in sorted(root.rglob("*.json"))}


def test_per_game_file_has_shots_and_cells(tmp_path, load_fixture):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"))
    run(store, [r], T1)
    payload = json.loads(store.game_file(r.game_id).read_text())
    assert len(payload["lsu_shots"]) == len(r.lsu_shots)
    assert sum(c[0] for c in payload["cells"].values()) == payload["sec_fga"] - payload["sec_excluded"]
    cells = json.loads((tmp_path / "2027" / "sec" / "cells.json").read_text())
    assert cells["columns"] == ["x", "y", "pa", "fga", "fgm", "pts"]
    assert sum(c[3] for c in cells["cells"]) == payload["sec_fga"]


def test_excluded_coordinates_counted(tmp_path, load_fixture):
    store = SeasonStore(tmp_path, 2027)
    run(store, [parse_game(load_fixture("game_missing_coords.json"))], T1)
    meta = json.loads((tmp_path / "meta.json").read_text())
    assert meta["seasons"]["2027"]["sec_excluded"] == 2


def test_reprocessing_is_byte_identical(tmp_path, load_fixture):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"))
    run(store, [r], T1)
    before = snapshot(tmp_path)
    written = run(store, [parse_game(load_fixture("lsu_game_shots.json"))], T2)
    assert written == []
    assert snapshot(tmp_path) == before  # including meta.updated_at


def test_correction_replaces_instead_of_double_counting(tmp_path, load_fixture):
    store = SeasonStore(tmp_path, 2027)
    summary = load_fixture("lsu_game_shots.json")
    run(store, [parse_game(summary)], T1)
    corrected = copy.deepcopy(summary)
    # ESPN later flips one LSU miss to a make.
    miss = next(p for p in corrected["plays"]
                if p.get("pointsAttempted") == 2 and not p["scoringPlay"])
    miss["scoringPlay"] = True
    miss["scoreValue"] = 2
    run(store, [parse_game(corrected)], T2)
    shots = json.loads((tmp_path / "2027" / "lsu" / "shots.json").read_text())["shots"]
    assert len(shots) == len(parse_game(summary).lsu_shots)
    assert sum(s["made"] for s in shots) == sum(s["made"] for s in parse_game(summary).lsu_shots) + 1
    meta = json.loads((tmp_path / "meta.json").read_text())
    assert meta["updated_at"] == "2026-11-29T10:00:00Z"


def test_shared_sec_game_counted_once(tmp_path, load_fixture):
    """A game on two SEC schedules has one id, so it lands in the index once."""
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"))
    run(store, [r, parse_game(load_fixture("lsu_game_shots.json"))], T1)
    cells = json.loads((tmp_path / "2027" / "sec" / "cells.json").read_text())
    assert cells["games"] == 1
    assert cells["fga"] == r.sec_fga


def test_unprocessed_game_listed_and_not_aggregated(tmp_path, load_fixture):
    store = SeasonStore(tmp_path, 2027)
    empty = parse_game(load_fixture("game_no_plays.json"))
    index = {empty.game_id: entry(empty, processed=False, reason="no plays")}
    store.write_outputs(store.build_outputs(index, {}, now=T1))
    games = json.loads((tmp_path / "2027" / "games.json").read_text())["games"]
    assert games[0]["processed"] is False and games[0]["reason"] == "no plays"
    meta = json.loads((tmp_path / "meta.json").read_text())
    assert meta["seasons"]["2027"]["games_unprocessed"] == 1
    assert meta["seasons"]["2027"]["lsu_fga"] == 0


def test_lsu_counts_match_box_score(load_fixture):
    summary = load_fixture("lsu_game_shots.json")
    shots = parse_game(summary).lsu_shots
    box = box_score_totals(summary, LSU_ID)
    assert len(shots) == box["fga"]
    assert sum(s["made"] for s in shots) == box["fgm"]
    assert sum(s["pa"] == 3 for s in shots) == box["tpa"]
    assert sum(s["made"] and s["pa"] == 3 for s in shots) == box["tpm"]
