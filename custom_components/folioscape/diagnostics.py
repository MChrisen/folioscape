"""What can be shown in a bug report: how it is set up, never what is owned."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .const import CONF_APP
from .coordinator import FolioscapeConfigEntry


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: FolioscapeConfigEntry
) -> dict[str, Any]:
    """Return it. Chosen one by one, so something new never slips out."""
    data = entry.runtime_data.data
    return {
        "version": data["version"],
        "app": bool(entry.data.get(CONF_APP)),
        "amounts": entry.runtime_data.amounts,
        "answering": entry.runtime_data.last_update_success,
        "pin": data["pin"],
        "ready": data["ready"],
        "live": data.get("live"),
        "market": data["market"],
        "stocks": len(data.get("stocks", [])),
        "settings": {
            key: data["settings"][key]
            for key in (
                "language",
                "market",
                "nightDim",
                "dim",
                "visitors",
                "antics",
                "christmas",
            )
        },
        "screens": [
            {
                key: screen[key]
                for key in ("on", "brightness", "connected", "helper", "by")
            }
            for screen in data["screens"]["screens"]
        ],
    }
