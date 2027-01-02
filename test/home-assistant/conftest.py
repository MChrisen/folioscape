"""Starts a real Folioscape server with an invented portfolio for the tests."""

from __future__ import annotations

from collections.abc import Generator
import json
import os
from pathlib import Path
import socket
import subprocess
import time
import urllib.request

import pytest

ROOT = Path(__file__).parents[2]


@pytest.fixture(autouse=True)
def _custom_integrations(enable_custom_integrations: None) -> None:
    """Let Home Assistant find the integration."""


class Board:
    """A running server."""

    host = "127.0.0.1"

    def __init__(self, folder: Path) -> None:
        """Start it."""
        with socket.socket() as probe:
            probe.bind((self.host, 0))
            self.port: int = probe.getsockname()[1]
        self.url = f"http://{self.host}:{self.port}"
        subprocess.run(
            ["node", ROOT / "test/home-assistant/seed.mjs", folder], check=True
        )
        self._process = subprocess.Popen(
            ["node", "--import", ROOT / "test/fake-yahoo.mjs", ROOT / "server.mjs"],
            env={
                **os.environ,
                "FAKE": str(folder / "fake.json"),
                "FAKE_NOW": "2027-01-20T17:00:00Z",
                "PORT": str(self.port),
                "HOST": self.host,
                "FOLIOSCAPE_DATA": str(folder),
                "FOLIOSCAPE_APP_KEY": "k" * 43,
            },
            stdout=subprocess.DEVNULL,
        )
        for _ in range(100):
            try:
                home = self.ask("home")
                if home["ready"] and home["live"]:
                    return
            except OSError:
                pass
            time.sleep(0.1)
        raise RuntimeError("The server never got its prices")

    def ask(self, path: str, method: str = "GET", body: dict | None = None) -> dict:
        """Ask it something directly."""
        request = urllib.request.Request(
            f"{self.url}/api/{path}",
            method=method,
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Origin": self.url, "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=10) as answer:
            return json.load(answer)

    def stop(self) -> None:
        """Stop it."""
        self._process.terminate()
        self._process.wait(10)


@pytest.fixture
def board(tmp_path: Path, socket_enabled: None) -> Generator[Board]:
    """Return a running server."""
    running = Board(tmp_path)
    yield running
    running.stop()
