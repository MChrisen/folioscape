"""The numbers of the day."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, override

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import PERCENTAGE, EntityCategory
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .coordinator import FolioscapeConfigEntry, FolioscapeCoordinator
from .entity import FolioscapeEntity, add_as_they_come, stock_ids

PARALLEL_UPDATES = 0

# The board's own fixed scale, the same for everybody.
WEATHER = [
    "waterspout",
    "thunder",
    "rain",
    "grey",
    "mist",
    "bright",
    "green",
    "bloom",
]
MARKET = ["overnight", "pre", "open", "after", "closed"]


@dataclass(frozen=True, kw_only=True)
class FolioscapeSensor(SensorEntityDescription):
    """A number, a word or a time."""

    value: Callable[[dict[str, Any]], Any]
    about: Callable[[dict[str, Any]], dict[str, Any]] | None = None
    # Most of it needs a portfolio with prices.
    needs_portfolio: bool = True


def _when(milliseconds: int | None) -> datetime | None:
    return dt_util.utc_from_timestamp(milliseconds / 1000) if milliseconds else None


def _mover(data: dict[str, Any], best: bool) -> dict[str, Any] | None:
    moved = [
        stock for stock in data["stocks"] if stock["live"] and stock["pct"] is not None
    ]
    if not moved:
        return None
    return (max if best else min)(moved, key=lambda stock: stock["pct"])


def _about_mover(best: bool) -> Callable[[dict[str, Any]], dict[str, Any]]:
    def about(data: dict[str, Any]) -> dict[str, Any]:
        stock = _mover(data, best)
        return {
            "percent": stock["pct"] if stock else None,
            "symbol": stock["symbol"] if stock else None,
        }

    return about


def _next_report(data: dict[str, Any]) -> dict[str, Any] | None:
    ahead = [stock for stock in data["stocks"] if stock["earnings"]]
    return min(ahead, key=lambda stock: stock["earnings"]["date"], default=None)


def _about_report(data: dict[str, Any]) -> dict[str, Any]:
    stock = _next_report(data)
    return {
        "stock": stock["name"] if stock else None,
        "symbol": stock["symbol"] if stock else None,
        "when": stock["earnings"]["when"] if stock else None,
        "estimate": stock["earnings"]["estimate"] if stock else None,
    }


def _name(stock: dict[str, Any] | None) -> str | None:
    return stock["name"] if stock else None


SENSORS = [
    FolioscapeSensor(
        key="day",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=2,
        value=lambda data: data["day"]["pct"],
    ),
    FolioscapeSensor(
        key="weather",
        device_class=SensorDeviceClass.ENUM,
        options=WEATHER,
        value=lambda data: data["day"]["weather"],
    ),
    FolioscapeSensor(
        key="currency_day",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=2,
        entity_registry_enabled_default=False,
        value=lambda data: data["day"]["currencyPct"],
    ),
    FolioscapeSensor(
        key="best",
        value=lambda data: _name(_mover(data, True)),
        about=_about_mover(True),
    ),
    FolioscapeSensor(
        key="worst",
        value=lambda data: _name(_mover(data, False)),
        about=_about_mover(False),
    ),
    FolioscapeSensor(
        key="next_earnings",
        device_class=SensorDeviceClass.DATE,
        value=lambda data: (
            date.fromisoformat(stock["earnings"]["date"])
            if (stock := _next_report(data))
            else None
        ),
        about=_about_report,
    ),
    FolioscapeSensor(
        key="time_weighted",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=1,
        value=lambda data: data["total"]["timeWeightedPct"],
    ),
    FolioscapeSensor(
        key="gain_percent",
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        suggested_display_precision=1,
        value=lambda data: data["total"]["gainPct"],
    ),
    FolioscapeSensor(
        key="stones",
        state_class=SensorStateClass.TOTAL,
        value=lambda data: data["stones"],
        about=lambda data: {"last_record": data["lastRecord"]},
    ),
    FolioscapeSensor(
        key="milestone",
        native_unit_of_measurement=PERCENTAGE,
        suggested_display_precision=1,
        value=lambda data: (data["milestone"] or {}).get("pct"),
    ),
    FolioscapeSensor(
        key="market",
        device_class=SensorDeviceClass.ENUM,
        options=MARKET,
        needs_portfolio=False,
        value=lambda data: data["market"]["state"],
        about=lambda data: {"exchange": data["market"]["exchange"]},
    ),
    FolioscapeSensor(
        key="market_opens",
        device_class=SensorDeviceClass.TIMESTAMP,
        needs_portfolio=False,
        value=lambda data: _when(data["market"]["opens"]),
    ),
    FolioscapeSensor(
        key="market_closes",
        device_class=SensorDeviceClass.TIMESTAMP,
        needs_portfolio=False,
        value=lambda data: _when(data["market"]["closes"]),
    ),
    FolioscapeSensor(
        key="prices_at",
        device_class=SensorDeviceClass.TIMESTAMP,
        entity_category=EntityCategory.DIAGNOSTIC,
        entity_registry_enabled_default=False,
        value=lambda data: _when(data["fetched"]),
    ),
    FolioscapeSensor(
        key="boards",
        entity_category=EntityCategory.DIAGNOSTIC,
        state_class=SensorStateClass.MEASUREMENT,
        needs_portfolio=False,
        value=lambda data: data["screens"]["connected"],
    ),
]


def _amount(key: str, value: Callable[[dict[str, Any]], Any]) -> FolioscapeSensor:
    return FolioscapeSensor(
        key=key,
        device_class=SensorDeviceClass.MONETARY,
        state_class=SensorStateClass.TOTAL,
        suggested_display_precision=0,
        value=value,
    )


# Only there when the user has said yes to amounts in Home Assistant.
AMOUNTS = [
    _amount("value", lambda data: data["total"]["value"]),
    _amount("day_change", lambda data: data["day"]["change"]),
    _amount("gain", lambda data: data["total"]["gain"]),
    _amount("milestone_left", lambda data: (data["milestone"] or {}).get("left")),
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FolioscapeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the numbers, and one for each stock."""
    coordinator = entry.runtime_data
    registry = er.async_get(hass)
    prefix = f"{entry.unique_id}_stock_"
    wanted = [*SENSORS, *(AMOUNTS if coordinator.amounts else [])]

    @callback
    def forget() -> None:
        """Remove the stocks that have been sold or hidden, and the amounts when they are no longer wanted."""
        ids = stock_ids(coordinator.data)
        stocks = None if ids is None else {prefix + one for one in ids}
        amounts = {f"{entry.unique_id}_{one.key}" for one in AMOUNTS}
        for entity in er.async_entries_for_config_entry(registry, entry.entry_id):
            sold = (
                stocks is not None
                and entity.unique_id.startswith(prefix)
                and entity.unique_id not in stocks
            )
            if sold or (not coordinator.amounts and entity.unique_id in amounts):
                registry.async_remove(entity.entity_id)

    forget()
    async_add_entities(BoardSensor(coordinator, one) for one in wanted)
    entry.async_on_unload(coordinator.async_add_listener(forget))
    add_as_they_come(
        entry,
        async_add_entities,
        stock_ids,
        lambda stock: [StockSensor(coordinator, stock)],
    )


