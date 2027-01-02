"""Finds the moments worth an automation in two looks at the same day."""

from __future__ import annotations

from typing import Any

MARKET_OPEN = "market_open"
MARKET_CLOSE = "market_close"
RECORD = "record"
VISIT = "visit"
EARNINGS_OUT = "earnings_out"
BLOOM = "bloom"
THUNDER = "thunder"

MOMENTS = [
    MARKET_OPEN,
    MARKET_CLOSE,
    RECORD,
    VISIT,
    EARNINGS_OUT,
    BLOOM,
    THUNDER,
]


def _about(stock: dict[str, Any]) -> dict[str, Any]:
    return {
        "stock": stock["name"],
        "symbol": stock["symbol"],
        "percent": stock["pct"],
    }


class Moments:
    """Remembers what has been said today, so nothing is said twice."""

    def __init__(self) -> None:
        """Start with an empty day."""
        self._day: str | None = None
        self._said: set[tuple[str, str]] = set()

    def find(
        self, old: dict[str, Any] | None, new: dict[str, Any]
    ) -> list[tuple[str, dict[str, Any]]]:
        """Return what has happened since the last look.

        The first look of the day only notes how things are. Otherwise a restart
        in the afternoon would tell about the morning all over again.
        """
        if not new.get("ready"):
            return []
        percent = new["day"]["pct"]
        # Each: the moment, who it is about, whether it is so, and what to tell.
        now: list[tuple[str, str, bool, dict[str, Any]]] = [
            (BLOOM, "", percent >= 5, {"percent": percent}),
            (THUNDER, "", percent <= -3.5, {"percent": percent}),
            (RECORD, "", new["record"], {"percent": percent}),
        ]
        for stock in new["stocks"]:
            now.append((VISIT, stock["id"], stock["visiting"], _about(stock)))
            now.append(
                (EARNINGS_OUT, stock["id"], bool(stock["reported"]), _about(stock))
            )
        # The open and the close belong to the trading day they begin and end.
        state = new["market"]["state"]
        before = old["market"]["state"] if old and old.get("market") else None
        out: list[tuple[str, dict[str, Any]]] = []
        if before and before != state and "open" in (before, state):
            out.append(
                (
                    MARKET_OPEN if state == "open" else MARKET_CLOSE,
                    {"percent": percent, "exchange": new["market"]["exchange"]},
                )
            )
        day = new["day"]["date"]
        first = old is None or not old.get("ready")
        if day != self._day:
            self._day = day
            self._said = set()
        for moment, who, is_so, about in now:
            if not is_so or (moment, who) in self._said:
                continue
            self._said.add((moment, who))
            if not first:
                out.append((moment, about))
        return out
