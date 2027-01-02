"""The actions that need more than a switch."""

from __future__ import annotations

from datetime import timedelta

import probatio

from homeassistant.components.media_player import DOMAIN as MEDIA_PLAYER_DOMAIN
from homeassistant.const import ATTR_ENTITY_ID
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er, service

from .casting import cast, screen_url, stop
from .const import DOMAIN
from .coordinator import FolioscapeCoordinator

CONFIG_ENTRY = "config_entry_id"
PLAYERS = cv.entities_domain(MEDIA_PLAYER_DOMAIN)


def _coordinator(call: ServiceCall) -> FolioscapeCoordinator:
    entry = service.async_get_config_entry(
        call.hass, DOMAIN, call.data.get(CONFIG_ENTRY)
    )
    return entry.runtime_data


async def _guest_mode(call: ServiceCall) -> None:
    coordinator = _coordinator(call)
    duration: timedelta | None = call.data.get("duration")
    await coordinator.do(
        coordinator.client.guest(
            call.data["enabled"],
            minutes=max(1, round(duration.total_seconds() / 60)) if duration else None,
            indefinite=call.data["until_turned_off"],
        )
    )


async def _show_weekend(call: ServiceCall) -> None:
    coordinator = _coordinator(call)
    await coordinator.do(coordinator.client.show_weekend(call.data["minutes"]))


async def _cast(call: ServiceCall) -> None:
    coordinator = _coordinator(call)
    registry = er.async_get(call.hass)
    for entity_id in call.data[ATTR_ENTITY_ID]:
        name = call.data.get("screen")
        if not name:
            state = call.hass.states.get(entity_id)
            entity = registry.async_get(entity_id)
            name = (state and state.name) or (entity and entity.original_name) or "TV"
        name = name[:30]
        url = await screen_url(call.hass, coordinator, name, call.data["guest"], entity_id)
        # A screen that was switched off would otherwise open and stay black.
        for screen in coordinator.data["screens"]["screens"]:
            if screen["name"] == name and not screen["on"]:
                await coordinator.do(coordinator.client.screen(screen["id"], on=True))
        await cast(call.hass, entity_id, url, call.context)


async def _stop_cast(call: ServiceCall) -> None:
    for entity_id in call.data[ATTR_ENTITY_ID]:
        await stop(call.hass, entity_id)


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register them."""
    which = {probatio.Optional(CONFIG_ENTRY): cv.string}
    hass.services.async_register(
        DOMAIN,
        "guest_mode",
        _guest_mode,
        schema=probatio.Schema(
            {
                **which,
                probatio.Optional("enabled", default=True): cv.boolean,
                probatio.Exclusive("duration", "end"): probatio.All(
                    cv.positive_time_period,
                    probatio.Range(
                        min=timedelta(minutes=1), max=timedelta(hours=24)
                    ),
                ),
                probatio.Optional("until_turned_off", default=False): cv.boolean,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "show_weekend",
        _show_weekend,
        schema=probatio.Schema(
            {
                **which,
                probatio.Optional("minutes", default=5): probatio.All(
                    probatio.Coerce(int), probatio.Range(min=1, max=30)
                ),
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "cast",
        _cast,
        schema=probatio.Schema(
            {
                **which,
                probatio.Required(ATTR_ENTITY_ID): PLAYERS,
                probatio.Optional("screen"): probatio.All(
                    cv.string, probatio.Length(min=1, max=30)
                ),
                probatio.Optional("guest", default=False): cv.boolean,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "stop_cast",
        _stop_cast,
        schema=probatio.Schema({probatio.Required(ATTR_ENTITY_ID): PLAYERS}),
    )
