"""Folioscape: your stock portfolio as a living landscape on the wall."""

from __future__ import annotations

from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, device_registry as dr
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType

from .api import Folioscape
from .const import CONF_APP, CONF_KEY, DOMAIN, PLATFORMS
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import screen_ids
from .services import async_setup_services

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the actions."""
    async_setup_services(hass)
    return True


def settings_page(
    entry: FolioscapeConfigEntry, coordinator: FolioscapeCoordinator
) -> str | None:
    """Return where the settings are. The app's own address inside Home Assistant is of no use in a browser."""
    if address := coordinator.data.get("address"):
        return f"{address}/config"
    return None if entry.data.get(CONF_APP) else str(coordinator.client.url / "config")


async def async_setup_entry(hass: HomeAssistant, entry: FolioscapeConfigEntry) -> bool:
    """Set up one Folioscape."""
    client = Folioscape(
        async_get_clientsession(hass),
        entry.data[CONF_HOST],
        entry.data[CONF_PORT],
        entry.data.get(CONF_KEY),
    )
    coordinator = FolioscapeCoordinator(hass, entry, client)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    registry = dr.async_get(hass)
    coordinator.hub_id = registry.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={(DOMAIN, str(entry.unique_id))},
        name="Folioscape",
        manufacturer="Folioscape",
        sw_version=coordinator.data["version"],
        entry_type=dr.DeviceEntryType.SERVICE,
        configuration_url=settings_page(entry, coordinator),
    ).id

    @callback
    def forget_screens() -> None:
        """Remove the devices of screens that are no longer there."""
        prefix = f"{entry.unique_id}_screen_"
        now = {prefix + screen for screen in screen_ids(coordinator.data)}
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
            for domain, name in device.identifiers:
                if domain == DOMAIN and name.startswith(prefix) and name not in now:
                    registry.async_remove_device(device.id)

    forget_screens()
    entry.async_on_unload(coordinator.async_add_listener(forget_screens))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_create_background_task(hass, coordinator.listen(), "folioscape news")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: FolioscapeConfigEntry) -> bool:
    """Take it down again."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def async_remove_config_entry_device(
    hass: HomeAssistant, entry: FolioscapeConfigEntry, device: dr.DeviceEntry
) -> bool:
    """Let the user remove a screen that is not in use."""
    coordinator = entry.runtime_data
    prefix = f"{entry.unique_id}_screen_"
    for domain, name in device.identifiers:
        if domain != DOMAIN or not name.startswith(prefix):
            continue
        screen = next(
            (
                one
                for one in coordinator.data["screens"]["screens"]
                if prefix + one["id"] == name
            ),
            None,
        )
        if screen is None:
            return True
        if screen["connected"] or screen["helper"]:
            return False
        await coordinator.do(coordinator.client.forget_screen(screen["id"]))
        return True
    return False
