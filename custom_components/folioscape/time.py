"""When the night begins and ends."""

from __future__ import annotations

from datetime import time
from typing import override

from homeassistant.components.time import TimeEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity

PARALLEL_UPDATES = 1


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add both."""
    async_add_entities(DimTime(entry.runtime_data, end) for end in ("start", "end"))


class DimTime(FolioscapeEntity, TimeEntity):
    """One end of the night. The server counts in hours: 6.5 is half past six."""

    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinator: FolioscapeCoordinator, end: str) -> None:
        """Set up."""
        super().__init__(coordinator, f"dim_{end}")
        self._end = end

    @property
    @override
    def native_value(self) -> time:
        """Return the time."""
        minutes = round(self.coordinator.data["settings"]["dim"][self._end] * 60)
        return time(minutes // 60 % 24, minutes % 60)

    @override
    async def async_set_value(self, value: time) -> None:
        """Change it."""
        hours = round(value.hour + value.minute / 60, 4)
        await self.coordinator.do(self.coordinator.client.settings(dim={self._end: hours}))
