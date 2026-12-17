"""Expose all-day collection events."""

from datetime import datetime, time, timedelta

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([KtsCalendar(entry)])


class KtsCalendar(CoordinatorEntity, CalendarEntity):
    """Read-only calendar for one KTS area."""

    def __init__(self, entry):
        super().__init__(entry.runtime_data)
        self._attr_name = entry.title
        self._attr_unique_id = str(entry.data["city_id"])

    def _events(self):
        for item in self.coordinator.data:
            yield CalendarEvent(
                start=item.day, end=item.day + timedelta(days=1),
                summary=item.name, description=item.note,
            )

    @property
    def event(self):
        today = dt_util.now().date()
        return min(
            (event for event in self._events() if event.end > today),
            key=lambda event: event.start, default=None,
        )

    async def async_get_events(self, hass, start_date, end_date):
        zone = dt_util.DEFAULT_TIME_ZONE
        return sorted(
            (
                event for event in self._events()
                if datetime.combine(event.end, time.min, zone) > start_date
                and datetime.combine(event.start, time.min, zone) < end_date
            ),
            key=lambda event: event.start,
        )
