"""What all the entities have in common."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import Any, override

from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import Entity
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator


class FolioscapeEntity(CoordinatorEntity[FolioscapeCoordinator]):
    """Something about the whole board."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: FolioscapeCoordinator, key: str) -> None:
        """Set up."""
        super().__init__(coordinator)
        home = coordinator.config_entry.unique_id
        self._attr_translation_key = key
        self._attr_unique_id = f"{home}_{key}"
        # The device itself is made in __init__.py, before any screen needs it.
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, str(home))})


class ScreenEntity(CoordinatorEntity[FolioscapeCoordinator]):
    """Something about one screen."""

    _attr_has_entity_name = True

    def __init__(
        self, coordinator: FolioscapeCoordinator, screen: str, key: str
    ) -> None:
        """Set up."""
        super().__init__(coordinator)
        home = coordinator.config_entry.unique_id
        self.screen_id = screen
        self._attr_translation_key = f"screen_{key}"
        self._attr_unique_id = f"{home}_screen_{screen}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{home}_screen_{screen}")},
            name=f"Folioscape {(self.screen or {}).get('name', screen)}",
            manufacturer="Folioscape",
            via_device_id=coordinator.hub_id,
        )

    @property
    def screen(self) -> dict[str, Any] | None:
        """Return the screen as it is now."""
        return next(
            (
                screen
                for screen in self.coordinator.data["screens"]["screens"]
                if screen["id"] == self.screen_id
            ),
            None,
        )

    @property
    @override
    def available(self) -> bool:
        """A screen can be switched off while it is away. It will know when it is back."""
        return super().available and self.screen is not None


@callback
def add_as_they_come(
    entry: FolioscapeConfigEntry,
    add: AddConfigEntryEntitiesCallback,
    ids: Callable[[dict[str, Any]], Iterable[str] | None],
    make: Callable[[str], Iterable[Entity]],
) -> None:
    """Add entities for the screens or the stocks there are, and for new ones as they turn up.

    `ids` returns None when it cannot be known right now.
    """
    known: set[str] = set()
    coordinator = entry.runtime_data

    @callback
    def look() -> None:
        if (ids_now := ids(coordinator.data)) is None:
            return
        now = set(ids_now)
        fresh = sorted(now - known)
        known.clear()
        known.update(now)
        if fresh:
            add([entity for one in fresh for entity in make(one)])

    look()
    entry.async_on_unload(coordinator.async_add_listener(look))


def screen_ids(data: dict[str, Any]) -> list[str]:
    """Return the screens that have a name."""
    return [screen["id"] for screen in data["screens"]["screens"]]


def stock_ids(data: dict[str, Any]) -> list[str] | None:
    """Return the stocks on the board."""
    return [stock["id"] for stock in data["stocks"]] if data["ready"] else None
