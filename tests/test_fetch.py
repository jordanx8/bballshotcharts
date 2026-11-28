import json
import shutil
from datetime import date

import pytest

import fetch
from shotdata.espn import ScheduledGame


def g(gid, d, completed=True):
    return ScheduledGame(id=gid, date=d, start=d + "T00:00Z", completed=completed, team_ids=("99", "2"))


def test_select_games():
    today = date(2026, 11, 28)
    scheduled = {
        "old_done": g("old_done", "2026-11-10"),
        "old_failed": g("old_failed", "2026-11-11"),
        "old_format": g("old_format", "2026-11-12"),
        "recent_done": g("recent_done", "2026-11-26"),
        "new": g("new", "2026-11-27"),
        "future": g("future", "2026-12-02", completed=False),
    }
    index = {
        "old_done": {"processed": True},
        "old_failed": {"processed": False},
        "old_format": {"processed": True},
        "recent_done": {"processed": True},
    }
    picks = fetch.select_games(scheduled, index, today, is_current=lambda gid: gid != "old_format")
    assert picks == ["old_failed", "old_format", "recent_done", "new"]


def test_default_season():
    assert fetch.default_season(date(2026, 11, 28)) == 2027
    assert fetch.default_season(date(2027, 3, 1)) == 2027


class FakeClient:
    """Serves the Division I standings fixture; can fail it or drop a conference."""

    def __init__(self, standings, fail=False, drop_conf_group=None):
        self.standings = standings
        self.fail = fail
        self.drop = drop_conf_group
        self.requests = 0

    def get(self, url):
        self.requests += 1
        if "standings" in url:
            assert "group=50" in url
            if self.fail:
                raise fetch.FetchError("HTTP 503 after 5 attempts")
            if self.drop is not None:
                d = dict(self.standings)
                d["children"] = [c for c in d["children"] if int(c["id"]) != self.drop]
                return d
            return self.standings
        raise AssertionError(f"no other request should be made: {url}")


@pytest.mark.parametrize("kwargs,message", [
    ({"fail": True}, "could not fetch Division I standings"),
    ({"drop_conf_group": 8}, "missing power conference(s): B12"),
])
def test_membership_failure_changes_nothing(tmp_path, monkeypatch, capsys, load_fixture, kwargs, message):
    data = tmp_path / "data"
    shutil.copytree(fetch.DEFAULT_DATA, data)
    before = {p.relative_to(data).as_posix(): p.read_bytes() for p in sorted(data.rglob("*")) if p.is_file()}
    client = FakeClient(load_fixture("standings_d1.json"), **kwargs)
    monkeypatch.setattr(fetch, "Client", lambda: client)

    assert fetch.main(["--season", "2027", "--data-dir", str(data)]) == 2

    after = {p.relative_to(data).as_posix(): p.read_bytes() for p in sorted(data.rglob("*")) if p.is_file()}
    assert after == before
    assert message in capsys.readouterr().err
    assert client.requests == 1   # stopped before any schedule requests
