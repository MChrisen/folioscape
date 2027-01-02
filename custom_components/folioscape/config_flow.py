"""Finds Folioscape, lets itself in, and asks what may be stored."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, override

import probatio

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_HOST, CONF_PIN, CONF_PORT
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)
from homeassistant.helpers.service_info.hassio import HassioServiceInfo
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo

from .api import Folioscape, FolioscapeAuthError, FolioscapeError, FolioscapeRefused
from .const import (
    CONF_AMOUNTS,
    CONF_APP,
    CONF_KEY,
    CONF_SCREEN_ADDRESS,
    DEFAULT_PORT,
    DOMAIN,
)

ADDRESS = probatio.Schema(
    {
        probatio.Required(CONF_HOST): str,
        probatio.Required(CONF_PORT, default=DEFAULT_PORT): probatio.All(
            probatio.Coerce(int), probatio.Range(min=1, max=65535)
        ),
    }
)
PIN = probatio.Schema(
    {
        probatio.Required(CONF_PIN): TextSelector(
            TextSelectorConfig(type=TextSelectorType.PASSWORD)
        )
    }
)
AMOUNTS = probatio.Schema({probatio.Required(CONF_AMOUNTS, default=False): bool})


def bare_host(text: str) -> str:
    """Let people paste the whole address from the browser."""
    return text.strip().split("://")[-1].split("/")[0].split(":")[0]


class FolioscapeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up Folioscape."""

    VERSION = 1

    def __init__(self) -> None:
        """Start with nothing."""
        self._data: dict[str, Any] = {}

    def _client(self) -> Folioscape:
        return Folioscape(
            async_get_clientsession(self.hass),
            self._data[CONF_HOST],
            self._data[CONF_PORT],
            self._data.get(CONF_KEY),
        )

    async def _who(self) -> str | None:
        """Return the id of the board at the address, or None when there is no answer."""
        try:
            health = await self._client().health()
        except FolioscapeError:
            return None
        return health.get("id")

    async def _is_locked(self) -> bool:
        try:
            await self._client().home(False)
        except FolioscapeAuthError:
            return True
        return False

    async def _try_pin(self, pin: str) -> dict[str, str]:
        """Trade the PIN for a key. Returns what went wrong."""
        client = self._client()
        try:
            self._data[CONF_KEY] = await client.unlock(pin)
        except FolioscapeRefused as err:
            return {"base": "too_many" if err.reason == "wait" else "invalid_auth"}
        except FolioscapeError:
            return {"base": "cannot_connect"}
        return {}

    async def _next(self) -> ConfigFlowResult:
        """Ask for the PIN if there is one, otherwise go on."""
        try:
            locked = await self._is_locked()
        except FolioscapeError:
            return self.async_abort(reason="cannot_connect")
        return await (self.async_step_pin() if locked else self.async_step_confirm())

    @override
    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for the address."""
        errors: dict[str, str] = {}
        if user_input is not None:
            self._data = {
                CONF_HOST: bare_host(user_input[CONF_HOST]),
                CONF_PORT: user_input[CONF_PORT],
            }
            if who := await self._who():
                await self.async_set_unique_id(who, raise_on_progress=False)
                self._abort_if_unique_id_configured()
                return await self._next()
            errors["base"] = "cannot_connect"
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(ADDRESS, user_input),
            errors=errors,
        )

    @override
    async def async_step_zeroconf(
        self, discovery_info: ZeroconfServiceInfo
    ) -> ConfigFlowResult:
        """Found on the network."""
        self._data = {
            CONF_HOST: discovery_info.host,
            CONF_PORT: discovery_info.port or DEFAULT_PORT,
        }
        # Ask the board itself: a name on the network can be anybody's.
        who = await self._who()
        if not who or who != discovery_info.properties.get("id"):
            return self.async_abort(reason="cannot_connect")
        entry = await self.async_set_unique_id(who)
        # Everybody on the network can read the id, so it proves nothing. An entry with a
        # key never follows an announcement: the key would go to whoever made it. One
        # without a key does, when nobody answers at the old address any more.
        moved = (
            entry is not None
            and not entry.data.get(CONF_KEY)
            and CONF_HOST in entry.data
            and not await self._still_at(entry, who)
        )
        self._abort_if_unique_id_configured(updates=dict(self._data) if moved else None)
        return await self._next()

    async def _still_at(self, entry: ConfigEntry, who: str) -> bool:
        """Return whether the board still answers where the entry says it is."""
        client = Folioscape(
            async_get_clientsession(self.hass),
            entry.data[CONF_HOST],
            entry.data[CONF_PORT],
        )
        try:
            return (await client.health()).get("id") == who
        except FolioscapeError:
            return False

    @override
    async def async_step_hassio(
        self, discovery_info: HassioServiceInfo
    ) -> ConfigFlowResult:
        """Found as an app on this Home Assistant."""
        config = discovery_info.config
        self._data = {
            CONF_HOST: config[CONF_HOST],
            CONF_PORT: config[CONF_PORT],
            CONF_KEY: config[CONF_KEY],
            CONF_APP: True,
        }
        if not (who := await self._who()):
            return self.async_abort(reason="cannot_connect")
        await self.async_set_unique_id(who)
        self._abort_if_unique_id_configured(updates=dict(self._data))
        return await self._next()

    async def async_step_pin(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for the PIN. Only the key we get for it is kept."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if not (errors := await self._try_pin(user_input[CONF_PIN])):
                return await self.async_step_confirm()
        return self.async_show_form(step_id="pin", data_schema=PIN, errors=errors)

    async def async_step_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask whether amounts may be stored in Home Assistant."""
        if user_input is not None:
            return self.async_create_entry(
                title="Folioscape", data=self._data, options=user_input
            )
        return self.async_show_form(step_id="confirm", data_schema=AMOUNTS)

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """The key no longer works: a new PIN, or everybody was signed out."""
        self._data = dict(entry_data)
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for the PIN again."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if not (errors := await self._try_pin(user_input[CONF_PIN])):
                return self.async_update_reload_and_abort(
                    self._get_reauth_entry(),
                    data_updates={CONF_KEY: self._data[CONF_KEY]},
                )
        return self.async_show_form(
            step_id="reauth_confirm", data_schema=PIN, errors=errors
        )

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """The server has moved to another address."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            self._data = {
                **entry.data,
                CONF_HOST: bare_host(user_input[CONF_HOST]),
                CONF_PORT: user_input[CONF_PORT],
            }
            if who := await self._who():
                await self.async_set_unique_id(who, raise_on_progress=False)
                self._abort_if_unique_id_mismatch(reason="another_board")
                return self.async_update_reload_and_abort(
                    entry, data_updates=self._data
                )
            errors["base"] = "cannot_connect"
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(
                ADDRESS, user_input or entry.data
            ),
            errors=errors,
        )

    @staticmethod
    @callback
    @override
    def async_get_options_flow(config_entry: ConfigEntry) -> FolioscapeOptionsFlow:
        """Return the options."""
        return FolioscapeOptionsFlow()


class FolioscapeOptionsFlow(OptionsFlowWithReload):
    """What can be changed afterwards."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Amounts, and the address other screens should use."""
        errors: dict[str, str] = {}
        if user_input is not None:
            address = user_input.get(CONF_SCREEN_ADDRESS, "").strip().rstrip("/")
            if address and not address.startswith(("http://", "https://")):
                errors[CONF_SCREEN_ADDRESS] = "invalid_address"
            else:
                return self.async_create_entry(
                    data={
                        CONF_AMOUNTS: user_input[CONF_AMOUNTS],
                        **({CONF_SCREEN_ADDRESS: address} if address else {}),
                    }
                )
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                probatio.Schema(
                    {
                        probatio.Required(CONF_AMOUNTS, default=False): bool,
                        probatio.Optional(CONF_SCREEN_ADDRESS): str,
                    }
                ),
                user_input or self.config_entry.options,
            ),
            errors=errors,
        )
