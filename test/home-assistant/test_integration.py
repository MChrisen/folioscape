"""The integration against a real server."""

from __future__ import annotations

from ipaddress import ip_address
from unittest.mock import AsyncMock, patch

from folioscape_server import Board
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)

from custom_components.folioscape.api import FolioscapeError
from custom_components.folioscape.casting import screen_url
from custom_components.folioscape.config_flow import bare_host
from custom_components.folioscape.const import DOMAIN
from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.service_info.hassio import HassioServiceInfo
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo


def found(board: Board, name: str) -> ZeroconfServiceInfo:
    """Return what the network would say."""
    return ZeroconfServiceInfo(
        ip_address=ip_address(board.host),
        ip_addresses=[ip_address(board.host)],
        port=board.port,
        hostname="folioscape.local.",
        type="_folioscape._tcp.local.",
        name="Folioscape._folioscape._tcp.local.",
        properties={"id": name},
    )


async def set_up(
    hass: HomeAssistant, board: Board, data: dict | None = None, **options: object
) -> MockConfigEntry:
    """Set it up without the dialogue."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=board.ask("health")["id"],
        data={"host": board.host, "port": board.port, "key": None, **(data or {})},
        options=options,
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def test_people_paste_the_whole_address() -> None:
    """Every way of writing it is fine."""
    for text in ("pi.local", " http://pi.local:8787/config ", "pi.local:8787"):
        assert bare_host(text) == "pi.local"


async def test_found_on_the_network(hass: HomeAssistant, board: Board) -> None:
    """One press, and a second board at the same address is not another one."""
    who = board.ask("health")["id"]
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_ZEROCONF}, data=found(board, who)
    )
    assert result["step_id"] == "confirm"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"amounts": False}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_ZEROCONF}, data=found(board, who)
    )
    assert result["reason"] == "already_configured"


async def test_an_impostor_is_not_offered(hass: HomeAssistant, board: Board) -> None:
    """What the network says has to be what the board says."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": config_entries.SOURCE_ZEROCONF},
        data=found(board, "somebody else"),
    )
    assert result["reason"] == "cannot_connect"


@pytest.mark.parametrize(
    ("key", "follows"), [("k" * 43, False), (None, True)], ids=["with a key", "without"]
)
async def test_a_key_never_follows_an_announcement(
    hass: HomeAssistant, board: Board, key: str | None, follows: bool
) -> None:
    """Anybody can announce the right id, and would be sent the key."""
    who = board.ask("health")["id"]
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=who,
        data={"host": board.host, "port": 1, "key": key},
    )
    entry.add_to_hass(hass)
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_ZEROCONF}, data=found(board, who)
    )
    await hass.async_block_till_done()
    assert result["reason"] == "already_configured"
    assert entry.data["port"] == (board.port if follows else 1)


async def test_a_moment_after_a_break_is_heard(hass: HomeAssistant, board: Board) -> None:
    """The entity is there again before it says what happened."""
    entry = await set_up(hass, board)
    coordinator = entry.runtime_data
    event = "event.folioscape_moment"
    coordinator.async_set_update_error(FolioscapeError("away"))
    await hass.async_block_till_done()
    assert hass.states.get(event).state == "unavailable"
    went: list[tuple[str, str]] = []
    async_track_state_change_event(
        hass,
        event,
        lambda e: went.append((e.data["old_state"].state, e.data["new_state"].state)),
    )
    with patch.object(
        coordinator._moments, "find", return_value=[("market_open", {})]
    ):
        await coordinator.async_refresh()
        await hass.async_block_till_done()
    assert len(went) == 2
    assert went[0][0] == "unavailable"
    assert went[1][0] != "unavailable"
    assert hass.states.get(event).attributes["event_type"] == "market_open"


async def test_the_app_lets_itself_in(hass: HomeAssistant, board: Board) -> None:
    """The app has its own key, so a PIN makes no difference."""
    board.ask("pin", "PUT", {"pin": "4711-x"})
    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": config_entries.SOURCE_HASSIO},
        data=HassioServiceInfo(
            config={"host": board.host, "port": board.port, "key": "k" * 43},
            name="Folioscape",
            slug="folioscape",
            uuid="1",
        ),
    )
    assert result["step_id"] == "confirm"


