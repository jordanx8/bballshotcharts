#!/usr/bin/env python3
"""Fetch LSU + Division I and Pelicans + NBA shot data from ESPN into data/.

Usage:
  python3 scripts/fetch.py --season 2027           # 2026-27 season, both leagues
  python3 scripts/fetch.py --season 2027 --dry-run # show what would be fetched
  python3 scripts/fetch.py --league nba            # only the NBA (Pelicans + NBA baseline)
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from shotdata.espn import (  # noqa: E402
    D1_GROUP,
    REGULAR_SEASON,
    SourceFormatError,
    parse_game,
    parse_nba_teams,
    parse_schedule,
    parse_d1_standings,
    team_conferences,
)
from shotdata.possessions import build_possessions, final_scores, reconcile, records  # noqa: E402
from shotdata.profiles import ProfileError, parse_overview, parse_roster, parse_team  # noqa: E402
from shotdata.store import NBA_CONFERENCE, SeasonStore, dumps, game_payload, membership_hash  # noqa: E402
from shotdata.teams import LSU, PELICANS, Team, registry_json  # noqa: E402

BASE = LSU.league.base
NBA_BASE = PELICANS.league.base
ATHLETES = "https://site.web.api.espn.com/apis/common/v3/sports/basketball"
STANDINGS = "https://site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings"
MIN_INTERVAL = 0.34          # about 3 requests per second
REFETCH_DAYS = 3
RETRIES = 4

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA = ROOT / "data"


class FetchError(Exception):
    pass


class Client:
    def __init__(self):
        self._last = 0.0
        self.requests = 0

    def get(self, url: str) -> dict:
        for attempt in range(RETRIES + 1):
            wait = MIN_INTERVAL - (time.monotonic() - self._last)
            if wait > 0:
                time.sleep(wait)
            self._last = time.monotonic()
            self.requests += 1
            try:
                # ESPN returns 403 for custom User-Agent strings; urllib's default is accepted.
                with urllib.request.urlopen(url, timeout=30) as resp:
                    return json.load(resp)
            except urllib.error.HTTPError as e:
                if e.code != 429 and e.code < 500:
                    raise FetchError(f"HTTP {e.code}") from None
                err = f"HTTP {e.code}"
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
                err = type(e).__name__
            if attempt < RETRIES:
                time.sleep(2 ** attempt)
        raise FetchError(f"{err} after {RETRIES + 1} attempts")


def default_season(today: date) -> int:
    """ESPN names a season by the year it ends: Nov 2026 -> 2027."""
    return today.year + 1 if today.month >= 7 else today.year


class MembershipError(Exception):
    pass


def fetch_membership(client: "Client", season: int) -> tuple[dict, dict]:
    """All Division I conferences in one request: ({conf: [team ids]}, {conf: group id})."""
    try:
        resp = client.get(f"{STANDINGS}?group={D1_GROUP}&season={season}")
    except FetchError as e:
        raise MembershipError(f"could not fetch Division I standings: {e}") from None
    try:
        return parse_d1_standings(resp)
    except SourceFormatError as e:
        raise MembershipError(str(e)) from None


def fetch_nba_membership(client: "Client") -> tuple[dict, dict]:
    """All 30 NBA teams in one request, as a single-"conference" membership."""
    try:
        resp = client.get(f"{NBA_BASE}/teams")
    except FetchError as e:
        raise MembershipError(f"could not fetch the NBA team list: {e}") from None
    try:
        return {NBA_CONFERENCE: parse_nba_teams(resp)}, {NBA_CONFERENCE: None}
    except SourceFormatError as e:
        raise MembershipError(str(e)) from None


def process_game(summary: dict, team_conf: dict, mhash: str, team: Team = LSU):
    """Parse one game. Returns (payload or None, reason or None, flagged lineups).

    The tracked team's games also get their possessions rebuilt; a game whose
    possession points don't match the final score is withheld instead of published.
    """
    result = parse_game(summary, team_conf, team.espn_id, team.league.counts_missed_heaves)
    if not result.has_plays:
        return None, "no plays", 0
    possessions = None
    flagged = 0
    if team.espn_id in result.teams:
        game = build_possessions(summary, team.espn_id)
        reason = reconcile(game, final_scores(summary))
        if reason:
            return None, reason, 0
        for shot in result.lsu_shots:
            shot["possession"] = game.play_possession.get(shot["seq"])
        possessions = records(game, team.espn_id, team.code)
        flagged = game.flagged
    return game_payload(result, mhash, possessions, team), None, flagged


def select_games(scheduled: dict, index: dict, today: date, is_current=lambda gid: True) -> list[str]:
    """Completed games that are new, failed last time, recent, or stored in an old format."""
    cutoff = (today - timedelta(days=REFETCH_DAYS)).isoformat()
    picks = []
    for gid, g in scheduled.items():
        if not g.completed:
            continue
        prior = index.get(gid)
        if (prior is None or not prior.get("processed") or g.date >= cutoff
                or not is_current(gid)):
            picks.append(gid)
    return sorted(picks, key=lambda gid: (scheduled[gid].date, gid))


def run_league(client: "Client", team: Team, data_dir: Path, season: int, today: date,
               dry_run: bool) -> int:
    """Fetch one league's season for its tracked team. 0 on success, 2 on a hard stop."""
    league = team.league
    store = SeasonStore(data_dir, season, team)
    try:
        if league.id == "nba":
            membership, groups = fetch_nba_membership(client)
        else:
            membership, groups = fetch_membership(client, season)
    except MembershipError as e:
        print(f"ERROR: {e}. No files were changed.", file=sys.stderr)
        return 2
    team_conf = team_conferences(membership)
    mhash = membership_hash(membership)
    if league.id == "nba":
        print(f"NBA season {season}: {len(team_conf)} teams")
    else:
        print(f"season {season}: {len(membership)} Division I conferences, {len(team_conf)} teams "
              f"(power: " + ", ".join(f"{c} {len(membership[c])}" for c in ("ACC", "BE", "B10", "B12", "SEC")) + ")")

    scheduled = {}
    extra = f"&seasontype={REGULAR_SEASON}" if league.regular_season_only else ""
    for team_id in sorted(team_conf, key=int):
        sched = client.get(f"{league.base}/teams/{team_id}/schedule?season={season}{extra}")
        for g in parse_schedule(sched):
            if league.regular_season_only and g.season_type != REGULAR_SEASON:
                continue   # preseason and playoff games are never fetched
            scheduled.setdefault(g.id, g)   # games between baseline teams appear twice
    index = store.game_index()
    picks = select_games(scheduled, index, today,
                         is_current=lambda gid: store.is_current(gid, mhash))

    completed = sum(1 for g in scheduled.values() if g.completed)
    upgrades = sum(1 for gid in picks if index.get(gid, {}).get("processed")
                   and not store.is_current(gid, mhash))
    print(f"{len(scheduled)} games on baseline schedules, {completed} completed, "
          f"{len(index)} already indexed, {len(picks)} to fetch ({upgrades} format/membership upgrades)")
    profiles = season == default_season(today)
    if dry_run:
        mine = sum(1 for gid in picks if team.espn_id in scheduled[gid].team_ids)
        print(f"dry run: would fetch {len(picks)} games ({mine} {team.short} games); nothing written")
        if profiles:
            print(f"dry run: would also fetch the {team.short} team, roster and player season averages")
        return 0

    payloads = {}
    failures = 0
    flagged_total = 0
    for i, gid in enumerate(picks, 1):
        g = scheduled[gid]
        entry = {"id": gid, "date": g.date, "team_ids": sorted(g.team_ids),
                 "processed": False, "reason": None}
        if league.regular_season_only:
            entry["season_type"] = g.season_type
        try:
            summary = client.get(f"{league.base}/summary?event={gid}")
            payload, reason, flagged = process_game(summary, team_conf, mhash, team)
        except FetchError as e:
            entry["reason"] = f"fetch failed: {e}"
        except SourceFormatError as e:
            print(f"ERROR: game {gid} has an unexpected format: {e}. No files were changed.",
                  file=sys.stderr)
            return 2
        else:
            if payload is not None:
                entry["processed"] = True
                payloads[gid] = payload
                flagged_total += flagged
            else:
                entry["reason"] = reason
        if not entry["processed"]:
            failures += 1
            print(f"  game {gid} ({g.date}) not processed: {entry['reason']}")
        index[gid] = entry
        if i % 25 == 0:
            print(f"  {i}/{len(picks)} games fetched")

    outputs = store.build_outputs(index, payloads, membership, groups=groups)
    written = store.write_outputs(outputs)
    meta = json.loads((store.data_dir / "meta.json").read_text())["seasons"][str(season)]
    print(f"done: {len(payloads)} games processed, {failures} not processed, "
          f"{client.requests} requests, {len(written)} files changed")
    print(f"  {team.short} possessions: {meta.get(f'{team.id}_possessions', 0)} "
          f"({flagged_total} without five {team.short} players on the floor in games fetched this run)")
    for bid, b in meta["baselines"].items():
        print(f"  baseline {bid}: {b['games']} games, {b['fga']} shots, {b['excluded']} without location")
    if profiles:   # ESPN's team and player endpoints only describe the current season
        fetch_profiles(client, team, store.season_dir, season)
    return 0


