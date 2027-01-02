"""Constants for Folioscape."""

from datetime import timedelta
import logging

from homeassistant.const import Platform

DOMAIN = "folioscape"
LOGGER = logging.getLogger(__package__)

DEFAULT_PORT = 8787
MIN_BRIGHTNESS = 5

CONF_KEY = "key"
CONF_AMOUNTS = "amounts"
CONF_APP = "app"
CONF_SCREEN_ADDRESS = "screen_address"

AUTOMATIC = "automatic"

# The server says when something happens. This is only for the day it does not.
UPDATE_INTERVAL = timedelta(minutes=5)

PLATFORMS = [
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.CALENDAR,
    Platform.EVENT,
    Platform.NUMBER,
    Platform.SELECT,
    Platform.SENSOR,
    Platform.SWITCH,
    Platform.TIME,
]
