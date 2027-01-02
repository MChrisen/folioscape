"""The things that happen once."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any, override

from homeassistant.components.button import ButtonEntity, ButtonEntityDescription
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .api import Folioscape
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity

PARALLEL_UPDATES = 1


@dataclass(frozen=True, kw_only=True)
class FolioscapeButton(ButtonEntityDescription):
    """A button."""

    press: Callable[[Folioscape], Awaitable[Any]]


BUTTONS = [
    FolioscapeButton(key="show_weekend", press=lambda client: client.show_weekend()),
    FolioscapeButton(key="idea", press=lambda client: client.idea()),
    FolioscapeButton(
        key="reload",
        entity_category=EntityCategory.CONFIG,
        press=lambda client: client.reload(),
    ),
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the buttons."""
    async_add_entities(BoardButton(entry.runtime_data, one) for one in BUTTONS)


class BoardButton(FolioscapeEntity, ButtonEntity):
    """A button."""

    entity_description: FolioscapeButton

    def __init__(
        self, coordinator: FolioscapeCoordinator, description: FolioscapeButton
    ) -> None:
        """Set up."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @override
    async def async_press(self) -> None:
        """Press it."""
        await self.coordinator.do(
            self.entity_description.press(self.coordinator.client)
        )