def season_label(season: int) -> str:
    """2027 -> "2026-27", the label ESPN gives a college season's row."""
    return f"{season - 1}-{str(season)[2:]}"


def _write_if_changed(path: Path, data: dict, now: str) -> bool:
    """Write {as_of, **data} unless the file already holds the same data."""
    try:
        old = json.loads(path.read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        old = None
    if old is not None and {k: v for k, v in old.items() if k != "as_of"} == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(dumps({"as_of": now, **data}))
    return True


def fetch_profiles(client: "Client", team: Team, season_dir: Path, season: int) -> None:
    """Team record/standing and player headshots/averages for the current season.

    Every failure here is a warning: the previous file stays and the run goes on.
    """
    league_path = team.league.base.rsplit("/", 1)[1]
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    team_dir = season_dir / team.id
    try:
        info = parse_team(client.get(f"{team.league.base}/teams/{team.espn_id}"))
        if _write_if_changed(team_dir / "team.json", info, now):
            print(f"  {team.short} record: {info['record']} · {info['standing']}")
    except (FetchError, ProfileError) as e:
        print(f"WARNING: {team.short} team profile not updated: {e}", file=sys.stderr)

    try:
        roster = parse_roster(client.get(f"{team.league.base}/teams/{team.espn_id}/roster"))
    except (FetchError, ProfileError) as e:
        print(f"WARNING: {team.short} player profiles not updated: {e}", file=sys.stderr)
        return
    try:
        previous = json.loads((team_dir / "players.json").read_text()).get("players", {})
    except (FileNotFoundError, json.JSONDecodeError):
        previous = {}
    try:
        shots = json.loads((team_dir / "shots.json").read_text())["shots"]
    except (FileNotFoundError, json.JSONDecodeError, KeyError):
        shots = []
    players = {pid: dict(p) for pid, p in roster.items()}
    for s in shots:   # shooters who have left the roster still get a card
        if s.get("shooter_id") and s["shooter_id"] not in players:
            players[s["shooter_id"]] = {"name": s.get("shooter"), "jersey": None, "position": None, "headshot": None}
    label = season_label(season)
    missing = 0
    for pid in sorted(players, key=int):
        try:
            avg = parse_overview(client.get(f"{ATHLETES}/{league_path}/athletes/{pid}/overview"), label)
        except (FetchError, ProfileError):
            avg = (previous.get(pid) or {}).get("averages")   # keep what we had
            missing += 1
        players[pid]["averages"] = avg
    if missing:
        print(f"WARNING: {missing} {team.short} player overview(s) failed; kept their previous averages",
              file=sys.stderr)
    _write_if_changed(team_dir / "players.json", {"season_label": label, "players": players}, now)
    print(f"  {team.short} players: {len(players)} "
          f"({sum(1 for p in players.values() if p['averages'])} with season averages)")


def write_registry(data_dir: Path) -> None:
    """Publish the team registry for the site (only rewritten when it changed)."""
    path = Path(data_dir) / "teams.json"
    text = registry_json()
    if not path.exists() or path.read_text() != text:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--season", type=int, default=None,
                    help="ESPN season year (the year the season ends); default: current season")
    ap.add_argument("--league", choices=("ncaam", "nba"), default=None,
                    help="fetch only one league (default: college first, then the NBA)")
    ap.add_argument("--data-dir", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--dry-run", action="store_true", help="print planned fetches; write nothing")
    args = ap.parse_args(argv)

    today = datetime.now(timezone.utc).date()
    season = args.season or default_season(today)
    client = Client()
    teams = [t for t in (LSU, PELICANS) if args.league in (None, t.league.id)]
    for team in teams:
        # A league that stops leaves the other league's files untouched and fails the run.
        code = run_league(client, team, args.data_dir, season, today, args.dry_run)
        if code:
            return code
    if not args.dry_run:
        write_registry(args.data_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
