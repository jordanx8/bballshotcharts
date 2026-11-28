import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

FIXTURES = ROOT / "tests" / "fixtures"


@pytest.fixture
def load_fixture():
    def _load(name):
        return json.loads((FIXTURES / name).read_text())
    return _load


SEC_IDS = [e["team"]["id"] for e in
           json.loads((FIXTURES / "standings_sec.json").read_text())["standings"]["entries"]]
KANSAS = "2305"   # a Big 12 team, used to re-label the fixture's opponent
OPPONENT = "2443"  # New Orleans, the fixture game's non-power opponent
SDSU, BOISE = "21", "68"   # two Mountain West teams, for non-power D1 games


@pytest.fixture
def membership():
    """Baseline membership: real SEC list plus one Big 12 team."""
    return {"ACC": ["52"], "BE": ["41"], "B10": ["356"], "B12": [KANSAS], "SEC": list(SEC_IDS),
            "MWEST": [SDSU, BOISE]}


@pytest.fixture
def team_conf(membership):
    from shotdata.espn import team_conferences
    return team_conferences(membership)


def relabel_team(summary, old, new):
    """Re-label one team id throughout a summary (header, boxscore, plays)."""
    for c in summary["header"]["competitions"][0]["competitors"]:
        if c["id"] == old:
            c["id"] = new
            c["team"]["id"] = new
            c["team"]["abbreviation"] = "KU"
            c["team"]["displayName"] = "Kansas Jayhawks"
    for t in summary["boxscore"]["players"] + summary["boxscore"]["teams"]:
        if t["team"]["id"] == old:
            t["team"]["id"] = new
    for p in summary["plays"]:
        if p.get("team", {}).get("id") == old:
            p["team"]["id"] = new
    return summary


def conf_fga(counts, conf):
    """Attempts for a conference summed across positions ({conf: {pos: n}})."""
    return sum(counts.get(conf, {}).values())


def conf_cells(cells, conf):
    """A conference's cells merged across positions ({conf: {pos: {key: [a, m, p]}}})."""
    out = {}
    for by_key in cells.get(conf, {}).values():
        for key, (a, m, p) in by_key.items():
            t = out.setdefault(key, [0, 0, 0])
            t[0] += a
            t[1] += m
            t[2] += p
    return out
