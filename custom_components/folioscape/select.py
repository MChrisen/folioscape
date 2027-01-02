"""The choices."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, override

from homeassistant.components.select import SelectEntity, SelectEntityDescription
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import AUTOMATIC
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity

PARALLEL_UPDATES = 1


@dataclass(frozen=True, kw_only=True)
class FolioscapeSelect(SelectEntityDescription):
    """A choice. The server's null is our "automatic"."""

    setting: str
    values: Callable[[dict[str, Any]], list[str]]


SELECTS = [
    FolioscapeSelect(
        key="market",
        setting="market",
        values=lambda data: data["choices"]["market"],
    ),
    FolioscapeSelect(
        key="language",
        setting="language",
        values=lambda data: data["choices"]["language"],
    ),
    FolioscapeSelect(
        key="currency",
        setting="base",
        values=lambda data: data["choices"]["base"],
    ),
    FolioscapeSelect(
        key="clock", setting="clock", values=lambda data: ["12", "24"]
    ),
    FolioscapeSelect(
        key="hemisphere",
        setting="hemisphere",
        values=lambda data: ["north", "south"],
    ),
    FolioscapeSelect(
        key="flag",
        setting="flag",
        values=lambda data: data["choices"]["flag"],
    ),
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the choices."""
    async_add_entities(Choice(entry.runtime_data, one) for one in SELECTS)


class Choice(FolioscapeEntity, SelectEntity):
    """One choice."""

    _attr_entity_category = EntityCategory.CONFIG
    entity_description: FolioscapeSelect

    def __init__(
        self, coordinator: FolioscapeCoordinator, description: FolioscapeSelect
    ) -> None:
        """Set up. Home Assistant wants its options in lower case."""
        super().__init__(coordinator, description.key)
        self.entity_description = description
        self._values = {
            value.lower(): value for value in description.values(coordinator.data)
        }
        self._attr_options = [AUTOMATIC, *self._values]

    @property
    @override
    def current_option(self) -> str | None:
        """Return what is chosen."""
        value = self.coordinator.data["settings"][self.entity_description.setting]
        option = AUTOMATIC if value is None else value.lower()
        return option if option in self.options else None

    @override
    async def async_select_option(self, option: str) -> None:
        """Choose."""
        await self.coordinator.do(
            self.coordinator.client.settings(
                **{self.entity_description.setting: self._values.get(option)}
            )
        )
