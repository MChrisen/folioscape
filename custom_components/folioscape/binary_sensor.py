"""The things that are so, or not."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, override

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
    BinarySensorEntityDescription,
)
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity, ScreenEntity, add_as_they_come, screen_ids

PARALLEL_UPDATES = 0


@dataclass(frozen=True, kw_only=True)
class FolioscapeBinary(BinarySensorEntityDescription):
    """Something that is so, or not."""

    is_on: Callable[[dict[str, Any]], bool | None]
    about: Callable[[dict[str, Any]], dict[str, Any]] | None = None


BINARY = [
    FolioscapeBinary(
        key="market_open", is_on=lambda data: data["market"]["state"] == "open"
    ),
    FolioscapeBinary(
        key="earnings_today",
        is_on=lambda data: (
            any(stock["reportsToday"] for stock in data["stocks"])
            if data["ready"]
            else None
        ),
        about=lambda data: {
            "stocks": [
                stock["name"]
                for stock in data.get("stocks", [])
                if stock["reportsToday"]
            ]
        },
    ),
    FolioscapeBinary(
        key="visit",
        is_on=lambda data: (
            any(stock["visiting"] for stock in data["stocks"])
            if data["ready"]
            else None
        ),
        about=lambda data: {
            "stocks": [
                stock["name"] for stock in data.get("stocks", []) if stock["visiting"]
            ]
        },
    ),
    FolioscapeBinary(
        key="record", is_on=lambda data: data["record"] if data["ready"] else None
    ),
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add them."""
    coordinator = entry.runtime_data
    async_add_entities(BoardBinary(coordinator, one) for one in BINARY)
    add_as_they_come(
        entry,
        async_add_entities,
        screen_ids,
        lambda screen: [ScreenConnected(coordinator, screen)],
    )


class BoardBinary(FolioscapeEntity, BinarySensorEntity):
    """Something that is so, or not."""

    entity_description: FolioscapeBinary

    def __init__(
        self, coordinator: FolioscapeCoordinator, description: FolioscapeBinary
    ) -> None:
        """Set up."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    @override
    def is_on(self) -> bool | None:
        """Return whether it is so."""
        return self.entity_description.is_on(self.coordinator.data)

    @property
    @override
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return who it is about."""
        about = self.entity_description.about
        return about(self.coordinator.data) if about else None


class ScreenConnected(ScreenEntity, BinarySensorEntity):
    """Whether the board is open on the screen."""

    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: FolioscapeCoordinator, screen: str) -> None:
        """Set up."""
        super().__init__(coordinator, screen, "connected")

    @property
    @override
    def is_on(self) -> bool | None:
        """Return whether it is there."""
        return self.screen["connected"] if self.screen else None
