"""Configure KTS using a published collection area."""

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.helpers import selector

from . import get_client
from .api import DOMAIN, ApiError, RateLimited


class KtsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Register one entry per collection area."""

    VERSION = 2

    async def async_step_user(self, user_input=None):
        try:
            self.cities = await get_client(self.hass).cities()
        except RateLimited:
            return self.async_abort(reason="rate_limited")
        except ApiError:
            return self.async_abort(reason="cannot_connect")
        if not self.cities:
            return self.async_abort(reason="no_areas")
        return await self.async_step_area()

    async def async_step_area(self, user_input=None):
        areas = {
            str(city_id): f"{name} — {note}" if note else name
            for city_id, name, note in self.cities
        }
        if user_input is not None:
            area = user_input["area"]
            await self.async_set_unique_id(area)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title=areas[area], data={"city_id": int(area)}
            )
        return self.async_show_form(step_id="area", data_schema=vol.Schema({
            vol.Required("area"): selector.SelectSelector(selector.SelectSelectorConfig(
                options=[{"value": key, "label": label} for key, label in areas.items()],
                mode=selector.SelectSelectorMode.DROPDOWN,
            ))
        }))
