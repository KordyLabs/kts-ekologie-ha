"""Date sensors for each waste type available in the schedule."""

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util


async def async_setup_entry(hass, entry, async_add_entities):
    coordinator = entry.runtime_data
    known = set()

    def add_types():
        pending = []
        for item in coordinator.data:
            if item.type_id not in known:
                known.add(item.type_id)
                pending.append(NextCollection(entry, item.type_id, item.name))
        if pending:
            async_add_entities(pending)

    add_types()
    entry.async_on_unload(coordinator.async_add_listener(add_types))


class NextCollection(CoordinatorEntity, SensorEntity):
    """Next collection day for one waste type."""

    _attr_device_class = SensorDeviceClass.DATE

    def __init__(self, entry, type_id, name):
        super().__init__(entry.runtime_data)
        self.type_id = type_id
        self._attr_name = f"{entry.title} {name}"
        self._attr_unique_id = f"{entry.data['city_id']}_{type_id}"

    @property
    def native_value(self):
        today = dt_util.now().date()
        return min(
            (item.day for item in self.coordinator.data
             if item.type_id == self.type_id and item.day >= today),
            default=None,
        )

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        self.async_on_remove(async_track_time_change(
            self.hass, self._midnight, hour=0, minute=0, second=0
        ))


    @callback
    def _midnight(self, now):
        self.async_write_ha_state()
