from datetime import date

import fetch
from shotdata.espn import ScheduledGame


def g(gid, d, completed=True):
    return ScheduledGame(id=gid, date=d, start=d + "T00:00Z", completed=completed, team_ids=("99", "2"))


def test_select_games():
    today = date(2026, 11, 28)
    scheduled = {
        "old_done": g("old_done", "2026-11-10"),
        "old_failed": g("old_failed", "2026-11-11"),
        "recent_done": g("recent_done", "2026-11-26"),
        "new": g("new", "2026-11-27"),
        "future": g("future", "2026-12-02", completed=False),
    }
    index = {
        "old_done": {"processed": True},
        "old_failed": {"processed": False},
        "recent_done": {"processed": True},
    }
    assert fetch.select_games(scheduled, index, today) == ["old_failed", "recent_done", "new"]


def test_default_season():
    assert fetch.default_season(date(2026, 11, 28)) == 2027
    assert fetch.default_season(date(2027, 3, 1)) == 2027
