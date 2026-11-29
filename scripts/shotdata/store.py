"""On-disk data layout and deterministic rebuilds.

<root>/                        data/ for LSU (college), data/nba/ for the Pelicans
  meta.json
  <season>/
    conferences.json           baseline conference membership used this season
    games.json                 every completed game seen on a baseline team's schedule
    games/<gameId>.json        per-game team shots + per-conference cell counts
    <team>/shots.json          all of the team's field-goal attempts, rebuilt from games/
    <team>/possessions.json    every possession in the team's games
    baseline/<id>.json         published baselines for the league, rebuilt from games/

Each per-game file is overwritten whenever that game is re-fetched, and the
aggregates are always rebuilt from those files, so reprocessing never
double-counts.
"""

from __future__ import annotations

import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

from .espn import BASELINE_CONFERENCES, POSITIONS, POWER_CONFERENCES, GameResult
from .teams import LSU, Team

SCHEMA = 5

# Published baselines per league: id -> (label, short label, conferences summed; None = all).
BASELINES_BY_LEAGUE = {
    "ncaam": {
        "power": ("Power conferences", "Power avg", POWER_CONFERENCES),
        "sec": ("SEC only", "SEC avg", ("SEC",)),
        "d1": ("All Division I", "D1 avg", None),
    },
    "nba": {
        "nba": ("NBA average", "NBA avg", None),
    },
}
BASELINES = BASELINES_BY_LEAGUE["ncaam"]
NBA_CONFERENCE = "NBA"     # the single membership key for NBA teams
POSITION_NAMES = {"G": "guards", "F": "forwards", "C": "centers"}

DELETE = object()   # marker in build_outputs: remove this path


