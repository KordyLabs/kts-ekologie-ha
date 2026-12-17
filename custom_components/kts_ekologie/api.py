"""Read-only client for the published KTS collection schedules."""

from dataclasses import dataclass
from datetime import date

from aiohttp import ClientError, ClientSession, ClientTimeout

DOMAIN = "kts_ekologie"
BASE_URL = "https://svozodpadu.eu/api"


class ApiError(Exception):
    """KTS could not return a valid response."""


class InvalidAuth(ApiError):
    """KTS rejected the token."""


@dataclass(frozen=True)
class Collection:
    """One all-day collection."""

    day: date
    type_id: int
    name: str
    note: str | None


class Client:
    """Fetch schedules using Home Assistant's shared HTTP session."""

    def __init__(self, session: ClientSession, token: str) -> None:
        self.session = session
        self.headers = {"Authorization": f"Bearer {token}"}

    async def _get(self, path, **params):
        try:
            async with self.session.get(
                f"{BASE_URL}/{path}",
                headers=self.headers,
                params=params,
                timeout=ClientTimeout(total=15),
                allow_redirects=False,
            ) as response:
                if response.status == 401:
                    raise InvalidAuth("KTS rejected the token")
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
