"""The things that are either on or off."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any, override

from homeassistant.components.switch import SwitchEntity, SwitchEntityDescription
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .api import Folioscape
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity, ScreenEntity, add_as_they_come, screen_ids

PARALLEL_UPDATES = 1


@dataclass(frozen=True, kw_only=True)
class FolioscapeSwitch(SwitchEntityDescription):
    """A switch on the board."""

    is_on: Callable[[dict[str, Any]], bool]
    turn: Callable[[Folioscape, bool], Awaitable[Any]]
    until: Callable[[dict[str, Any]], int | None] | None = None


def _setting(key: str, name: str) -> FolioscapeSwitch:
    return FolioscapeSwitch(
        key=key,
        entity_category=EntityCategory.CONFIG,
        is_on=lambda data: data["settings"][name],
        turn=lambda client, on: client.settings(**{name: on}),
    )


SWITCHES = [
    FolioscapeSwitch(
        key="screens",
        is_on=lambda data: data["screens"]["on"],
        turn=lambda client, on: client.screen(on=on),
    ),
    FolioscapeSwitch(
        key="guest_mode",
        is_on=lambda data: data["guest"]["on"],
        turn=lambda client, on: client.guest(on),
        until=lambda data: data["guest"].get("until"),
    ),
    FolioscapeSwitch(
        key="dim_tonight",
        is_on=lambda data: data["dimTonight"]["on"],
        turn=lambda client, on: client.dim_tonight(on),
        until=lambda data: data["dimTonight"].get("until"),
    ),
    _setting("night_dimming", "nightDim"),
    _setting("visitors", "visitors"),
    _setting("antics", "antics"),
    _setting("christmas", "christmas"),
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the switches, and one for each screen."""
    coordinator = entry.runtime_data
    async_add_entities(BoardSwitch(coordinator, one) for one in SWITCHES)
    add_as_they_come(
        entry,
        async_add_entities,
        screen_ids,
        lambda screen: [ScreenSwitch(coordinator, screen)],
    )


class BoardSwitch(FolioscapeEntity, SwitchEntity):
    """A switch on the board."""

    entity_description: FolioscapeSwitch

    def __init__(
        self, coordinator: FolioscapeCoordinator, description: FolioscapeSwitch
    ) -> None:
        """Set up."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    @override
    def is_on(self) -> bool:
        """Return whether it is on."""
        return bool(self.entity_description.is_on(self.coordinator.data))

    @property
    @override
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return when it goes off by itself."""
        if not (until := self.entity_description.until):
            return None
        ends = until(self.coordinator.data) if self.is_on else None
        return {"until": dt_util.utc_from_timestamp(ends / 1000) if ends else None}

    @override
    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn it on."""
        await self.coordinator.do(
            self.entity_description.turn(self.coordinator.client, True)
        )

    @override
    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn it off."""
        await self.coordinator.do(
            self.entity_description.turn(self.coordinator.client, False)
        )


class ScreenSwitch(ScreenEntity, SwitchEntity):
    """Turns one screen off and on."""

    _attr_name = None

    def __init__(self, coordinator: FolioscapeCoordinator, screen: str) -> None:
        """Set up."""
        super().__init__(coordinator, screen, "power")

    @property
    @override
    def is_on(self) -> bool | None:
        """Return whether it is on."""
        return self.screen["on"] if self.screen else None

    @override
    async def async_turn_on(self, **kwargs: Any) -> None:
        """Show the landscape."""
        await self.coordinator.do(
            self.coordinator.client.screen(self.screen_id, on=True)
        )

    @override
    async def async_turn_off(self, **kwargs: Any) -> None:
        """Fade to black, and switch the display off where there is a helper."""
        await self.coordinator.do(
            self.coordinator.client.screen(self.screen_id, on=False)
        )
