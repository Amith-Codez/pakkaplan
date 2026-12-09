"""Stress tests and counter-offers, all computed by code."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

import pytest
from app.models import EventBrief, Plan
from app.rules.catalog import round_up, today_ist
from app.rules.checks import run_checks
from app.rules.template import template_plan
from app.rules.whatif import Stress, apply_stress, counter_offer

from tests.conftest import make_brief


@pytest.mark.parametrize(
    ("stress", "rule"),
    [
        (Stress.BUDGET_DOWN, "BUDGET_SUM"),
        (Stress.CATERER_CANCELS, "LEAD_TIME"),
        (Stress.RUNS_OVER, "NO_OVERLAP"),
    ],
)
def test_stress_breaks_the_expected_rule(
    stress: Stress, rule: str, brief: EventBrief, plan: Plan, today: date
) -> None:
    b, p = apply_stress(brief, plan, stress, today)
    assert rule in {i.rule_id for i in run_checks(b, p, today)}


def test_more_guests_can_starve_catering(today: date) -> None:
    tight = make_brief(budget=430_000, guests=250)

    b, p = apply_stress(tight, template_plan(tight, today), Stress.GUESTS_UP, today)
    assert b.guests == 300
    assert "CATERING_PER_GUEST" in {i.rule_id for i in run_checks(b, p, today)}


def test_moving_earlier_never_lands_in_the_past(plan: Plan, today: date) -> None:
    soon = make_brief(days=5)
    b, _ = apply_stress(soon, plan, Stress.MOVED_EARLIER, today)
    assert b.event_date == today + timedelta(days=1)


def test_runs_over_on_empty_sheet_is_harmless(brief: EventBrief, plan: Plan, today: date) -> None:
    empty = plan.model_copy(update={"run_sheet": ()})
    assert apply_stress(brief, empty, Stress.RUNS_OVER, today)[1] == empty


def test_counter_offer_numbers_for_the_sample() -> None:
    offer = counter_offer(make_brief(budget=50_000, guests=500))
    assert offer is not None
    assert (offer.min_budget_inr, offer.max_guests, offer.snacks_guests) == (500_000, 50, 125)
    assert "₹5,00,000" in offer.message
    assert counter_offer(make_brief()) is None


def test_today_is_computed_in_india() -> None:
    late_utc = datetime(2026, 12, 9, 20, 0, tzinfo=UTC)
    assert today_ist(late_utc) == date(2026, 12, 10)
    assert round_up(1) == 1_000 and round_up(2_000) == 2_000
