"""Team and player profiles from ESPN: record, standing, logos, roster and
season averages (see the team-and-player-cards design, D2-D4).

Profiles are a nice-to-have: parsers raise ProfileError on a response they
can't read, and the fetcher turns that into a warning, never a failed run.
"""

from __future__ import annotations

import re

# ESPN overview label -> stored key, in display order.
AVERAGES = ("GP", "MIN", "PTS", "REB", "AST", "FG%", "3P%", "FT%")

_CONF_DIVISION = re.compile(r"^(.*\bin) (Western|Eastern) Conference Division$")


class ProfileError(Exception):
    """A profile response without the fields we read."""


def shorten_standing(text):
    """"12th in Western Conference Division" -> "12th in the West"; others unchanged."""
    if not isinstance(text, str) or not text.strip():
        return None
    m = _CONF_DIVISION.match(text.strip())
    if m:
        return f"{m.group(1)} the {'West' if m.group(2) == 'Western' else 'East'}"
    return text.strip()


def parse_team(resp: dict) -> dict:
    """ESPN team endpoint -> {record, standing, logos, color}; record/standing may be None."""
    try:
        t = resp["team"]
        str(t["id"])
    except (KeyError, TypeError):
        raise ProfileError("team: missing field 'team.id'") from None
    record = None
    for item in (t.get("record") or {}).get("items") or []:
        if item.get("type") == "total" and item.get("summary"):
            record = item["summary"]
            break
    logos = {}
    for logo in t.get("logos") or []:
        rel = logo.get("rel") or []
        if "default" in rel and "full" in rel:
            logos.setdefault("default", logo.get("href"))
        if "dark" in rel and "full" in rel:
            logos.setdefault("dark", logo.get("href"))
    return {"record": record, "standing": shorten_standing(t.get("standingSummary")),
            "logos": logos, "color": t.get("color")}


def parse_roster(resp: dict) -> dict:
    """ESPN roster -> {athlete id: {name, jersey, position, headshot}}."""
    athletes = resp.get("athletes") if isinstance(resp, dict) else None
    if not isinstance(athletes, list) or not athletes:
        raise ProfileError("roster: missing field 'athletes'")
    out = {}
    for a in athletes:
        if not isinstance(a, dict) or "id" not in a:
            raise ProfileError("roster: athlete missing field 'id'")
        out[str(a["id"])] = {
            "name": a.get("displayName"),
            "jersey": a.get("jersey"),
            "position": (a.get("position") or {}).get("abbreviation"),
            "headshot": (a.get("headshot") or {}).get("href"),
        }
    return out


def parse_overview(resp: dict, season_label: str) -> dict | None:
    """ESPN player overview -> this season's averages {GP: "20", ...}, or None.

    The current season's row is "Regular Season" (NBA) or the season label,
    e.g. "2026-27" (college). Career and other seasons are never used.
    """
    stats = resp.get("statistics") if isinstance(resp, dict) else None
    if not isinstance(stats, dict):
        raise ProfileError("overview: missing field 'statistics'")
    labels = stats.get("labels")
    splits = stats.get("splits")
    if not isinstance(labels, list) or not isinstance(splits, list):
        raise ProfileError("overview: missing field 'statistics.labels' or 'statistics.splits'")
    row = (next((s for s in splits if s.get("displayName") == "Regular Season"), None)
           or next((s for s in splits if s.get("displayName") == season_label), None))
    if row is None:
        return None
    values = dict(zip(labels, row.get("stats") or []))
    if not all(k in values for k in AVERAGES):
        return None
    return {k: values[k] for k in AVERAGES}
