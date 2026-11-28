"""Parse ESPN men's college basketball JSON into shot records.

Coordinates from ESPN are integer feet: x runs 0..50 across the court with the
rim at x=25, and y is feet from the rim toward half court, folded onto one half.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

LSU_ID = "99"

# Conferences whose teams make up the baseline, keyed by short id -> ESPN group id.
# Membership is read from ESPN standings each season (see parse_standings).
BASELINE_CONFERENCES = {
    "ACC": 2,
    "BE": 4,
    "B10": 7,
    "B12": 8,
    "SEC": 23,
}

# The rim sits 5.25 ft in front of the baseline; the full court is 94 ft long.
COORD_X_RANGE = (0, 50)
COORD_Y_RANGE = (-5.25, 94 - 5.25)

LOCAL_TZ = ZoneInfo("America/Chicago")


class SourceFormatError(Exception):
    """ESPN returned a response without a field the parser depends on."""


def _require(obj, path: str):
    """Walk a dotted path (list indexes allowed) and raise if any step is missing."""
    cur = obj
    for part in path.split("."):
        try:
            cur = cur[int(part)] if part.isdigit() else cur[part]
        except (KeyError, IndexError, TypeError):
            raise SourceFormatError(f"missing field '{path}'") from None
    return cur


def _local_date(iso: str) -> str:
    dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return dt.astimezone(LOCAL_TZ).date().isoformat()


def valid_coordinate(coord) -> bool:
    if not isinstance(coord, dict):
        return False
    x, y = coord.get("x"), coord.get("y")
    if not isinstance(x, (int, float)) or not isinstance(y, (int, float)):
        return False
    return (COORD_X_RANGE[0] <= x <= COORD_X_RANGE[1]
            and COORD_Y_RANGE[0] <= y <= COORD_Y_RANGE[1])


@dataclass
class ScheduledGame:
    id: str
    date: str          # local calendar date, YYYY-MM-DD
    start: str         # ISO start time from ESPN
    completed: bool
    team_ids: tuple    # both competitors' team ids


def parse_schedule(schedule: dict) -> list[ScheduledGame]:
    games = []
    for ev in _require(schedule, "events"):
        comp = _require(ev, "competitions.0")
        competitors = _require(comp, "competitors")
        games.append(ScheduledGame(
            id=str(_require(ev, "id")),
            date=_local_date(_require(ev, "date")),
            start=_require(ev, "date"),
            completed=bool(_require(comp, "status.type.completed")),
            team_ids=tuple(str(_require(c, "team.id")) for c in competitors),
        ))
    return games


@dataclass
class GameResult:
    game_id: str
    date: str
    teams: dict                      # team id -> {"abbr", "name", "home_away"}
    lsu_shots: list = field(default_factory=list)
    cells: dict = field(default_factory=dict)      # conf -> {"x,y,pa": [fga, fgm, pts]}
    fga: dict = field(default_factory=dict)        # conf -> attempts
    excluded: dict = field(default_factory=dict)   # conf -> attempts without a valid location
    has_plays: bool = True


def parse_standings(standings: dict, conf: str) -> list[str]:
    """Team ids listed in one conference's ESPN standings response."""
    try:
        entries = standings["standings"]["entries"]
    except (KeyError, TypeError):
        raise SourceFormatError(f"{conf} standings: missing field 'standings.entries'") from None
    ids = []
    for e in entries:
        try:
            ids.append(str(e["team"]["id"]))
        except (KeyError, TypeError):
            raise SourceFormatError(f"{conf} standings: missing field 'team.id'") from None
    if not ids:
        raise SourceFormatError(f"{conf} standings list no teams")
    return sorted(set(ids), key=int)


def team_conferences(membership: dict) -> dict:
    """{conf: [team ids]} -> {team id: conf}."""
    return {tid: conf for conf, ids in membership.items() for tid in ids}


def _athlete_names(summary: dict) -> dict:
    names = {}
    for team in summary.get("boxscore", {}).get("players", []):
        for group in team.get("statistics", []):
            for a in group.get("athletes", []):
                ath = a.get("athlete", {})
                if "id" in ath:
                    names[str(ath["id"])] = ath.get("displayName")
    return names


