"""NBA ingest: team list, regular-season games, Pelicans shots and the NBA baseline."""

import copy
import json

import pytest

import fetch
from conftest import FIXTURES
from shotdata.espn import (
    REGULAR_SEASON,
    SourceFormatError,
    box_score_totals,
    parse_game,
    parse_nba_teams,
    parse_schedule,
    team_conferences,
    valid_coordinate,
)
from shotdata.teams import PELICANS

NBA_GAMES = {"401909335": "nba_game_nop_lac.json", "401909839": "nba_game_ind_nop.json"}
PLAYOFF_ID = "999999901"   # the made-up playoff event in the schedule fixture


def nba_team_conf(load_fixture):
    return team_conferences({"NBA": parse_nba_teams(load_fixture("nba_teams.json"))})


def test_nba_fixtures_load(load_fixture):
    for name in ("nba_teams.json", "nba_schedule_nop.json", *NBA_GAMES.values()):
        assert load_fixture(name)


def test_nba_team_list_needs_all_30(load_fixture):
    resp = load_fixture("nba_teams.json")
    assert len(parse_nba_teams(resp)) == 30
    short = copy.deepcopy(resp)
    short["sports"][0]["leagues"][0]["teams"].pop()
    with pytest.raises(SourceFormatError, match="only 29 teams"):
        parse_nba_teams(short)


def test_schedule_records_season_type(load_fixture):
    games = {g.id: g for g in parse_schedule(load_fixture("nba_schedule_nop.json"))}
    assert games[PLAYOFF_ID].season_type == 3
    assert all(g.season_type == REGULAR_SEASON for gid, g in games.items() if gid != PLAYOFF_ID)


@pytest.mark.parametrize("gid", sorted(NBA_GAMES))
def test_pelicans_shots_match_box_score(load_fixture, gid):
    summary = load_fixture(NBA_GAMES[gid])
    r = parse_game(summary, nba_team_conf(load_fixture), PELICANS.espn_id, count_missed_heaves=False)
    box = box_score_totals(summary, PELICANS.espn_id)
    shots = r.lsu_shots
    assert len(shots) == box["fga"]
    assert sum(s["made"] for s in shots) == box["fgm"]
    assert sum(s["pa"] == 3 for s in shots) == box["tpa"]
    assert all(s["x"] is not None for s in shots)           # every attempt has a location
    assert {s["half"] for s in shots} <= {1, 2, 3, 4, 5, 6, 7}
    assert any(s["assister_id"] for s in shots)
    # Both teams' attempts count in the NBA baseline, by position.
    both = sum(box_score_totals(summary, t)["fga"] for t in r.teams)
    assert sum(sum(v.values()) for v in r.fga.values()) == both
    assert set(r.fga) == {"NBA"} and set(r.fga["NBA"]) <= {"G", "F", "C", "-"}


def test_missed_heave_is_not_a_field_goal_attempt(load_fixture):
    # Trey Murphy III's missed heave with 0.8 s left: in the play-by-play, not in the box score.
    summary = load_fixture("nba_game_ind_nop.json")
    conf = nba_team_conf(load_fixture)
    counted = parse_game(summary, conf, PELICANS.espn_id)
    nba = parse_game(summary, conf, PELICANS.espn_id, count_missed_heaves=False)
    heaves = [s for s in counted.lsu_shots if s["shot_type"] == "Heave Jump Shot"]
    assert len(heaves) == 1 and not heaves[0]["made"]
    assert len(nba.lsu_shots) == len(counted.lsu_shots) - 1
    assert not any(s["shot_type"] == "Heave Jump Shot" for s in nba.lsu_shots)
    assert PELICANS.league.counts_missed_heaves is False


def test_nba_coordinates_are_in_range(load_fixture):
    for name in NBA_GAMES.values():
        for p in load_fixture(name)["plays"]:
            if p.get("shootingPlay") and p.get("pointsAttempted") in (2, 3):
                assert valid_coordinate(p.get("coordinate")), p["text"]


class FakeNBA:
    """Serves the NBA teams list, the Pelicans schedule for every team, and two summaries."""

    def __init__(self, load_fixture, teams=None):
        self.teams = teams or load_fixture("nba_teams.json")
        self.schedule = load_fixture("nba_schedule_nop.json")
        self.games = {gid: load_fixture(name) for gid, name in NBA_GAMES.items()}
        self.requests = 0
        self.urls = []
        self.load = load_fixture

    profile_fail = ()   # URL fragments whose profile requests fail

    def get(self, url):
        self.requests += 1
        self.urls.append(url)
        if any(f in url for f in self.profile_fail):
            raise fetch.FetchError("HTTP 503 after 5 attempts")
        if url.startswith(fetch.ATHLETES):
            assert "/nba/athletes/" in url and url.endswith("/overview"), url
            if "/athletes/4277813/" in url:
                return self.load("profile_overview_nba.json")
            raise fetch.FetchError("HTTP 404")
        assert url.startswith(fetch.NBA_BASE), url
        if url.endswith("/teams/3"):
            return self.load("profile_team_nop.json")
        if url.endswith("/teams/3/roster"):
            return self.load("profile_roster_nop.json")
        if url.endswith("/teams"):
            return self.teams
        if "/schedule?" in url:
            assert "seasontype=2" in url
            return self.schedule
        gid = url.split("event=")[1]
        if gid in self.games:
            return self.games[gid]
        raise fetch.FetchError("HTTP 404")


