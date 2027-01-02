"""Talks to a Folioscape server on the home network."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any

import aiohttp
from yarl import URL

# The server sends a ping every 30 seconds.
SILENCE = 75


class FolioscapeError(Exception):
    """The server could not be reached, or gave an answer that makes no sense."""


class FolioscapeAuthError(FolioscapeError):
    """The server has a PIN, and the key is missing or no longer valid."""


class FolioscapeRefused(FolioscapeError):
    """The server understood the request and said no."""

    def __init__(self, reason: str, seconds: int | None = None) -> None:
        """Keep the server's own word for it."""
        super().__init__(reason)
        self.reason = reason
        self.seconds = seconds


class Folioscape:
    """One Folioscape server."""

    def __init__(
        self,
        session: aiohttp.ClientSession,
        host: str,
        port: int,
        key: str | None = None,
    ) -> None:
        """Remember where it is."""
        self._session = session
        self.url = URL.build(scheme="http", host=host, port=port)
        self.key = key

    def _headers(self) -> dict[str, str]:
        # The server only listens to its own pages, and this says that we mean it.
        headers = {"Origin": str(self.url.origin())}
        if self.key:
            headers["Authorization"] = f"Bearer {self.key}"
        return headers

    async def request(
        self,
        method: str,
        path: str,
        body: dict[str, Any] | None = None,
        query: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        """Ask for something and return the answer."""
        try:
            async with self._session.request(
                method,
                self.url / "api" / path,
                params=query,
                json=body,
                headers=self._headers(),
                timeout=aiohttp.ClientTimeout(total=15),
            ) as response:
                answer = await response.json(content_type=None)
                status = response.status
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise FolioscapeError(str(err) or type(err).__name__) from err
        if not isinstance(answer, dict):
            raise FolioscapeError("Unexpected answer")
        if status == 401:
            raise FolioscapeAuthError("locked")
        if status >= 400:
            raise FolioscapeRefused(
                str(answer.get("error", status)), answer.get("seconds")
            )
        return answer

    async def health(self) -> dict[str, Any]:
        """Return the id and the version, and more when we may know more."""
        return await self.request("GET", "health")

    async def unlock(self, pin: str) -> str:
        """Trade the PIN for a key of our own."""
        answer = await self.request(
            "POST", "unlock", {"pin": pin, "client": "Home Assistant"}
        )
        self.key = answer.get("key")
        return self.key or ""

    async def home(self, amounts: bool) -> dict[str, Any]:
        """Return everything at once."""
        return await self.request(
            "GET", "home", query={"amounts": "1"} if amounts else None
        )

    async def settings(self, **changes: Any) -> None:
        """Change some of the settings. None means automatic."""
        await self.request("PATCH", "settings", changes)

    async def guest(
        self, on: bool, minutes: int | None = None, indefinite: bool = False
    ) -> None:
        """Hide the amounts, until 03:00 unless told otherwise."""
        body: dict[str, Any] = {"on": on}
        if on and indefinite:
            body["indefinite"] = True
        elif on and minutes:
            body["minutes"] = minutes
        await self.request("PUT", "guest", body)

    async def dim_tonight(self, on: bool) -> None:
        """Dim every screen until 03:00."""
        await self.request("PUT", "dim-tonight", {"on": on})

    async def show_weekend(self, minutes: int = 5) -> None:
        """Show the history of the portfolio for a while."""
        await self.request("POST", "show-weekend", {"minutes": minutes})

    async def idea(self) -> None:
        """Give the man one of his ideas now."""
        await self.request("POST", "idea", {})

    async def reload(self) -> None:
        """Start every board over."""
        await self.request("POST", "reload", {})

    async def screen(self, screen: str | None = None, **changes: Any) -> None:
        """Change one screen, or all of them."""
        if screen:
            changes["id"] = screen
        await self.request("PUT", "screens", changes)

    async def forget_screen(self, screen: str) -> None:
        """Remove a screen that is no longer used."""
        await self.request("DELETE", "screens", {"id": screen})

    async def screen_pass(self, name: str, device: str) -> str | None:
        """Return what lets a device in without typing the PIN, or None without a PIN."""
        body = {"name": name, "device": device}
        return (await self.request("POST", "screens/pass", body)).get("pass")

    async def events(self) -> AsyncIterator[str]:
        """Yield the name of each thing that happens, for as long as the line holds."""
        try:
            async with self._session.get(
                self.url / "api" / "events",
                headers=self._headers(),
                timeout=aiohttp.ClientTimeout(
                    total=None, sock_connect=10, sock_read=SILENCE
                ),
            ) as response:
                if response.status == 401:
                    raise FolioscapeAuthError("locked")
                if response.status != 200:
                    raise FolioscapeError(f"The server answered {response.status}")
                # A day of prices can be a long line, so it is read in pieces.
                rest = b""
                async for chunk in response.content.iter_any():
                    *lines, rest = (rest + chunk).split(b"\n")
                    for line in lines:
                        if line.startswith(b"event:"):
                            yield line[6:].strip().decode()
                    if not rest.startswith(b"event:"[: len(rest)]):
                        # The rest of a data line is of no interest.
                        rest = b"data:"
        except (aiohttp.ClientError, TimeoutError) as err:
            raise FolioscapeError(str(err) or type(err).__name__) from err
