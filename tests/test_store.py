import copy
import json
from datetime import datetime, timezone

from conftest import BOISE, KANSAS, OPPONENT, SDSU, conf_cells, conf_fga, relabel_team
from shotdata.espn import LSU_ID, box_score_totals, parse_game
from shotdata.store import SCHEMA, SeasonStore, game_payload, membership_hash

T1 = datetime(2026, 11, 28, 10, 0, tzinfo=timezone.utc)
T2 = datetime(2026, 11, 29, 10, 0, tzinfo=timezone.utc)


def entry(result, processed=True, reason=None):
    return {"id": result.game_id, "date": result.date, "team_ids": sorted(result.teams),
            "processed": processed, "reason": reason}


def run(store, results, membership, now):
    mhash = membership_hash(membership)
    index = store.game_index()
    payloads = {}
    for r in results:
        index[r.game_id] = entry(r)
        payloads[r.game_id] = game_payload(r, mhash)
    return store.write_outputs(store.build_outputs(index, payloads, membership, now=now))


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes()
            for p in sorted(root.rglob("*.json"))}


def baseline(tmp_path, bid):
    return json.loads((tmp_path / "2027" / "baseline" / f"{bid}.json").read_text())


def test_per_game_file_has_schema_and_conference_position_cells(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"), team_conf)
    run(store, [r], membership, T1)
    payload = json.loads(store.game_file(r.game_id).read_text())
    assert payload["schema"] == SCHEMA
    assert payload["membership"] == membership_hash(membership)
    assert len(payload["lsu_shots"]) == len(r.lsu_shots)
    sec_cells = sum(c[0] for c in conf_cells(payload["cells"], "SEC").values())
    assert sec_cells == conf_fga(payload["fga"], "SEC") - conf_fga(payload["excluded"], "SEC")
    conf = json.loads((tmp_path / "2027" / "conferences.json").read_text())
    assert conf["membership"] == membership_hash(membership)
    assert conf["conferences"]["SEC"]["group"] == 23


def test_power_is_sum_of_conferences_and_sec_only_holds_sec(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    game = parse_game(relabel_team(load_fixture("lsu_game_small.json"), OPPONENT, KANSAS), team_conf)
    run(store, [game], membership, T1)
    power, sec = baseline(tmp_path, "power"), baseline(tmp_path, "sec")
    assert power["fga"] == conf_fga(game.fga, "SEC") + conf_fga(game.fga, "B12")
    assert sec["fga"] == conf_fga(game.fga, "SEC")
    assert sec["conferences"] == ["SEC"] and sec["short"] == "SEC avg"
    # Every power cell equals the sum of that cell across conferences.
    expected = {}
    for conf in game.cells:
        for key, (a, m, pts) in conf_cells(game.cells, conf).items():
            e = expected.setdefault(key, [0, 0, 0])
            e[0] += a
            e[1] += m
            e[2] += pts
    got = {f"{x},{y},{pa}": [a, m, pts] for x, y, pa, a, m, pts in power["cells"]}
    assert got == expected
    sec_got = {f"{x},{y},{pa}": [a, m, pts] for x, y, pa, a, m, pts in sec["cells"]}
    assert sec_got == conf_cells(game.cells, "SEC")


def test_non_power_opponent_not_in_any_baseline(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_small.json"), team_conf)
    run(store, [r], membership, T1)
    assert baseline(tmp_path, "power")["fga"] == conf_fga(r.fga, "SEC") == baseline(tmp_path, "sec")["fga"]


def test_meta_lists_baselines(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    run(store, [parse_game(load_fixture("game_missing_coords.json"), team_conf)], membership, T1)
    meta = json.loads((tmp_path / "meta.json").read_text())["seasons"]["2027"]
    assert set(meta["baselines"]) == {"power", "sec", "d1"}
    assert meta["baselines"]["sec"]["excluded"] == 2
    assert meta["baselines"]["power"]["label"] == "Power conferences"


def test_reprocessing_is_byte_identical(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    run(store, [parse_game(load_fixture("lsu_game_shots.json"), team_conf)], membership, T1)
    before = snapshot(tmp_path)
    written = run(store, [parse_game(load_fixture("lsu_game_shots.json"), team_conf)], membership, T2)
    assert written == []
    assert snapshot(tmp_path) == before  # including meta.updated_at


def test_correction_replaces_instead_of_double_counting(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    summary = load_fixture("lsu_game_shots.json")
    run(store, [parse_game(summary, team_conf)], membership, T1)
    corrected = copy.deepcopy(summary)
    miss = next(p for p in corrected["plays"]
                if p.get("pointsAttempted") == 2 and not p["scoringPlay"])
    miss["scoringPlay"] = True
    miss["scoreValue"] = 2
    run(store, [parse_game(corrected, team_conf)], membership, T2)
    original = parse_game(summary, team_conf).lsu_shots
    shots = json.loads((tmp_path / "2027" / "lsu" / "shots.json").read_text())["shots"]
    assert len(shots) == len(original)
    assert sum(s["made"] for s in shots) == sum(s["made"] for s in original) + 1
    assert baseline(tmp_path, "sec")["fga"] == len(original)
    meta = json.loads((tmp_path / "meta.json").read_text())
    assert meta["updated_at"] == "2026-11-29T10:00:00Z"


def test_shared_game_counted_once(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"), team_conf)
    run(store, [r, parse_game(load_fixture("lsu_game_shots.json"), team_conf)], membership, T1)
    sec = baseline(tmp_path, "sec")
    assert sec["games"] == 1
    assert sec["fga"] == conf_fga(r.fga, "SEC")


def test_is_current_detects_old_schema_and_stale_membership(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"), team_conf)
    run(store, [r], membership, T1)
    mhash = membership_hash(membership)
    assert store.is_current(r.game_id, mhash)
    changed = dict(membership, B12=[KANSAS, "2306"])
    assert not store.is_current(r.game_id, membership_hash(changed))
    old = json.loads(store.game_file(r.game_id).read_text())
    del old["schema"]
    store.game_file(r.game_id).write_text(json.dumps(old))
    assert not store.is_current(r.game_id, mhash)
    assert not store.is_current("missing", mhash)


def test_legacy_sec_folder_removed(tmp_path, load_fixture, membership, team_conf):
    legacy = tmp_path / "2027" / "sec"
    legacy.mkdir(parents=True)
    (legacy / "cells.json").write_text("{}")
    store = SeasonStore(tmp_path, 2027)
    run(store, [parse_game(load_fixture("lsu_game_shots.json"), team_conf)], membership, T1)
    assert not legacy.exists()


def test_unprocessed_game_listed_and_not_aggregated(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    empty = parse_game(load_fixture("game_no_plays.json"), team_conf)
    index = {empty.game_id: entry(empty, processed=False, reason="no plays")}
    store.write_outputs(store.build_outputs(index, {}, membership, now=T1))
    games = json.loads((tmp_path / "2027" / "games.json").read_text())["games"]
    assert games[0]["processed"] is False and games[0]["reason"] == "no plays"
    meta = json.loads((tmp_path / "meta.json").read_text())["seasons"]["2027"]
    assert meta["games_unprocessed"] == 1
    assert meta["lsu_fga"] == 0
    assert meta["baselines"]["power"]["games"] == 0


def test_lsu_counts_match_box_score(load_fixture, team_conf):
    summary = load_fixture("lsu_game_shots.json")
    shots = parse_game(summary, team_conf).lsu_shots
    box = box_score_totals(summary, LSU_ID)
    assert len(shots) == box["fga"]
    assert sum(s["made"] for s in shots) == box["fgm"]
    assert sum(s["pa"] == 3 for s in shots) == box["tpa"]
    assert sum(s["made"] and s["pa"] == 3 for s in shots) == box["tpm"]


def test_position_baselines_add_up_to_all_positions(tmp_path, load_fixture, membership, team_conf):
    summary = relabel_team(load_fixture("lsu_game_small.json"), OPPONENT, KANSAS)
    # One player with no usable position, so the unknown group is exercised.
    summary["boxscore"]["players"][0]["statistics"][0]["athletes"][0]["athlete"]["position"] = {"abbreviation": "NA"}
    game = parse_game(summary, team_conf)
    store = SeasonStore(tmp_path, 2027)
    run(store, [game], membership, T1)
    for bid in ("power", "sec"):
        whole = {f"{x},{y},{pa}": [a, m, p] for x, y, pa, a, m, p in baseline(tmp_path, bid)["cells"]}
        parts = {}
        for pos in ("g", "f", "c"):
            b = baseline(tmp_path, f"{bid}-{pos}")
            assert b["position"] == pos.upper()
            for x, y, pa, a, m, p in b["cells"]:
                t = parts.setdefault(f"{x},{y},{pa}", [0, 0, 0])
                t[0] += a; t[1] += m; t[2] += p
        confs = ["SEC"] if bid == "sec" else list(game.cells)
        for conf in confs:
            for key, (a, m, p) in game.cells.get(conf, {}).get("-", {}).items():
                t = parts.setdefault(key, [0, 0, 0])
                t[0] += a; t[1] += m; t[2] += p
        assert parts == whole, bid
    meta = json.loads((tmp_path / "meta.json").read_text())["seasons"]["2027"]["baselines"]
    assert set(meta["power"]["positions"]) == {"G", "F", "C"}
    assert meta["sec"]["positions"]["G"]["short"] == "SEC avg, guards"
    assert baseline(tmp_path, "power-c")["label"] == "Power conferences, centers"


def test_schema_3_file_is_upgraded(tmp_path, load_fixture, membership, team_conf):
    store = SeasonStore(tmp_path, 2027)
    r = parse_game(load_fixture("lsu_game_shots.json"), team_conf)
    run(store, [r], membership, T1)
    mhash = membership_hash(membership)
    assert store.is_current(r.game_id, mhash)
    old = json.loads(store.game_file(r.game_id).read_text())
    old["schema"] = 3
    store.game_file(r.game_id).write_text(json.dumps(old))
    assert not store.is_current(r.game_id, mhash)


def test_d1_counts_non_power_games(tmp_path, load_fixture, membership, team_conf):
    power_game = parse_game(relabel_team(load_fixture("lsu_game_small.json"), OPPONENT, KANSAS), team_conf)
    summary = relabel_team(load_fixture("lsu_game_small.json"), OPPONENT, BOISE)
    summary["header"]["competitions"][0]["id"] = "999000001"
    other = relabel_team(summary, LSU_ID, SDSU)   # now Boise vs San Diego State, both Mountain West
    mw_game = parse_game(other, team_conf)
    assert set(mw_game.fga) == {"MWEST"}
    store = SeasonStore(tmp_path, 2027)
    run(store, [power_game, mw_game], membership, T1)
    d1, power, sec = baseline(tmp_path, "d1"), baseline(tmp_path, "power"), baseline(tmp_path, "sec")
    assert d1["label"] == "All Division I" and d1["short"] == "D1 avg"
    assert d1["fga"] == power["fga"] + conf_fga(mw_game.fga, "MWEST")
    assert power["fga"] == conf_fga(power_game.fga, "SEC") + conf_fga(power_game.fga, "B12")
    assert d1["games"] == 2 and power["games"] == 1 and sec["games"] == 1
    assert "MWEST" in d1["conferences"]
    assert baseline(tmp_path, "d1-g")["short"] == "D1 avg, guards"
    before = snapshot(tmp_path)
    assert run(store, [power_game, mw_game], membership, T1) == []
    assert snapshot(tmp_path) == before
