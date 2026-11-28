"""On-disk data layout and deterministic rebuilds.

data/
  meta.json
  <season>/
    games.json                 every completed game seen on an SEC schedule
    games/<gameId>.json        per-game LSU shots + SEC cell counts
    lsu/shots.json             all LSU field-goal attempts, rebuilt from games/
    sec/cells.json             summed SEC baseline cells, rebuilt from games/

Each per-game file is overwritten whenever that game is re-fetched, and the
aggregates are always rebuilt from those files, so reprocessing never
double-counts.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .espn import GameResult


def dumps(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n"


def game_payload(result: GameResult) -> dict:
    return {
        "game_id": result.game_id,
        "date": result.date,
        "teams": result.teams,
        "lsu_shots": result.lsu_shots,
        "cells": result.cells,
        "sec_fga": result.sec_fga,
        "sec_excluded": result.sec_excluded,
    }


class SeasonStore:
    def __init__(self, data_dir: Path, season: int | str):
        self.data_dir = Path(data_dir)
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

    def processed_payloads(self, index: dict, new_payloads: dict) -> list[dict]:
        payloads = []
        for gid, entry in index.items():
            if not entry.get("processed"):
                continue
            if gid in new_payloads:
                payloads.append(new_payloads[gid])
            else:
                p = self._read(self.game_file(gid), None)
                if p is not None:
                    payloads.append(p)
        return payloads

    # ---- building ------------------------------------------------------
    @staticmethod
    def build_aggregates(payloads: list[dict]) -> tuple[dict, dict]:
        shots = []
        totals: dict[str, list[int]] = {}
        sec_fga = sec_excluded = 0
        for p in payloads:
            shots.extend(p["lsu_shots"])
            sec_fga += p["sec_fga"]
            sec_excluded += p["sec_excluded"]
            for key, (fga, fgm, pts) in p["cells"].items():
                t = totals.setdefault(key, [0, 0, 0])
                t[0] += fga
                t[1] += fgm
                t[2] += pts
        shots.sort(key=lambda s: (s["date"], s["game_id"], s["seq"]))
        cells = []
        for key, (fga, fgm, pts) in totals.items():
            x, y, pa = (int(v) for v in key.split(","))
            cells.append([x, y, pa, fga, fgm, pts])
        cells.sort()
        lsu = {"columns_note": "one row per LSU field-goal attempt", "shots": shots}
        sec = {
            "columns": ["x", "y", "pa", "fga", "fgm", "pts"],
            "cells": cells,
            "games": len(payloads),
            "fga": sec_fga,
            "excluded": sec_excluded,
        }
        return lsu, sec

    def build_outputs(self, index: dict, new_payloads: dict, now: datetime | None = None) -> dict:
        """Return {path: text} for every file this season's state should produce."""
        outputs: dict[Path, str] = {}
        for gid, payload in new_payloads.items():
            outputs[self.game_file(gid)] = dumps(payload)

        games = sorted(index.values(), key=lambda g: (g["date"], g["id"]))
        outputs[self.season_dir / "games.json"] = dumps({"games": games})

        payloads = self.processed_payloads(index, new_payloads)
        lsu, sec = self.build_aggregates(payloads)
        outputs[self.season_dir / "lsu" / "shots.json"] = dumps(lsu)
        outputs[self.season_dir / "sec" / "cells.json"] = dumps(sec)

        changed = any(self._differs(path, text) for path, text in outputs.items())

        meta_path = self.data_dir / "meta.json"
        meta = self._read(meta_path, {"seasons": {}})
        season_meta = {
            "games_processed": sum(1 for g in games if g.get("processed")),
            "games_unprocessed": sum(1 for g in games if not g.get("processed")),
            "lsu_fga": len(lsu["shots"]),
            "sec_fga": sec["fga"],
            "sec_excluded": sec["excluded"],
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
    def _differs(path: Path, text: str) -> bool:
        try:
            return path.read_text() != text
        except FileNotFoundError:
            return True

    @staticmethod
    def write_outputs(outputs: dict) -> list[Path]:
        written = []
        for path, text in outputs.items():
            if SeasonStore._differs(path, text):
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
                written.append(path)
        return written
