"""Starts a real Folioscape server for the tests."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

from folioscape_server import Board
import pytest


@pytest.fixture(autouse=True)
def _custom_integrations(enable_custom_integrations: None) -> None:
    """Let Home Assistant find the integration."""


@pytest.fixture
def board(tmp_path: Path, socket_enabled: None) -> Generator[Board]:
    """Return a running server."""
    running = Board(tmp_path)
    yield running
    running.stop()
