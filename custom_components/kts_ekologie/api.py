"""Read-only client for the published KTS collection schedules."""

from dataclasses import dataclass
from datetime import date
from math import ceil
from time import monotonic

from aiohttp import ClientError, ClientSession, ClientTimeout

DOMAIN = "kts_ekologie"
BASE_URL = "https://svozodpadu.eu/api"


class ApiError(Exception):
    """KTS could not return a valid response."""


class RateLimited(ApiError):
    """KTS asked clients to pause."""

    def __init__(self, retry_after: int) -> None:
        super().__init__("KTS rate limit reached")
        self.retry_after = retry_after


@dataclass(frozen=True)
class Collection:
    """One all-day collection."""

    day: date
    type_id: int
    name: str
    note: str | None


class Client:
    """Fetch schedules using Home Assistant's shared HTTP session."""

    def __init__(self, session: ClientSession) -> None:
        self.session = session
        self.retry_at = 0.0

    async def _get(self, path, **params):
        remaining = ceil(self.retry_at - monotonic())
        if remaining > 0:
            raise RateLimited(remaining)
        try:
            async with self.session.get(
                f"{BASE_URL}/{path}",
                headers={"User-Agent": "ha-kts/1.0"},
                params=params,
                timeout=ClientTimeout(total=15),
                allow_redirects=False,
            ) as response:
                if response.status == 429:
                    try:
                        delay = max(1, int(response.headers.get("Retry-After", "60")))
                    except ValueError:
                        delay = 60
                    self.retry_at = max(self.retry_at, monotonic() + delay)
                    raise RateLimited(ceil(self.retry_at - monotonic()))
                if response.status != 200:
                    raise ApiError(f"KTS returned HTTP {response.status}")
                return await response.json()
        except (ClientError, TimeoutError, ValueError):
            raise ApiError("Could not read the KTS response") from None

    async def cities(self):
        """Return published collection areas."""
        data = await self._get("cities")
        try:
            return [(int(city["id"]), str(city["name"]), city["note"]) for city in data]
        except (KeyError, TypeError, ValueError):
            raise ApiError("Invalid KTS area list") from None

    async def collections(self, city_id: int, start: date, end: date):
        """Return expanded dates, including both boundaries."""
        data = await self._get(
            f"cities/{city_id}/collections",
            **{"from": start.isoformat(), "to": end.isoformat()},
        )
        try:
            return tuple(
                Collection(date.fromisoformat(item["date"]), int(item["typeId"]),
                           str(item["type"]), item["note"])
                for item in data["collections"]
            )
        except (KeyError, TypeError, ValueError):
            raise ApiError("Invalid KTS schedule") from None
