"""Planning knowledge per event type, kept as data so every rule reads the same numbers."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta, timezone
from types import MappingProxyType
from typing import Final

from app.models import EventType

IST: Final = timezone(timedelta(hours=5, minutes=30), "IST")
CONTINGENCY: Final = "Contingency"
CATERING: Final = "Catering"
VENUE: Final = "Venue"
CONTINGENCY_MIN: Final = 0.05
CONTINGENCY_MAX: Final = 0.10
CONTINGENCY_TARGET: Final = 0.07
MAX_CATERING_SHARE: Final = 0.60
SNACKS_FACTOR: Final = 0.4
ROUND_TO: Final = 1_000


@dataclass(frozen=True)
class EventProfile:
    """What a sensible plan for one event type must contain."""

    label: str
    plate_min_inr: int
    split: MappingProxyType[str, float]
    venue_lead_days: int
    catering_lead_days: int


def _profile(
    label: str, plate: int, split: dict[str, float], venue: int, food: int
) -> EventProfile:
    return EventProfile(label, plate, MappingProxyType(split), venue, food)


PROFILES: Final = MappingProxyType(
    {
        EventType.WEDDING: _profile(
            "Wedding",
            600,
            {
                VENUE: 0.25,
                CATERING: 0.35,
                "Decor": 0.12,
                "Photography": 0.10,
                "Attire": 0.11,
                CONTINGENCY: 0.07,
            },
            60,
            30,
        ),
        EventType.BIRTHDAY: _profile(
            "Birthday",
            350,
            {VENUE: 0.25, CATERING: 0.45, "Decor": 0.13, "Cake and gifts": 0.10, CONTINGENCY: 0.07},
            14,
            7,
        ),
        EventType.CORPORATE_OFFSITE: _profile(
            "Corporate offsite",
            800,
            {VENUE: 0.30, CATERING: 0.30, "Travel": 0.20, "Activities": 0.13, CONTINGENCY: 0.07},
            30,
            14,
        ),
        EventType.CONFERENCE: _profile(
            "Conference",
            500,
            {VENUE: 0.30, CATERING: 0.30, "AV and tech": 0.18, "Speakers": 0.15, CONTINGENCY: 0.07},
            45,
            14,
        ),
        EventType.COLLEGE_FEST: _profile(
            "College fest",
            150,
            {
                VENUE: 0.15,
                CATERING: 0.30,
                "Stage and sound": 0.30,
                "Marketing": 0.18,
                CONTINGENCY: 0.07,
            },
            21,
            7,
        ),
        EventType.OTHER: _profile(
            "Event",
            350,
            {VENUE: 0.30, CATERING: 0.40, "Decor": 0.13, "Logistics": 0.10, CONTINGENCY: 0.07},
            21,
            7,
        ),
    }
)


def profile_for(event_type: EventType) -> EventProfile:
    """Return the planning profile for an event type."""
    return PROFILES[event_type]


def today_ist(now: datetime | None = None) -> date:
    """Today's date in India, whatever time zone the server runs in."""
    moment = now if now is not None else datetime.now(UTC)
    return moment.astimezone(IST).date()


def round_up(value: float, step: int = ROUND_TO) -> int:
    """Round up to the next multiple of ``step`` rupees."""
    whole = int(-(-value // step))
    return whole * step
