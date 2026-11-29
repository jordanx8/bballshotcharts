"""The two teams the site covers, and the league facts that differ between them.

The fetcher uses this registry directly; the site reads the same facts from
data/teams.json, which the fetcher writes from `registry_json()`.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field

ESPN_SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball"


@dataclass(frozen=True)
class League:
    id: str
    name: str
    base: str                 # ESPN site API base for this league
    data_subdir: str          # "" = data/, "nba" = data/nba/
    period: str               # "half" or "quarter"
    periods: int              # regulation periods
    baselines: tuple          # baseline ids, menu order; the first is the default
    court: dict = field(default_factory=dict)   # site court/zone geometry (feet)
    regular_season_only: bool = False
    # The NBA no longer counts missed end-of-period heaves as field-goal attempts.
    counts_missed_heaves: bool = True


@dataclass(frozen=True)
class Team:
    id: str                   # short id used in URLs and folder names
    espn_id: str
    name: str
    short: str
    code: str                 # possession "team" label for this team's rows
    league: League
    logo: str = ""            # ESPN logo for light backgrounds
    logo_dark: str = ""       # ESPN logo for dark backgrounds


NCAAM = League(
    id="ncaam", name="NCAA men's", base=f"{ESPN_SITE}/mens-college-basketball", data_subdir="",
    period="half", periods=2, baselines=("power", "d1", "sec"),
    court={"arc3": 22.1458, "corner3": 21.6563, "laneHalf": 6, "cornerBreak": 4.6},
)
NBA = League(
    id="nba", name="NBA", base=f"{ESPN_SITE}/nba", data_subdir="nba",
    period="quarter", periods=4, baselines=("nba",),
    # The corner segment meets the arc where sqrt(23.75^2 - 22^2) ~ 8.95 ft from the rim.
    court={"arc3": 23.75, "corner3": 22.0, "laneHalf": 8, "cornerBreak": 8.9},
    regular_season_only=True,
    counts_missed_heaves=False,
)

LOGOS = "https://a.espncdn.com/i/teamlogos"
LSU = Team(id="lsu", espn_id="99", name="LSU Tigers", short="LSU", code="LSU", league=NCAAM,
           logo=f"{LOGOS}/ncaa/500/99.png", logo_dark=f"{LOGOS}/ncaa/500-dark/99.png")
PELICANS = Team(id="nop", espn_id="3", name="New Orleans Pelicans", short="Pelicans", code="NOP", league=NBA,
                logo=f"{LOGOS}/nba/500/no.png", logo_dark=f"{LOGOS}/nba/500-dark/no.png")

TEAMS = {t.id: t for t in (LSU, PELICANS)}
DEFAULT_TEAM = LSU.id


def registry() -> dict:
    """The registry as plain data, as published in data/teams.json."""
    leagues = {lg.id: lg for lg in (t.league for t in TEAMS.values())}
    return {
        "default": DEFAULT_TEAM,
        "teams": {
            t.id: {"name": t.name, "short": t.short, "code": t.code, "espn_id": t.espn_id,
                   "league": t.league.id, "logo": t.logo, "logo_dark": t.logo_dark,
                   "data": "data" + (f"/{t.league.data_subdir}" if t.league.data_subdir else "")}
            for t in TEAMS.values()
        },
        "leagues": {
            lg.id: {"name": lg.name, "period": lg.period, "periods": lg.periods,
                    "baselines": list(lg.baselines), "court": lg.court}
            for lg in leagues.values()
        },
    }


def registry_json() -> str:
    return json.dumps(registry(), sort_keys=True, indent=2) + "\n"
