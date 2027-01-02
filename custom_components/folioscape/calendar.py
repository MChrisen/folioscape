"""The earnings dates of the stocks on the board."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any, override

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add it."""
    async_add_entities([EarningsCalendar(entry.runtime_data)])


def earnings(data: dict[str, Any]) -> list[CalendarEvent]:
    """Return the earnings days ahead, the first one first."""
    events = []
    for stock in data.get("stocks", []):
        if not (report := stock["earnings"]):
            continue
        day = date.fromisoformat(report["date"])
        notes = [
            {
                "before": "Before the market opens",
                "after": "After the market closes",
            }.get(report["when"] or "", ""),
            "The date is an estimate" if report["estimate"] else "",
        ]
        events.append(
            CalendarEvent(
                start=day,
                end=day + timedelta(days=1),
                summary=stock["name"],
                description=". ".join(note for note in notes if note) or None,
                uid=f"{stock['id']}-{report['date']}",
            )
        )
    return sorted(events, key=lambda event: (event.start, event.summary))


class EarningsCalendar(FolioscapeEntity, CalendarEntity):
    """The earnings calendar."""

    def __init__(self, coordinator: FolioscapeCoordinator) -> None:
        """Set up."""
        super().__init__(coordinator, "earnings")

    @property
    @override
    def event(self) -> CalendarEvent | None:
        """Return the next one."""
        today = dt_util.now().date()
        return next(
            (event for event in earnings(self.coordinator.data) if event.end > today),
            None,
        )

    @override
    async def async_get_events(
        self, hass: HomeAssistant, start_date: datetime, end_date: datetime
    ) -> list[CalendarEvent]:
        """Return those between two dates."""
        return [
            event
            for event in earnings(self.coordinator.data)
            if event.start_datetime_local < end_date
            and event.end_datetime_local > start_date
        ]