class BoardSensor(FolioscapeEntity, SensorEntity):
    """Something about the whole portfolio."""

    entity_description: FolioscapeSensor

    def __init__(
        self, coordinator: FolioscapeCoordinator, description: FolioscapeSensor
    ) -> None:
        """Set up."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def _knows(self) -> bool:
        return (
            not self.entity_description.needs_portfolio
            or self.coordinator.data["ready"]
        )

    @property
    @override
    def native_value(self) -> Any:
        """Return the value."""
        if not self._knows:
            return None
        return self.entity_description.value(self.coordinator.data)

    @property
    @override
    def native_unit_of_measurement(self) -> str | None:
        """Return the unit. Amounts are in the currency of the board."""
        if self.entity_description.device_class is SensorDeviceClass.MONETARY:
            return self.coordinator.data["currency"]
        return super().native_unit_of_measurement

    @property
    @override
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return the rest of the story."""
        about = self.entity_description.about
        return about(self.coordinator.data) if about and self._knows else None


class StockSensor(FolioscapeEntity, SensorEntity):
    """The day of one stock."""

    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 2

    def __init__(self, coordinator: FolioscapeCoordinator, stock: str) -> None:
        """Set up."""
        super().__init__(coordinator, f"stock_{stock}")
        self._stock_id = stock
        self._attr_translation_key = "stock"
        self._attr_name = self._stock["name"] if self._stock else stock

    @property
    def _stock(self) -> dict[str, Any] | None:
        return next(
            (
                stock
                for stock in self.coordinator.data.get("stocks", [])
                if stock["id"] == self._stock_id
            ),
            None,
        )

    @property
    @override
    def native_value(self) -> float | None:
        """Return the change of the day."""
        return self._stock["pct"] if self._stock else None

    @property
    @override
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return the price and the next earnings. The share of the portfolio is not an amount, but it is told only with them."""
        if not (stock := self._stock):
            return None
        report = stock["earnings"] or {}
        about = {
            "symbol": stock["symbol"],
            "price": stock["price"],
            "currency": stock["currency"],
            "visiting": stock["visiting"],
            "reports_today": stock["reportsToday"],
            "next_earnings": report.get("date"),
        }
        if self.coordinator.amounts:
            about |= {
                "portfolio_share": stock["share"],
                "value": stock["value"],
                "day_change": stock["change"],
                "gain": stock["gain"],
            }
        return about
