"""Rebuild every possession of a tracked team's game (LSU or the Pelicans)
from ESPN's full play-by-play.

Rules (see the lsu-possessions design, D1-D3, and pelicans-toggle D4):
- A possession ends on a made field goal (after any and-one free throw), the
  last free throw of a trip being made, a defensive rebound by the other team,
  a turnover, or the end of a period (a half in college; a quarter or
  overtime in the NBA). An offensive rebound continues it.
- Points are everything the team scores during it, including free throws.
- Start: def_rebound, live_turnover (a steal), dead_turnover, opp_score,
  period_start (or dead_ball when a team rebound switches possession).
- Context: transition when it started from a defensive rebound or a steal and
  its first action came within TRANSITION_SECS on the game clock.
- Lineup: the five tracked-team players on the floor when it started, tracked
  from the box-score starters and substitutions: college "X subbing in" /
  "X subbing out" plays, or NBA "A enters the game for B" plays (participant 0
  comes in, participant 1 goes out).
- A steal is a separate "Steal" play in college; the NBA only credits it inside
  the turnover's text ("... turnover (X steals)"). Either makes the next
  possession a live-ball turnover.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

TRANSITION_SECS = 8
_FT_ORDER = re.compile(r"(\d+)\s+of\s+(\d+)", re.I)
_ENTERS = re.compile(r"enters the game for", re.I)
_STEALS = re.compile(r"\bsteals?\b", re.I)


def _secs(clock: str) -> float:
    """"M:SS" or, as the NBA shows the last minute, "SS.s"."""
    if ":" not in clock:
        return float(clock)
    m, s = clock.split(":")
    return int(m) * 60 + float(s)


def _is_dead_ball_foul(typ: str) -> bool:
    """A foul that isn't itself a turnover ("PersonalFoul", "Shooting Foul", ...)."""
    return "Foul" in typ and "Turnover" not in typ


def _is_fga(p: dict) -> bool:
    if not p.get("shootingPlay"):
        return False
    pa = p.get("pointsAttempted") or p.get("scoreValue")
    return pa in (2, 3)


def _is_ft(p: dict) -> bool:
    if "free throw" in (p.get("text") or "").lower():
        return True
    return bool(p.get("shootingPlay")) and (p.get("pointsAttempted") or p.get("scoreValue")) == 1


def _ft_is_last(p: dict) -> bool:
    m = _FT_ORDER.search(p.get("text") or "")
    return not m or m.group(1) == m.group(2)


@dataclass
class Possession:
    team: str                 # team id
    half: int
    start: str
    start_clock: float
    lineup: list | None       # five tracked-team athlete ids, sorted (None if not exactly five)
    first_action: float | None = None
    end: str | None = None
    end_clock: float | None = None
    pts: int = 0
    second_chance_pts: int = 0
    fga: int = 0
    fta: int = 0
    tov: int = 0
    oreb: bool = False
    plays: list = field(default_factory=list)

    def act(self, clock: float):
        if self.first_action is None:
            self.first_action = clock

    def context(self) -> str:
        if self.start in ("def_rebound", "live_turnover") and self.first_action is not None \
                and self.start_clock - self.first_action <= TRANSITION_SECS:
            return "transition"
        return "half_court"


@dataclass
class GamePossessions:
    possessions: list
    play_possession: dict      # play index -> possession index
    flagged: int               # possessions whose tracked-team lineup wasn't exactly five players
    points: dict               # team id -> possession points


