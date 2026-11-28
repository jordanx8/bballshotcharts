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
    """Serves standings from the SEC fixture; fails or empties one conference."""

    def __init__(self, standings, fail_conf=None, empty_conf=None):
        self.standings = standings
        self.fail_group = fetch.BASELINE_CONFERENCES.get(fail_conf)
        self.empty_group = fetch.BASELINE_CONFERENCES.get(empty_conf)
        self.requests = 0

    def get(self, url):
        self.requests += 1
        if "standings" in url:
            group = int(url.split("group=")[1].split("&")[0])
            if group == self.fail_group:
                raise fetch.FetchError("HTTP 503 after 5 attempts")
            if group == self.empty_group:
                return {"standings": {"entries": []}}
            return self.standings
        raise AssertionError(f"no other request should be made: {url}")


@pytest.mark.parametrize("kwargs,message", [
    ({"fail_conf": "B12"}, "could not fetch B12 standings"),
    ({"empty_conf": "ACC"}, "ACC standings list no teams"),
])
def test_membership_failure_changes_nothing(tmp_path, monkeypatch, capsys, load_fixture, kwargs, message):
    data = tmp_path / "data"
    shutil.copytree(fetch.DEFAULT_DATA, data)
    before = {p.relative_to(data).as_posix(): p.read_bytes() for p in sorted(data.rglob("*")) if p.is_file()}
    client = FakeClient(load_fixture("standings_sec.json"), **kwargs)
    monkeypatch.setattr(fetch, "Client", lambda: client)

    assert fetch.main(["--season", "2027", "--data-dir", str(data)]) == 2

    after = {p.relative_to(data).as_posix(): p.read_bytes() for p in sorted(data.rglob("*")) if p.is_file()}
    assert after == before
    assert message in capsys.readouterr().err
    assert client.requests <= len(fetch.BASELINE_CONFERENCES)   # stopped before schedules
