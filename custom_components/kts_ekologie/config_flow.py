"""Configure KTS using a token and a published collection area."""

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import DOMAIN, ApiError, Client, InvalidAuth

TOKEN_SCHEMA = vol.Schema({
    vol.Required("token"): selector.TextSelector(
        selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
    )
})


class KtsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Register one entry per collection area."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            self.token = user_input["token"].strip()
            try:
                self.cities = await Client(
                    async_get_clientsession(self.hass), self.token
                ).cities()
            except InvalidAuth:
                errors["base"] = "invalid_auth"
            except ApiError:
                errors["base"] = "cannot_connect"
            else:
                if self.cities:
                    return await self.async_step_area()
                errors["base"] = "no_areas"
        return self.async_show_form(step_id="user", data_schema=TOKEN_SCHEMA, errors=errors)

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
                title=areas[area], data={"city_id": int(area), "token": self.token}
            )
        return self.async_show_form(step_id="area", data_schema=vol.Schema({
            vol.Required("area"): selector.SelectSelector(selector.SelectSelectorConfig(
                options=[{"value": key, "label": label} for key, label in areas.items()],
                mode=selector.SelectSelectorMode.DROPDOWN,
            ))
        }))

    async def async_step_reauth(self, entry_data):
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input=None):
        errors = {}
        if user_input is not None:
            token = user_input["token"].strip()
            try:
                await Client(async_get_clientsession(self.hass), token).cities()
            except InvalidAuth:
                errors["base"] = "invalid_auth"
            except ApiError:
                errors["base"] = "cannot_connect"
            else:
                return self.async_update_reload_and_abort(
                    self._get_reauth_entry(), data_updates={"token": token}
                )
        return self.async_show_form(
            step_id="reauth_confirm", data_schema=TOKEN_SCHEMA, errors=errors
        )
