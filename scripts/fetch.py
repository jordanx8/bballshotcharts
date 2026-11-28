#!/usr/bin/env python3
"""Fetch LSU and SEC shot data from ESPN into data/.

Usage:
  python3 scripts/fetch.py --season 2027           # 2026-27 season
  python3 scripts/fetch.py --season 2027 --dry-run # show what would be fetched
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
    BASELINE_CONFERENCES,
    LSU_ID,
    SourceFormatError,
    parse_game,
    parse_schedule,
    parse_standings,
    team_conferences,
)
from shotdata.store import SeasonStore, game_payload, membership_hash  # noqa: E402

BASE = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball"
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


def fetch_membership(client: "Client", season: int) -> dict:
    """{conf: [team ids]} for every baseline conference, or MembershipError."""
    membership = {}
    for conf, group in BASELINE_CONFERENCES.items():
        try:
            resp = client.get(f"{STANDINGS}?group={group}&season={season}")
            membership[conf] = parse_standings(resp, conf)
        except FetchError as e:
            raise MembershipError(f"could not fetch {conf} standings: {e}") from None
        except SourceFormatError as e:
            raise MembershipError(str(e)) from None
    return membership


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


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--season", type=int, default=None,
                    help="ESPN season year (the year the season ends); default: current season")
    ap.add_argument("--data-dir", type=Path, default=DEFAULT_DATA)
    ap.add_argument("--dry-run", action="store_true", help="print planned fetches; write nothing")
    args = ap.parse_args(argv)

    today = datetime.now(timezone.utc).date()
    season = args.season or default_season(today)
    store = SeasonStore(args.data_dir, season)
    client = Client()

    try:
        membership = fetch_membership(client, season)
    except MembershipError as e:
        print(f"ERROR: {e}. No files were changed.", file=sys.stderr)
        return 2
    team_conf = team_conferences(membership)
    mhash = membership_hash(membership)
    print(f"season {season}: baseline teams " +
          ", ".join(f"{c} {len(ids)}" for c, ids in membership.items()) +
          f" = {len(team_conf)}")

    scheduled = {}
    for team_id in sorted(team_conf, key=int):
        sched = client.get(f"{BASE}/teams/{team_id}/schedule?season={season}")
        for g in parse_schedule(sched):
            scheduled.setdefault(g.id, g)   # games between baseline teams appear twice
    index = store.game_index()
    picks = select_games(scheduled, index, today,
                         is_current=lambda gid: store.is_current(gid, mhash))

    completed = sum(1 for g in scheduled.values() if g.completed)
    upgrades = sum(1 for gid in picks if index.get(gid, {}).get("processed")
                   and not store.is_current(gid, mhash))
    print(f"{len(scheduled)} games on baseline schedules, {completed} completed, "
          f"{len(index)} already indexed, {len(picks)} to fetch ({upgrades} format/membership upgrades)")
    if args.dry_run:
        lsu = sum(1 for gid in picks if LSU_ID in scheduled[gid].team_ids)
        print(f"dry run: would fetch {len(picks)} games ({lsu} LSU games); nothing written")
        return 0

    payloads = {}
    failures = 0
    for i, gid in enumerate(picks, 1):
        g = scheduled[gid]
        entry = {"id": gid, "date": g.date, "team_ids": sorted(g.team_ids),
                 "processed": False, "reason": None}
        try:
            summary = client.get(f"{BASE}/summary?event={gid}")
            result = parse_game(summary, team_conf)
        except FetchError as e:
            entry["reason"] = f"fetch failed: {e}"
        except SourceFormatError as e:
            print(f"ERROR: game {gid} has an unexpected format: {e}. No files were changed.",
                  file=sys.stderr)
            return 2
        else:
            if result.has_plays:
                entry["processed"] = True
                payloads[gid] = game_payload(result, mhash)
            else:
                entry["reason"] = "no plays"
        if not entry["processed"]:
            failures += 1
            print(f"  game {gid} ({g.date}) not processed: {entry['reason']}")
        index[gid] = entry
        if i % 25 == 0:
            print(f"  {i}/{len(picks)} games fetched")

    outputs = store.build_outputs(index, payloads, membership)
    written = store.write_outputs(outputs)
    meta = json.loads((args.data_dir / "meta.json").read_text())["seasons"][str(season)]
    print(f"done: {len(payloads)} games processed, {failures} not processed, "
          f"{client.requests} requests, {len(written)} files changed")
    for bid, b in meta["baselines"].items():
        print(f"  baseline {bid}: {b['games']} games, {b['fga']} shots, {b['excluded']} without location")
    return 0


if __name__ == "__main__":
    sys.exit(main())