def points_attempted(play: dict):
    """2 or 3 for a field-goal attempt, otherwise None.

    Uses `pointsAttempted`; some games report 0 there on every shot, and then
    `scoreValue` (which carries the attempt's value on makes and misses) is used.
    """
    if not play.get("shootingPlay"):
        return None
    pa = play.get("pointsAttempted")
    if not pa:
        pa = play.get("scoreValue")
    return pa if pa in (2, 3) else None


def parse_game(summary: dict, team_conf: dict, lsu_id: str = LSU_ID) -> GameResult:
    """team_conf maps team id -> baseline conference; other teams are ignored."""
    comp = _require(summary, "header.competitions.0")
    game_id = str(_require(comp, "id"))
    neutral = bool(comp.get("neutralSite", False))
    teams = {}
    for c in _require(comp, "competitors"):
        tid = str(_require(c, "team.id"))
        teams[tid] = {
            "abbr": _require(c, "team.abbreviation"),
            "name": _require(c, "team.displayName"),
            "home_away": "neutral" if neutral else _require(c, "homeAway"),
        }
    result = GameResult(game_id=game_id, date=_local_date(_require(comp, "date")), teams=teams)

    plays = summary.get("plays") or []
    if not plays:
        result.has_plays = False
        return result

    names = _athlete_names(summary)
    opponent = next((t for tid, t in teams.items() if tid != lsu_id), None)

    for seq, play in enumerate(plays):
        pa = points_attempted(play)
        if pa is None:
            continue
        team_id = str(_require(play, "team.id"))
        made = bool(_require(play, "scoringPlay"))
        pts = int(_require(play, "scoreValue")) if made else 0
        coord = play.get("coordinate")
        has_coord = valid_coordinate(coord)

        conf = team_conf.get(team_id)
        if conf is not None:
            result.fga[conf] = result.fga.get(conf, 0) + 1
            result.excluded.setdefault(conf, 0)
            if has_coord:
                key = f"{int(coord['x'])},{int(coord['y'])},{pa}"
                cell = result.cells.setdefault(conf, {}).setdefault(key, [0, 0, 0])
                cell[0] += 1
                cell[1] += int(made)
                cell[2] += pts
            else:
                result.excluded[conf] += 1

        if team_id == lsu_id:
            participants = _require(play, "participants")
            shooter_id = str(_require(participants, "0.athlete.id"))
            assister_id = (str(participants[1]["athlete"]["id"])
                           if len(participants) > 1 and made else None)
            result.lsu_shots.append({
                "game_id": game_id,
                "seq": seq,
                "date": result.date,
                "opponent": opponent["abbr"] if opponent else None,
                "opponent_name": opponent["name"] if opponent else None,
                "home_away": teams[lsu_id]["home_away"] if lsu_id in teams else None,
                "half": int(_require(play, "period.number")),
                "clock": _require(play, "clock.displayValue"),
                "shooter_id": shooter_id,
                "shooter": names.get(shooter_id),
                "assister_id": assister_id,
                "assister": names.get(assister_id) if assister_id else None,
                "x": int(coord["x"]) if has_coord else None,
                "y": int(coord["y"]) if has_coord else None,
                "pa": pa,
                "made": made,
                "pts": pts,
                "shot_type": play.get("type", {}).get("text"),
                "desc": play.get("text"),
            })
    return result


def box_score_totals(summary: dict, team_id: str) -> dict:
    """FGM/FGA and 3PM/3PA for a team from the boxscore, for verification."""
    for t in _require(summary, "boxscore.teams"):
        if str(_require(t, "team.id")) != team_id:
            continue
        stats = {s["name"]: s["displayValue"] for s in t.get("statistics", [])}
        fgm, fga = stats["fieldGoalsMade-fieldGoalsAttempted"].split("-")
        tpm, tpa = stats["threePointFieldGoalsMade-threePointFieldGoalsAttempted"].split("-")
        return {"fgm": int(fgm), "fga": int(fga), "tpm": int(tpm), "tpa": int(tpa)}
    raise SourceFormatError(f"team {team_id} missing from boxscore.teams")