def dumps(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n"


def membership_hash(membership: dict) -> str:
    canon = json.dumps({c: sorted(ids, key=int) for c, ids in membership.items()}, sort_keys=True)
    return hashlib.sha256(canon.encode()).hexdigest()[:12]


def game_payload(result: GameResult, membership: str, lsu_possessions: list | None = None,
                 team: Team = LSU) -> dict:
    """Per-game file. The tracked team's rows are keyed "<team id>_shots" and
    "<team id>_possessions" ("lsu_shots" for LSU, as before)."""
    return {
        f"{team.id}_possessions": lsu_possessions,
        "schema": SCHEMA,
        "membership": membership,
        "game_id": result.game_id,
        "date": result.date,
        "teams": result.teams,
        f"{team.id}_shots": result.lsu_shots,
        "cells": result.cells,
        "fga": result.fga,
        "excluded": result.excluded,
    }


class SeasonStore:
    def __init__(self, data_dir: Path, season: int | str, team: Team = LSU):
        self.team = team
        self.baselines = BASELINES_BY_LEAGUE[team.league.id]
        # data_dir is the top data folder; each league keeps its own root (and meta.json).
        sub = team.league.data_subdir
        self.data_dir = Path(data_dir) / sub if sub else Path(data_dir)
        self.season = str(season)
        self.season_dir = self.data_dir / self.season

    # ---- reading -------------------------------------------------------
    def _read(self, path: Path, default):
        try:
            return json.loads(path.read_text())
        except FileNotFoundError:
            return default

    def game_index(self) -> dict:
        games = self._read(self.season_dir / "games.json", {"games": []})["games"]
        return {g["id"]: g for g in games}

    def game_file(self, game_id: str) -> Path:
        return self.season_dir / "games" / f"{game_id}.json"

    def is_current(self, game_id: str, membership: str) -> bool:
        """True when the stored game file uses this schema and membership."""
        p = self._read(self.game_file(game_id), None)
        return bool(p) and p.get("schema") == SCHEMA and p.get("membership") == membership

    def processed_payloads(self, index: dict, new_payloads: dict) -> list[dict]:
        payloads = []
        for gid, entry in index.items():
            if not entry.get("processed"):
                continue
            p = new_payloads.get(gid) or self._read(self.game_file(gid), None)
            if p is not None and p.get("schema") == SCHEMA:
                payloads.append(p)
        return payloads

    # ---- building ------------------------------------------------------
    @staticmethod
    def _sum_baseline(payloads: list[dict], confs, positions=None) -> dict:
        """Sum cells for the given conferences; positions=None means all positions."""
        totals: dict[str, list[int]] = {}
        fga = excluded = games = 0
        for p in payloads:
            counted = False
            for conf in (sorted(p["fga"]) if confs is None else confs):
                by_pos = p["fga"].get(conf)
                if not by_pos:
                    continue
                for pos, n in by_pos.items():
                    if positions is not None and pos not in positions:
                        continue
                    counted = counted or n > 0
                    fga += n
                    excluded += p["excluded"].get(conf, {}).get(pos, 0)
                    for key, (a, m, pts) in p["cells"].get(conf, {}).get(pos, {}).items():
                        t = totals.setdefault(key, [0, 0, 0])
                        t[0] += a
                        t[1] += m
                        t[2] += pts
            games += counted
        cells = []
        for key, (a, m, pts) in totals.items():
            x, y, pa = (int(v) for v in key.split(","))
            cells.append([x, y, pa, a, m, pts])
        cells.sort()
        return {"columns": ["x", "y", "pa", "fga", "fgm", "pts"], "cells": cells,
                "games": games, "fga": fga, "excluded": excluded}

    @classmethod
    def build_baselines(cls, payloads: list[dict], baselines: dict = BASELINES) -> dict:
        """{file id: baseline} for each baseline, all positions and per position."""
        out = {}
        for bid, (label, short, confs) in baselines.items():
            conf_list = sorted({c for p in payloads for c in p["fga"]}) if confs is None else list(confs)
            out[bid] = {"id": bid, "label": label, "short": short, "conferences": conf_list,
                        "position": None, **cls._sum_baseline(payloads, confs)}
            for pos in POSITIONS:
                name = POSITION_NAMES[pos]
                out[f"{bid}-{pos.lower()}"] = {
                    "id": f"{bid}-{pos.lower()}", "label": f"{label}, {name}", "short": f"{short}, {name}",
                    "conferences": conf_list, "position": pos,
                    **cls._sum_baseline(payloads, confs, {pos}),
                }
        return out

    @staticmethod
    def build_shots(payloads: list[dict], team: Team = LSU) -> dict:
        shots = [s for p in payloads for s in p.get(f"{team.id}_shots") or []]
        shots.sort(key=lambda s: (s["date"], s["game_id"], s["seq"]))
        return {"columns_note": f"one row per {team.short} field-goal attempt", "shots": shots}

    @staticmethod
    def build_possessions(payloads: list[dict], team: Team = LSU) -> dict:
        """Every possession in the team's games, with game fields for filtering."""
        rows = []
        for p in sorted(payloads, key=lambda p: (p["date"], p["game_id"])):
            if not p.get(f"{team.id}_possessions"):
                continue
            mine = p["teams"].get(team.espn_id)
            home_away = mine["home_away"] if mine else None
            opponent = next((t["abbr"] for tid, t in p["teams"].items() if tid != team.espn_id), None)
            for r in p[f"{team.id}_possessions"]:
                rows.append({"game_id": p["game_id"], "date": p["date"], "opponent": opponent,
                             "home_away": home_away, **r})
        return {"columns_note": f"one row per possession in {team.short} games (team {team.code} or OPP)",
                "possessions": rows}

    def build_outputs(self, index: dict, new_payloads: dict, membership: dict,
                      now: datetime | None = None, groups: dict | None = None) -> dict:
        """Return {path: text or DELETE} for everything this season's state should produce."""
        outputs: dict[Path, object] = {}
        for gid, payload in new_payloads.items():
            outputs[self.game_file(gid)] = dumps(payload)

        outputs[self.season_dir / "conferences.json"] = dumps({
            "conferences": {c: {"group": (groups or {}).get(c, BASELINE_CONFERENCES.get(c)),
                                "teams": sorted(ids, key=int)}
                            for c, ids in membership.items()},
            "membership": membership_hash(membership),
        })

        games = sorted(index.values(), key=lambda g: (g["date"], g["id"]))
        outputs[self.season_dir / "games.json"] = dumps({"games": games})

        payloads = self.processed_payloads(index, new_payloads)
        team = self.team
        shots = self.build_shots(payloads, team)
        baselines = self.build_baselines(payloads, self.baselines)
        outputs[self.season_dir / team.id / "shots.json"] = dumps(shots)
        poss = self.build_possessions(payloads, team)
        outputs[self.season_dir / team.id / "possessions.json"] = dumps(poss)
        for bid, b in baselines.items():
            outputs[self.season_dir / "baseline" / f"{bid}.json"] = dumps(b)

        legacy = self.season_dir / "sec"
        if legacy.exists():
            outputs[legacy] = DELETE

        changed = any(self._differs(path, text) for path, text in outputs.items())

        meta_path = self.data_dir / "meta.json"
        meta = self._read(meta_path, {"seasons": {}})
        season_meta = {
            "games_processed": sum(1 for g in games if g.get("processed")),
            "games_unprocessed": sum(1 for g in games if not g.get("processed")),
            f"{team.id}_fga": len(shots["shots"]),
            f"{team.id}_possessions": sum(1 for r in poss["possessions"] if r["team"] == team.code),
            "baselines": {
                bid: {
                    **{k: baselines[bid][k] for k in ("label", "short", "games", "fga", "excluded")},
                    "positions": {pos: {k: baselines[f"{bid}-{pos.lower()}"][k]
                                        for k in ("label", "short", "games", "fga", "excluded")}
                                  for pos in POSITIONS},
                }
                for bid in self.baselines
            },
        }
        if meta.get("seasons", {}).get(self.season) != season_meta:
            changed = True
        new_meta = dict(meta)
        new_meta["seasons"] = dict(meta.get("seasons", {}))
        new_meta["seasons"][self.season] = season_meta
        new_meta["current_season"] = max(new_meta["seasons"], key=int)
        if changed or "updated_at" not in meta:
            now = now or datetime.now(timezone.utc)
            new_meta["updated_at"] = now.replace(microsecond=0).isoformat().replace("+00:00", "Z")
        outputs[meta_path] = dumps(new_meta)
        return outputs

    @staticmethod
    def _differs(path: Path, text) -> bool:
        if text is DELETE:
            return path.exists()
        try:
            return path.read_text() != text
        except FileNotFoundError:
            return True

    @staticmethod
    def write_outputs(outputs: dict) -> list[Path]:
        written = []
        for path, text in outputs.items():
            if not SeasonStore._differs(path, text):
                continue
            if text is DELETE:
                shutil.rmtree(path) if path.is_dir() else path.unlink()
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
            written.append(path)
        return written
