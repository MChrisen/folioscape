"""The moments worth an automation."""

from __future__ import annotations

from typing import Any, override

from homeassistant.components.event import EventEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity
from .moments import MOMENTS

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add it."""
    async_add_entities([Moment(entry.runtime_data)])


class Moment(FolioscapeEntity, EventEntity):
    """Says when something happens that is worth looking up for."""

    _attr_event_types = MOMENTS

    def __init__(self, coordinator: FolioscapeCoordinator) -> None:
        """Set up."""
        super().__init__(coordinator, "moment")

    @override
    async def async_added_to_hass(self) -> None:
        """Start listening."""
        await super().async_added_to_hass()
        self.async_on_remove(self.coordinator.on_moment(self._happened))

    @callback
    def _happened(self, moment: str, about: dict[str, Any]) -> None:
        self._trigger_event(moment, about)
        self.async_write_ha_state()

    @callback
    @override
    def _handle_coordinator_update(self) -> None:
        """Only the moments change it, and whether the server is there."""
        self.async_write_ha_state()
