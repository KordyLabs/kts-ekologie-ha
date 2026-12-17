"""KTS Ekologie integration."""

from datetime import datetime, timedelta
import logging
from pathlib import Path
from zoneinfo import ZoneInfo

from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import DOMAIN, ApiError, Client, InvalidAuth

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


async def async_setup_entry(hass, entry):
    """Load the collection schedule and forward platforms."""
    client = Client(async_get_clientsession(hass), entry.data["token"])

    async def fetch():
        today = datetime.now(PRAGUE).date()
        try:
            return await client.collections(
                entry.data["city_id"], today - timedelta(days=31), today + timedelta(days=366)
            )
        except InvalidAuth as err:
            raise ConfigEntryAuthFailed from err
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