def test_nba_run_keeps_regular_season_and_builds_outputs(tmp_path, monkeypatch, load_fixture, capsys):
    client = FakeNBA(load_fixture)
    monkeypatch.setattr(fetch, "Client", lambda: client)
    assert fetch.main(["--season", "2027", "--league", "nba", "--data-dir", str(tmp_path)]) == 0

    root = tmp_path / "nba" / "2027"
    games = {g["id"]: g for g in json.loads((root / "games.json").read_text())["games"]}
    assert PLAYOFF_ID not in games
    assert not any(PLAYOFF_ID in u for u in client.urls)
    assert all(g["season_type"] == REGULAR_SEASON for g in games.values())
    assert games["401909335"]["processed"] and games["401909839"]["processed"]

    shots = json.loads((root / "nop" / "shots.json").read_text())["shots"]
    assert {s["game_id"] for s in shots} == set(NBA_GAMES)
    poss = json.loads((root / "nop" / "possessions.json").read_text())["possessions"]
    assert {p["team"] for p in poss} == {"NOP", "OPP"}
    base = json.loads((root / "baseline" / "nba.json").read_text())
    assert base["short"] == "NBA avg" and base["games"] == 2
    assert (tmp_path / "teams.json").exists()
    # No college files are written by an NBA-only run.
    assert not (tmp_path / "meta.json").exists() and not (tmp_path / "2027").exists()


def test_nba_dry_run_writes_nothing(tmp_path, monkeypatch, load_fixture, capsys):
    monkeypatch.setattr(fetch, "Client", lambda: FakeNBA(load_fixture))
    assert fetch.main(["--season", "2027", "--league", "nba", "--dry-run", "--data-dir", str(tmp_path)]) == 0
    out = capsys.readouterr().out
    assert "Pelicans games); nothing written" in out
    assert not any(tmp_path.rglob("*"))


def test_short_nba_team_list_changes_nothing(tmp_path, monkeypatch, load_fixture, capsys):
    teams = load_fixture("nba_teams.json")
    teams["sports"][0]["leagues"][0]["teams"] = teams["sports"][0]["leagues"][0]["teams"][:29]
    client = FakeNBA(load_fixture, teams=teams)
    monkeypatch.setattr(fetch, "Client", lambda: client)
    assert fetch.main(["--season", "2027", "--league", "nba", "--data-dir", str(tmp_path)]) == 2
    assert "only 29 teams" in capsys.readouterr().err
    assert client.requests == 1 and not any(tmp_path.rglob("*"))


# ---------- possessions ----------
from shotdata.possessions import build_possessions, final_scores, reconcile, records  # noqa: E402


def names_by_id(summary):
    return {a["athlete"]["id"]: a["athlete"]["displayName"]
            for t in summary["boxscore"]["players"] for a in t["statistics"][0]["athletes"]}


@pytest.mark.parametrize("name", sorted(NBA_GAMES.values()))
def test_quarters_are_periods(load_fixture, name):
    g = build_possessions(load_fixture(name), PELICANS.espn_id)
    periods = sorted({p.half for p in g.possessions})
    assert periods[:4] == [1, 2, 3, 4]
    for per in periods:
        first = next(p for p in g.possessions if p.half == per)
        assert first.start == "period_start", per


@pytest.mark.parametrize("name", sorted(NBA_GAMES.values()))
def test_nba_substitutions_track_the_five(load_fixture, name):
    summary = load_fixture(name)
    names = names_by_id(summary)
    g = build_possessions(summary, PELICANS.espn_id)
    mine = [p for p in g.possessions if p.team == PELICANS.espn_id or p.lineup is not None]
    assert g.flagged == 0 and all(p.lineup and len(p.lineup) == 5 for p in mine)
    # Participant order matches the text ("A enters the game for B").
    subs = [(i, p) for i, p in enumerate(summary["plays"])
            if p["type"]["text"] == "Substitution" and p["team"]["id"] == PELICANS.espn_id]
    assert subs
    for _, p in subs:
        a, b = (names[x["athlete"]["id"]] for x in p["participants"][:2])
        assert p["text"] == f"{a} enters the game for {b}"
    # After each sub, the first possession that starts later on the clock in
    # that period has the entering player on the floor and the leaving one off
    # (skipping players who move again in that period, which would be ambiguous).
    from shotdata.possessions import _secs
    checked = 0
    for i, p in subs:
        per, clock = p["period"]["number"], _secs(p["clock"]["displayValue"])
        ins, out = (x["athlete"]["id"] for x in p["participants"][:2])
        later = [q for q in summary["plays"][i + 1:] if q["type"]["text"] == "Substitution"
                 and q["period"]["number"] == per and q["team"]["id"] == PELICANS.espn_id]
        if any({ins, out} & {x["athlete"]["id"] for x in q["participants"]} for q in later):
            continue
        nxt = next((q for q in g.possessions if q.half == per and q.start_clock < clock), None)
        if nxt is None:
            continue
        assert ins in nxt.lineup and out not in nxt.lineup, p["text"]
        checked += 1
    assert checked >= 5


