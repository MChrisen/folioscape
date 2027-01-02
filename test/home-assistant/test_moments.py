"""The moments, without Home Assistant."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

from custom_components.folioscape.moments import Moments

DAY: dict[str, Any] = {
    "ready": True,
    "record": False,
    "day": {"date": "2027-01-20", "pct": 0.4},
    "market": {"state": "pre", "exchange": "US"},
    "stocks": [
        {"id": "A", "name": "A", "symbol": "A", "pct": 1, "visiting": False, "reported": None}
    ],
}


def changed(**parts: Any) -> dict[str, Any]:
    """Return the day with something else about it."""
    day = deepcopy(DAY)
    for part, value in parts.items():
        if isinstance(value, dict):
            day[part].update(value)
        else:
            day[part] = value
    return day


def names(found: list[tuple[str, dict[str, Any]]]) -> list[str]:
    """Return only what happened."""
    return [name for name, _ in found]


def test_the_first_look_is_quiet() -> None:
    """A restart in the afternoon does not tell about the morning."""
    moments = Moments()
    first = changed(day={"pct": 6}, record=True, market={"state": "open"})
    assert moments.find(None, first) == []
    assert moments.find(first, first) == []


def test_each_thing_is_said_once_a_day() -> None:
    """A stock that wobbles around 5 % only visits once."""
    moments = Moments()
    moments.find(None, DAY)
    opened = changed(market={"state": "open"})
    assert names(moments.find(DAY, opened)) == ["market_open"]
    up = changed(market={"state": "open"})
    up["stocks"][0].update(visiting=True, pct=5.2)
    assert names(moments.find(opened, up)) == ["visit"]
    assert moments.find(up, opened) == []
    assert moments.find(opened, up) == []
    closed = changed(market={"state": "after"})
    assert names(moments.find(opened, closed)) == ["market_close"]


def test_a_new_day_starts_over() -> None:
    """The next day the same things can happen again."""
    moments = Moments()
    moments.find(None, DAY)
    bloom = changed(day={"pct": 5.1})
    assert names(moments.find(DAY, bloom)) == ["bloom"]
    tomorrow = changed(day={"date": "2027-01-21", "pct": 5.3})
    assert names(moments.find(bloom, tomorrow)) == ["bloom"]


def test_no_portfolio_is_no_moment() -> None:
    """Nothing happens before there is something to look at."""
    assert Moments().find(None, {"ready": False}) == []
