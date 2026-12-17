"""KTS Ekologie integration."""

from datetime import datetime, timedelta
import logging
from pathlib import Path
from zoneinfo import ZoneInfo

from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import DOMAIN, ApiError, Client, RateLimited

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.CALENDAR, Platform.SENSOR]
PRAGUE = ZoneInfo("Europe/Prague")


async def async_setup(hass, config):
    """Serve the optional dashboard card as a frontend resource."""
    card_path = Path(__file__).parent / "frontend" / "collection-plan-card.js"
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"/{DOMAIN}/collection-plan-card.js", str(card_path), False),
        # Keep existing dashboard resource URLs working after an update.
        StaticPathConfig(f"/{DOMAIN}/tomorrow-card.js", str(card_path), False),
    ])
    return True


def get_client(hass):
    """Share the API client and rate-limit cooldown across areas and setup flows."""
    if DOMAIN not in hass.data:
        hass.data[DOMAIN] = Client(async_get_clientsession(hass))
    return hass.data[DOMAIN]


async def async_migrate_entry(hass, entry):
    """Remove obsolete credentials without changing the configured area."""
    if entry.version == 1:
        data = dict(entry.data)
        data.pop("token", None)
        hass.config_entries.async_update_entry(entry, data=data, version=2)
    return entry.version == 2


async def async_setup_entry(hass, entry):
    """Load the collection schedule and forward platforms."""
    client = get_client(hass)

    async def fetch():
        today = datetime.now(PRAGUE).date()
        try:
            return await client.collections(
                entry.data["city_id"], today - timedelta(days=31), today + timedelta(days=366)
            )
        except RateLimited as err:
            raise UpdateFailed(str(err), retry_after=err.retry_after) from err
        except ApiError as err:
            raise UpdateFailed(str(err)) from err

    coordinator = DataUpdateCoordinator(
        hass, logging.getLogger(__name__), name=f"KTS {entry.title}",
        config_entry=entry, update_method=fetch, update_interval=timedelta(hours=12),
        always_update=False,
    )
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass, entry):
    """Unload entities and polling."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