def test_nba_steal_starts_a_live_ball_possession(load_fixture):
    summary = load_fixture("nba_game_nop_lac.json")
    g = build_possessions(summary, PELICANS.espn_id)
    steals = [p for p in summary["plays"] if "Turnover" in p["type"]["text"] and "steals" in p["text"]]
    live = [p for p in g.possessions if p.start == "live_turnover"]
    assert steals and len(live) == len(steals)


@pytest.mark.parametrize("name", sorted(NBA_GAMES.values()))
def test_pelicans_possessions_reconcile(load_fixture, name):
    summary = load_fixture(name)
    g = build_possessions(summary, PELICANS.espn_id)
    assert reconcile(g, final_scores(summary)) is None
    recs = records(g, PELICANS.espn_id, PELICANS.code)
    assert {r["team"] for r in recs} == {"NOP", "OPP"}


def test_tampered_score_withholds_the_game(load_fixture):
    summary = load_fixture("nba_game_nop_lac.json")
    for c in summary["header"]["competitions"][0]["competitors"]:
        if c["team"]["id"] == PELICANS.espn_id:
            c["score"] = str(int(c["score"]) + 2)
    payload, reason, _ = fetch.process_game(summary, nba_team_conf(load_fixture), "m", PELICANS)
    assert payload is None and "don't reconcile" in reason


# ---------- team and player profiles ----------

def _profile_run(tmp_path, monkeypatch, load_fixture, *args, fail=()):
    client = FakeNBA(load_fixture)
    client.profile_fail = fail
    monkeypatch.setattr(fetch, "Client", lambda: client)
    monkeypatch.setattr(fetch, "default_season", lambda today: 2027)   # 2027 is "now"
    code = fetch.main(["--league", "nba", "--data-dir", str(tmp_path), *args])
    return code, client


def test_profiles_written_for_the_current_season(tmp_path, monkeypatch, load_fixture, capsys):
    code, _ = _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027")
    assert code == 0
    root = tmp_path / "nba" / "2027" / "nop"
    team = json.loads((root / "team.json").read_text())
    assert team["record"] == "6-14" and team["standing"] == "12th in the West" and team["as_of"]
    players = json.loads((root / "players.json").read_text())
    assert players["season_label"] == "2026-27"
    jones = players["players"]["4277813"]
    assert jones["name"] == "Herbert Jones" and jones["headshot"] and jones["averages"]["PTS"] == "6.7"
    roster_ids = {a["id"] for a in load_fixture("profile_roster_nop.json")["athletes"]}
    shooters = {s["shooter_id"] for s in json.loads((root / "shots.json").read_text())["shots"]}
    assert set(players["players"]) == roster_ids | shooters
    for pid in shooters - roster_ids:   # left the roster: averages may exist, no headshot
        assert players["players"][pid]["headshot"] is None
    # A second identical run rewrites neither file.
    before = {p.name: p.read_text() for p in (root / "team.json", root / "players.json")}
    _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027")
    assert {p.name: p.read_text() for p in (root / "team.json", root / "players.json")} == before


def test_failed_roster_keeps_previous_players_and_still_writes_shots(tmp_path, monkeypatch, load_fixture, capsys):
    _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027")
    root = tmp_path / "nba" / "2027" / "nop"
    old = (root / "players.json").read_text()
    (root / "shots.json").unlink()
    code, _ = _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027", fail=("/roster",))
    assert code == 0
    assert (root / "players.json").read_text() == old
    assert (root / "shots.json").exists()
    assert "player profiles not updated" in capsys.readouterr().err


def test_failed_overview_keeps_previous_averages(tmp_path, monkeypatch, load_fixture, capsys):
    _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027")
    _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027", fail=("/athletes/4277813/",))
    players = json.loads((tmp_path / "nba" / "2027" / "nop" / "players.json").read_text())["players"]
    assert players["4277813"]["averages"]["PTS"] == "6.7"
    assert "kept their previous averages" in capsys.readouterr().err


def test_past_season_writes_no_profiles(tmp_path, monkeypatch, load_fixture, capsys):
    code, client = _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2026")
    assert code == 0
    assert not list(tmp_path.rglob("team.json")) and not list(tmp_path.rglob("players.json"))
    assert not any("/roster" in u or "/overview" in u or u.endswith("/teams/3") for u in client.urls)


def test_dry_run_makes_no_profile_requests(tmp_path, monkeypatch, load_fixture, capsys):
    code, client = _profile_run(tmp_path, monkeypatch, load_fixture, "--season", "2027", "--dry-run")
    assert code == 0
    assert not any("/roster" in u or "/overview" in u or u.endswith("/teams/3") for u in client.urls)
    assert "would also fetch the Pelicans team, roster" in capsys.readouterr().out
    assert not any(tmp_path.rglob("*"))