async def test_a_new_pin(hass: HomeAssistant, board: Board) -> None:
    """When the key stops working Home Assistant asks, and goes on afterwards."""
    entry = await set_up(hass, board)
    # Everything from this machine is let in, so the server has to be told that this is not it.
    with patch(
        "custom_components.folioscape.api.Folioscape._headers",
        lambda self: {
            "Origin": str(self.url.origin()),
            "X-Forwarded-For": "192.168.1.50",
            **({"Authorization": f"Bearer {self.key}"} if self.key else {}),
        },
    ):
        board.ask("pin", "PUT", {"pin": "4711-x"})
        await entry.runtime_data.async_refresh()
        await hass.async_block_till_done()
        flow = next(
            flow
            for flow in hass.config_entries.flow.async_progress()
            if flow["context"]["source"] == config_entries.SOURCE_REAUTH
        )
        result = await hass.config_entries.flow.async_configure(
            flow["flow_id"], {"pin": "wrong"}
        )
        assert result["errors"] == {"base": "invalid_auth"}
        result = await hass.config_entries.flow.async_configure(
            flow["flow_id"], {"pin": "4711-x"}
        )
        assert result["reason"] == "reauth_successful"
        await hass.async_block_till_done()
        assert len(entry.data["key"]) == 43
        assert hass.states.get("sensor.folioscape_today").state == "2.44"


async def test_reconfigure(hass: HomeAssistant, board: Board) -> None:
    """The address can be changed, but only to the same board."""
    entry = await set_up(hass, board)
    result = await entry.start_reconfigure_flow(hass)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"host": f"http://{board.host}:1/", "port": board.port}
    )
    await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful"
    assert entry.data["host"] == board.host


async def test_casting(hass: HomeAssistant, board: Board) -> None:
    """Each player is told in its own language, and the address works from a television."""
    entry = await set_up(hass, board)
    registry = er.async_get(hass)

    def player(platform: str, unique_id: str = "x") -> str:
        entity = registry.async_get_or_create("media_player", platform, unique_id)
        hass.states.async_set(entity.entity_id, "idle", {"friendly_name": "The TV"})
        return entity.entity_id

    with patch(
        "custom_components.folioscape.casting.network.async_get_source_ip",
        AsyncMock(return_value="192.168.1.10"),
    ):
        url = await screen_url(hass, entry.runtime_data, "Køkken", True, "media_player.x")
        assert url.startswith(f"http://192.168.1.10:{board.port}/?tv=&screen=K")
        assert url.endswith("&guest=")
        lg = async_mock_service(hass, "webostv", "command")
        await hass.services.async_call(
            DOMAIN, "cast", {"entity_id": player("webostv")}, blocking=True
        )
        assert lg[0].data["command"] == "system.launcher/open"
        assert lg[0].data["payload"]["target"].endswith("?tv=&screen=The+TV")
        adb = async_mock_service(hass, "androidtv", "adb_command")
        await hass.services.async_call(
            DOMAIN,
            "cast",
            {"entity_id": player("androidtv"), "screen": "Den; reboot"},
            blocking=True,
        )
        assert adb[0].data["command"].endswith("&screen=Den%3B+reboot'")
        with patch(
            "custom_components.folioscape.casting._chromecast", return_value=True
        ) as chromecast:
            await hass.services.async_call(
                DOMAIN, "cast", {"entity_id": player("cast", "uuid-1")}, blocking=True
            )
            assert chromecast.call_args.args[0] == "uuid-1"
        with patch(
            "custom_components.folioscape.casting._chromecast",
            side_effect=TimeoutError("not found"),
        ), pytest.raises(HomeAssistantError):
            await hass.services.async_call(
                DOMAIN, "cast", {"entity_id": player("cast", "uuid-1")}, blocking=True
            )
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(
                DOMAIN, "cast", {"entity_id": player("samsungtv")}, blocking=True
            )


async def test_a_sold_stock_goes_away(hass: HomeAssistant, board: Board) -> None:
    """Nothing is left behind when a stock is sold or hidden, and amounts go when they are turned off."""
    entry = await set_up(hass, board, amounts=True)
    assert hass.states.get("sensor.folioscape_total_value").state == "14700"
    state = board.ask("portfolio")["state"]
    board.ask("portfolio", "PUT", {**state, "hidden": {"SYM:CCC": True}})
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()
    assert hass.states.get("sensor.folioscape_ccc") is None
    board.ask("portfolio", "PUT", state)
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()
    assert hass.states.get("sensor.folioscape_ccc").state == "20"
    hass.config_entries.async_update_entry(entry, options={"amounts": False})
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.folioscape_total_value") is None


async def test_the_server_is_away(hass: HomeAssistant, board: Board) -> None:
    """Everything becomes unavailable, and setting something says why."""
    entry = await set_up(hass, board)
    board.stop()
    await entry.runtime_data.async_refresh()
    assert hass.states.get("switch.folioscape_guest_mode").state == "unavailable"
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.do(entry.runtime_data.client.guest(True))