def build_possessions(summary: dict, lsu_id: str = "99") -> GamePossessions:
    plays = summary.get("plays") or []
    comp = summary["header"]["competitions"][0]
    team_ids = [str(c["team"]["id"]) for c in comp["competitors"]]
    other = {team_ids[0]: team_ids[1], team_ids[1]: team_ids[0]} if len(team_ids) == 2 else {}

    on_floor = set()
    for t in summary.get("boxscore", {}).get("players", []):
        if str(t["team"]["id"]) != lsu_id:
            continue
        for a in t["statistics"][0]["athletes"]:
            if a.get("starter"):
                on_floor.add(str(a["athlete"]["id"]))

    out: list[Possession] = []
    play_poss: dict[int, int] = {}
    cur: Possession | None = None
    pending_close = False          # made FG waiting to see whether an and-one follows
    pending_start = None           # (team, start, clock) for a possession not yet begun
    half = None

    def lineup():
        return sorted(on_floor) if len(on_floor) == 5 else None

    def close(end: str, clock: float):
        nonlocal cur
        if cur is not None:
            cur.end = end
            cur.end_clock = clock
            out.append(cur)
        cur = None

    def open_(team: str, start: str, clock: float, per: int):
        nonlocal cur
        cur = Possession(team=team, half=per, start=start, start_clock=clock, lineup=lineup())

    def ensure(team: str, clock: float, per: int, start_default: str = "period_start"):
        """Make sure `team` has the ball, starting a possession if needed."""
        nonlocal pending_start
        if cur is not None and cur.team == team:
            return
        if cur is not None:
            close("change", clock)
        if pending_start and pending_start[0] == team:
            open_(team, pending_start[1], pending_start[2], per)
        else:
            open_(team, start_default if half_fresh else "dead_ball", clock, per)
        pending_start = None

    half_fresh = True
    for i, p in enumerate(plays):
        typ = p.get("type", {}).get("text", "")
        text = p.get("text") or ""
        team = str(p.get("team", {}).get("id", "")) or None
        per = p.get("period", {}).get("number")
        clock = _secs(p.get("clock", {}).get("displayValue", "0:00"))

        if per != half:
            if cur is not None:
                close("period_end", 0.0)
            half, half_fresh, pending_close, pending_start = per, True, False, None

        if typ == "Substitution":
            if team == lsu_id:
                ids = [str(x.get("athlete", {}).get("id", "")) for x in (p.get("participants") or [])]
                if _ENTERS.search(text) and len(ids) >= 2:
                    on_floor.discard(ids[1])     # NBA: "A enters the game for B"
                    on_floor.add(ids[0])
                elif ids and "subbing in" in text:
                    on_floor.add(ids[0])
                elif ids and "subbing out" in text:
                    on_floor.discard(ids[0])
            continue
        if typ in ("End Period", "End Game"):
            close("period_end", clock)
            pending_close, pending_start = False, None
            continue

        ft = _is_ft(p)
        # A made basket ends the possession unless an and-one free throw follows.
        if pending_close and not (ft and cur is not None and team == cur.team):
            if _is_dead_ball_foul(typ) or "Timeout" in typ or "TimeOut" in typ \
                    or "Challenge" in typ:
                pass   # dead-ball events don't decide yet
            else:
                scorer = cur.team
                close("made_fg", cur.end_clock if cur.end_clock is not None else clock)
                pending_close = False
                pending_start = (other.get(scorer), "opp_score", clock_made)

        if _is_fga(p) and team:
            ensure(team, clock, per)
            half_fresh = False
            cur.act(clock)
            cur.fga += 1
            play_poss[i] = len(out)
            if p.get("scoringPlay"):
                pts = int(p.get("scoreValue") or 0)
                cur.pts += pts
                if cur.oreb:
                    cur.second_chance_pts += pts
                pending_close = True
                clock_made = clock
                cur.end_clock = clock
            continue

        if ft and team:
            pending_close = False
            ensure(team, clock, per)
            half_fresh = False
            cur.act(clock)
            cur.fta += 1
            play_poss[i] = len(out)
            if p.get("scoringPlay"):
                pts = int(p.get("scoreValue") or 1)
                cur.pts += pts
                if cur.oreb:
                    cur.second_chance_pts += pts
                if _ft_is_last(p):
                    close("made_ft", clock)
                    pending_start = (other.get(team), "opp_score", clock)
            continue

        if typ == "Defensive Rebound" and team:
            if cur is not None and cur.team != team:
                close("miss", clock)
            if cur is None or cur.team != team:
                open_(team, "def_rebound", clock, per)
                pending_start = None
            half_fresh = False
            continue

        if typ == "Offensive Rebound" and team:
            ensure(team, clock, per)
            half_fresh = False
            cur.oreb = True
            continue

        if typ == "Dead Ball Rebound" and team:
            # A team rebound: possession goes to (or stays with) that team.
            if cur is None or cur.team != team:
                if cur is not None:
                    close("miss", clock)
                open_(team, "dead_ball", clock, per)
                pending_start = None
            half_fresh = False
            continue

        if "Turnover" in typ and team:
            ensure(team, clock, per)
            half_fresh = False
            cur.act(clock)
            cur.tov += 1
            close("turnover", clock)
            # NBA steals appear only in the turnover's text.
            start = "live_turnover" if _STEALS.search(text) else "dead_turnover"
            pending_start = (other.get(team), start, clock)
            continue

        if typ == "Steal" and team:
            if pending_start and pending_start[0] == team:
                pending_start = (team, "live_turnover", pending_start[2])
            continue

        if _is_dead_ball_foul(typ) and cur is not None:
            cur.act(clock)
            continue
        # Blocks, timeouts, jump balls, challenges and technical fouls don't change possession.

    if cur is not None:
        close("period_end", 0.0)

    points: dict[str, int] = {t: 0 for t in team_ids}
    flagged = 0
    for poss in out:
        points[poss.team] = points.get(poss.team, 0) + poss.pts
        if poss.lineup is None:
            flagged += 1
    return GamePossessions(possessions=out, play_possession=play_poss, flagged=flagged, points=points)


def final_scores(summary: dict) -> dict:
    comp = summary["header"]["competitions"][0]
    return {str(c["team"]["id"]): int(c["score"]) for c in comp["competitors"] if c.get("score") not in (None, "")}


def reconcile(game: GamePossessions, scores: dict) -> str | None:
    """None when every team's possession points equal its final score, else a reason."""
    bad = [f"team {t}: possessions {game.points.get(t, 0)} vs final {s}"
           for t, s in sorted(scores.items()) if game.points.get(t, 0) != s]
    return "points don't reconcile (" + "; ".join(bad) + ")" if bad else None


def records(game: GamePossessions, team_id: str = "99", code: str = "LSU") -> list[dict]:
    """JSON-ready possession records for storage: the tracked team's rows are
    labelled `code` ("LSU", "NOP") and the opponent's "OPP"."""
    out = []
    for i, p in enumerate(game.possessions):
        out.append({
            "i": i,
            "team": code if p.team == team_id else "OPP",
            "half": p.half,
            "start_clock": p.start_clock,
            "end_clock": p.end_clock,
            "secs": round(max(0.0, p.start_clock - (p.end_clock or 0.0)), 1),
            "start": p.start,
            "context": p.context(),
            "oreb": p.oreb,
            "end": p.end,
            "pts": p.pts,
            "second_chance_pts": p.second_chance_pts,
            "fga": p.fga,
            "fta": p.fta,
            "tov": p.tov,
            "lineup": p.lineup,
        })
    return out
