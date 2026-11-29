"""Team and player profiles: parsing ESPN's team, roster and overview responses."""

import copy

import pytest

from shotdata.profiles import AVERAGES, ProfileError, parse_overview, parse_roster, parse_team, shorten_standing
from shotdata.teams import LSU, PELICANS

FIXTURES = ("profile_team_nop.json", "profile_team_lsu.json", "profile_roster_nop.json",
            "profile_roster_lsu.json", "profile_overview_nba.json", "profile_overview_ncaa.json")


def test_profile_fixtures_load(load_fixture):
    for name in FIXTURES:
        assert load_fixture(name)


@pytest.mark.parametrize("team,name", [(PELICANS, "profile_team_nop.json"), (LSU, "profile_team_lsu.json")])
def test_registry_logos_match_espn(load_fixture, team, name):
    logos = parse_team(load_fixture(name))["logos"]
    assert logos == {"default": team.logo, "dark": team.logo_dark}


def test_team_record_and_standing(load_fixture):
    nop = parse_team(load_fixture("profile_team_nop.json"))
    assert nop["record"] == "6-14" and nop["standing"] == "12th in the West"
    lsu = parse_team(load_fixture("profile_team_lsu.json"))
    assert lsu["record"] == "8-0" and lsu["standing"] == "1st in SEC"


def test_standing_shortening():
    assert shorten_standing("12th in Western Conference Division") == "12th in the West"
    assert shorten_standing("3rd in Eastern Conference Division") == "3rd in the East"
    assert shorten_standing("1st in SEC") == "1st in SEC"
    assert shorten_standing("2nd in Southwest Division") == "2nd in Southwest Division"
    assert shorten_standing("") is None and shorten_standing(None) is None


def test_team_without_record(load_fixture):
    resp = load_fixture("profile_team_nop.json")
    del resp["team"]["record"]
    del resp["team"]["standingSummary"]
    t = parse_team(resp)
    assert t["record"] is None and t["standing"] is None and t["logos"]["default"] == PELICANS.logo
    with pytest.raises(ProfileError):
        parse_team({"oops": 1})


@pytest.mark.parametrize("name", ["profile_roster_nop.json", "profile_roster_lsu.json"])
def test_roster(load_fixture, name):
    roster = parse_roster(load_fixture(name))
    assert len(roster) >= 13
    for p in roster.values():
        assert p["name"] and p["headshot"].startswith("https://a.espncdn.com/i/headshots/")
        assert p["position"] in ("G", "F", "C", "PG", "SG", "SF", "PF")
    with pytest.raises(ProfileError):
        parse_roster({"athletes": []})


def test_nba_overview_uses_regular_season(load_fixture):
    avg = parse_overview(load_fixture("profile_overview_nba.json"), "2026-27")
    assert list(avg) == list(AVERAGES)
    assert avg["GP"] == "20" and avg["PTS"] == "6.7" and avg["MIN"] == "25.2"


def test_college_overview_uses_season_label(load_fixture):
    resp = load_fixture("profile_overview_ncaa.json")
    avg = parse_overview(resp, "2026-27")
    assert avg["GP"] == "8" and avg["PTS"] == "16.5" and avg["AST"] == "9.5"
    # Last season's row is never picked for this season.
    assert parse_overview(resp, "2027-28") is None


def test_career_only_gives_no_averages(load_fixture):
    resp = copy.deepcopy(load_fixture("profile_overview_nba.json"))
    resp["statistics"]["splits"] = [s for s in resp["statistics"]["splits"] if s["displayName"] == "Career"]
    assert resp["statistics"]["splits"]
    assert parse_overview(resp, "2026-27") is None
    with pytest.raises(ProfileError):
        parse_overview({}, "2026-27")
