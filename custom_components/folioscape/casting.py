"""Opens the board on other screens in the house."""

from __future__ import annotations

import contextlib
from ipaddress import ip_address
import shlex
import socket
import threading
from uuid import UUID

from yarl import URL

from homeassistant.components import network
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er

from .const import CONF_APP, CONF_SCREEN_ADDRESS, DOMAIN
from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator

DASHCAST = "84912283"
ANSWER_WITHIN = 20


async def screen_address(hass: HomeAssistant, entry: FolioscapeConfigEntry) -> URL:
    """Return an address that works from a television.

    A Chromecast asks Google about names, so a name ending in .local means nothing to it.
    """
    if own := entry.options.get(CONF_SCREEN_ADDRESS):
        return URL(own)
    host: str = entry.data[CONF_HOST]
    port: int = entry.data[CONF_PORT]
    if entry.data.get(CONF_APP):
        # The app's own address only exists inside Home Assistant.
        told = entry.runtime_data.data.get("address")
        port = URL(told).port or port if told else port
        host = await network.async_get_source_ip(hass)
    else:
        try:
            address = ip_address(host)
        except ValueError:
            try:
                found = await hass.async_add_executor_job(
                    socket.getaddrinfo, host, port, socket.AF_INET, socket.SOCK_STREAM
                )
            except OSError as err:
                raise HomeAssistantError(
                    translation_domain=DOMAIN, translation_key="no_address"
                ) from err
            address = ip_address(found[0][4][0])
        host = (
            await network.async_get_source_ip(hass)
            if address.is_loopback
            else str(address)
        )
    return URL.build(scheme="http", host=host, port=port)


async def screen_url(
    hass: HomeAssistant,
    coordinator: FolioscapeCoordinator,
    name: str,
    guest: bool,
    device: str,
) -> str:
    """Return the whole address, with what it takes to get past the PIN once."""
    query = {"tv": "", "screen": name}
    if guest:
        query["guest"] = ""
    if coordinator.data["pin"] and (
        once := await coordinator.ask(coordinator.client.screen_pass(name, device))
    ):
        query["pass"] = once
    address = await screen_address(hass, coordinator.config_entry)
    return str((address / "").with_query(query))


def _chromecast(uuid: str, url: str | None, zeroconf: object) -> bool:
    """Open the address on a Chromecast, or close it when there is none.

    Home Assistant's own cast player cannot open web pages. The library it
    brings along can, through the DashCast receiver. Returns whether it was
    showing a page when asked to close.
    """
    # pylint: disable-next=import-outside-toplevel
    import pychromecast

    # pylint: disable-next=import-outside-toplevel
    from pychromecast.controllers.dashcast import DashCastController

    casts, browser = pychromecast.get_listed_chromecasts(
        uuids=[UUID(uuid)],
        tries=2,
        timeout=8,
        discovery_timeout=8,
        zeroconf_instance=zeroconf,
    )
    try:
        if not casts:
            raise TimeoutError("not found")
        cast = casts[0]
        cast.wait(timeout=10)
        if url is None:
            if cast.app_id != DASHCAST:
                return False
            cast.quit_app()
            return True
        controller = DashCastController()
        cast.register_handler(controller)
        answered = threading.Event()
        went: list[bool] = []

        def done(sent: bool, _answer: dict | None) -> None:
            went.append(sent)
            answered.set()

        # force: the page itself, not in a frame. A frame would refuse plain http.
        controller.load_url(url, force=True, callback_function=done)
        # The receiver leaves for the page at once, so it may never answer. Only a refusal counts.
        if answered.wait(ANSWER_WITHIN) and not went[0]:
            raise ConnectionError("refused")
        return True
    finally:
        try:
            for cast in casts:
                # A Chromecast that is switched off does not stop in time, and that is not the news.
                with contextlib.suppress(Exception):
                    cast.disconnect(timeout=3)
        finally:
            browser.stop_discovery()


async def _with_chromecast(hass: HomeAssistant, uuid: str, url: str | None) -> bool:
    # pylint: disable-next=import-outside-toplevel
    from homeassistant.components import zeroconf

    instance = await zeroconf.async_get_instance(hass)
    try:
        return await hass.async_add_executor_job(_chromecast, uuid, url, instance)
    except Exception as err:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="cast_failed",
            translation_placeholders={"error": str(err) or type(err).__name__},
        ) from err


async def cast(
    hass: HomeAssistant, entity_id: str, url: str, context: Context
) -> None:
    """Open the address on a media player, in the way that player understands."""
    entity = er.async_get(hass).async_get(entity_id)
    platform = entity.platform if entity else None

    async def call(domain: str, service: str, data: dict[str, object]) -> None:
        await hass.services.async_call(
            domain, service, data, blocking=True, context=context
        )

    match platform:
        case "cast":
            assert entity
            await _with_chromecast(hass, entity.unique_id, url)
        case "fully_kiosk":
            assert entity
            await call(platform, "load_url", {"device_id": [entity.device_id], "url": url})
        case "webostv":
            await call(
                platform,
                "command",
                {
                    "entity_id": entity_id,
                    "command": "system.launcher/open",
                    "payload": {"target": url},
                },
            )
        case "androidtv_remote":
            await call(
                "media_player",
                "play_media",
                {
                    "entity_id": entity_id,
                    "media_content_type": "url",
                    "media_content_id": url,
                },
            )
        case "androidtv":
            await call(
                platform,
                "adb_command",
                {
                    "entity_id": entity_id,
                    "command": "am start -a android.intent.action.VIEW -d "
                    + shlex.quote(url),
                },
            )
        case _:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="cannot_cast",
                translation_placeholders={"entity": entity_id},
            )


async def stop(hass: HomeAssistant, entity_id: str) -> None:
    """Close the board on a Chromecast, but only if that is what it shows."""
    entity = er.async_get(hass).async_get(entity_id)
    if not entity or entity.platform != "cast":
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="cannot_stop",
            translation_placeholders={"entity": entity_id},
        )
    await _with_chromecast(hass, entity.unique_id, None)
