"""The brightness of the screens, and how dark the night is."""

from __future__ import annotations

from typing import override

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.const import PERCENTAGE, EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import MIN_BRIGHTNESS
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity, ScreenEntity, add_as_they_come, screen_ids

PARALLEL_UPDATES = 1


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the numbers."""
    coordinator = entry.runtime_data
    async_add_entities([Brightness(coordinator), DimStrength(coordinator)])
    add_as_they_come(
        entry,
        async_add_entities,
        screen_ids,
        lambda screen: [ScreenBrightness(coordinator, screen)],
    )


class Brightness(FolioscapeEntity, NumberEntity):
    """The brightness of every screen."""

    _attr_native_min_value = MIN_BRIGHTNESS
    _attr_native_max_value = 100
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_mode = NumberMode.SLIDER

    def __init__(self, coordinator: FolioscapeCoordinator) -> None:
        """Set up."""
        super().__init__(coordinator, "brightness")

    @property
    @override
    def native_value(self) -> float:
        """Return the brightness."""
        return self.coordinator.data["screens"]["brightness"]

    @override
    async def async_set_native_value(self, value: float) -> None:
        """Change it on all of them."""
        await self.coordinator.do(
            self.coordinator.client.screen(brightness=round(value))
        )


class DimStrength(FolioscapeEntity, NumberEntity):
    """How dark the board gets at night."""

    _attr_native_min_value = 10
    _attr_native_max_value = 90
    _attr_native_step = 5
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_mode = NumberMode.SLIDER
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinator: FolioscapeCoordinator) -> None:
        """Set up."""
        super().__init__(coordinator, "dim_strength")

    @property
    @override
    def native_value(self) -> float:
        """Return the strength."""
        return round(self.coordinator.data["settings"]["dim"]["strength"] * 100)

    @override
    async def async_set_native_value(self, value: float) -> None:
        """Change it."""
        await self.coordinator.do(
            self.coordinator.client.settings(dim={"strength": value / 100})
        )


class ScreenBrightness(ScreenEntity, NumberEntity):
    """The brightness of one screen."""

    _attr_native_min_value = MIN_BRIGHTNESS
    _attr_native_max_value = 100
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_mode = NumberMode.SLIDER

    def __init__(self, coordinator: FolioscapeCoordinator, screen: str) -> None:
        """Set up."""
        super().__init__(coordinator, screen, "brightness")

    @property
    @override
    def native_value(self) -> float | None:
        """Return the brightness."""
        return self.screen["brightness"] if self.screen else None

    @override
    async def async_set_native_value(self, value: float) -> None:
        """Change it."""
        await self.coordinator.do(
            self.coordinator.client.screen(self.screen_id, brightness=round(value))
        )
