"""Keeps Home Assistant and Folioscape in step."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any, override

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed, HomeAssistantError
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import Folioscape, FolioscapeAuthError, FolioscapeError
from .const import CONF_AMOUNTS, DOMAIN, LOGGER, UPDATE_INTERVAL
from .moments import Moments

type FolioscapeConfigEntry = ConfigEntry[FolioscapeCoordinator]

# The news that changes something here. The rest is between the server and the boards.
NEWS = {"day", "dim", "guest", "portfolio", "prices", "saved", "screens"}


class FolioscapeCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """One look at everything, taken again whenever the server says so."""

    config_entry: FolioscapeConfigEntry

    def __init__(
        self, hass: HomeAssistant, entry: FolioscapeConfigEntry, client: Folioscape
    ) -> None:
        """Set up."""
        super().__init__(
            hass,
            LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=UPDATE_INTERVAL,
            # Several things are often said at once.
            request_refresh_debouncer=Debouncer(
                hass, LOGGER, cooldown=0.3, immediate=False
            ),
        )
        self.client = client
        self.amounts: bool = entry.options.get(
            CONF_AMOUNTS, entry.data.get(CONF_AMOUNTS, False)
        )
        self.hub_id = ""
        self._moments = Moments()
        self._news: list[tuple[str, dict[str, Any]]] = []
        self._tell: set[Callable[[str, dict[str, Any]], None]] = set()

    async def _async_update_data(self) -> dict[str, Any]:
        try:
            new = await self.client.home(self.amounts)
        except FolioscapeAuthError as err:
            raise ConfigEntryAuthFailed(
                translation_domain=DOMAIN, translation_key="locked"
            ) from err
        except FolioscapeError as err:
            raise UpdateFailed(
                translation_domain=DOMAIN,
                translation_key="unreachable",
                translation_placeholders={"error": str(err)},
            ) from err
        self._news += self._moments.find(self.data, new)
        return new

    @callback
    @override
    def async_update_listeners(self) -> None:
        """Show the new numbers first, and then say what happened.

        After a break the entities are not available until now, and an automation does
        not hear a moment that comes before that.
        """
        super().async_update_listeners()
        news, self._news = self._news, []
        for moment, about in news:
            for tell in list(self._tell):
                tell(moment, about)

    @callback
    def on_moment(self, tell: Callable[[str, dict[str, Any]], None]) -> CALLBACK_TYPE:
        """Call `tell` when something happens. Returns a function that stops it."""
        self._tell.add(tell)
        return lambda: self._tell.discard(tell)

    async def listen(self) -> None:
        """Follow the server's own news for as long as the entry is loaded."""
        wait = 5
        while True:
            try:
                async for news in self.client.events():
                    wait = 5
                    if news in NEWS:
                        await self.async_request_refresh()
            except FolioscapeError as err:
                LOGGER.debug("The line to Folioscape was broken: %s", err)
            # Closed from the other end: find out whether the server is still there.
            await asyncio.sleep(wait)
            wait = min(60, wait * 2)
            await self.async_request_refresh()

    async def ask[T](self, what: Awaitable[T]) -> T:
        """Wait for an answer, and explain it when there is none."""
        try:
            return await what
        except FolioscapeAuthError as err:
            self.config_entry.async_start_reauth(self.hass)
            raise HomeAssistantError(
                translation_domain=DOMAIN, translation_key="locked"
            ) from err
        except FolioscapeError as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="failed",
                translation_placeholders={"error": str(err)},
            ) from err

    async def do(self, what: Awaitable[Any]) -> None:
        """Carry out a wish, and show the result at once."""
        await self.ask(what)
        await self.async_refresh()
