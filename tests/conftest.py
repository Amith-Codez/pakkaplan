"""Shared fixtures: a fixed 'today', a sensible brief and a plan that passes every rule."""

from __future__ import annotations

from datetime import date, timedelta

import pytest
from app.models import EventBrief, EventType, Plan
from app.rules.template import template_plan

TODAY = date(2026, 12, 9)


@pytest.fixture(autouse=True)
def offline(monkeypatch: pytest.MonkeyPatch) -> None:
    """Tests never call a real AI provider, even if keys are set in the shell."""
    for key in ("GEMINI_API_KEY", "GROQ_API_KEY"):
        monkeypatch.delenv(key, raising=False)


def make_brief(
    event_type: EventType = EventType.WEDDING,
    days: int = 75,
    budget: int = 1_200_000,
    guests: int = 250,
) -> EventBrief:
    """A brief relative to TODAY."""
    return EventBrief(
        event_type=event_type,
        event_date=TODAY + timedelta(days=days),
        budget_inr=budget,
        guests=guests,
    )


@pytest.fixture
def today() -> date:
    """The fixed date every rule test runs against."""
    return TODAY


@pytest.fixture
def brief() -> EventBrief:
    """A feasible wedding brief."""
    return make_brief()


@pytest.fixture
def plan(brief: EventBrief) -> Plan:
    """A plan that passes all twelve rules."""
    return template_plan(brief, TODAY)
