"""Counter-offers for impossible briefs and zero-AI stress tests."""

from __future__ import annotations

import math
from datetime import date, timedelta
from enum import StrEnum

from app.models import MAX_BUDGET_INR, MAX_GUESTS, CounterOffer, EventBrief, Plan, Topic
from app.rules.catalog import MAX_CATERING_SHARE, SNACKS_FACTOR, profile_for
from app.rules.checks import min_budget, minutes
from app.rules.money import format_inr
from app.rules.repair import hhmm

RUN_OVER_MIN = 45
MOVE_EARLIER_DAYS = 14


class Stress(StrEnum):
    """One-tap what-if scenarios, all answered by the rules without any AI call."""

    GUESTS_UP = "guests_up_20"
    BUDGET_DOWN = "budget_down_10"
    CATERER_CANCELS = "caterer_cancels"
    RUNS_OVER = "runs_over_45"
    MOVED_EARLIER = "moved_earlier_14"


def counter_offer(brief: EventBrief) -> CounterOffer | None:
    """Three honest ways to make an infeasible brief work, or None if it already works."""
    need = min_budget(brief)
    if brief.budget_inr >= need:
        return None
    plate = profile_for(brief.event_type).plate_min_inr
    food_money = brief.budget_inr * MAX_CATERING_SHARE
    max_guests = max(1, math.floor(food_money / plate))
    snacks = max(1, math.floor(food_money / (plate * SNACKS_FACTOR)))
    message = (
        f"Feeding {brief.guests} guests needs at least {format_inr(need)}. "
        f"Raise the budget to {format_inr(need)}, invite up to {max_guests} guests, "
        f"or serve snacks instead of a meal for up to {snacks} guests."
    )
    return CounterOffer(
        min_budget_inr=need, max_guests=max_guests, snacks_guests=snacks, message=message
    )


def _late_caterer(brief: EventBrief, plan: Plan) -> Plan:
    food = {t.id for t in plan.tasks if t.topic == Topic.CATERING}
    rebook = brief.event_date - timedelta(days=1)
    marks = tuple(
        m.model_copy(update={"due_date": rebook}) if m.task_id in food else m
        for m in plan.milestones
    )
    return plan.model_copy(update={"milestones": marks})


def _run_over(plan: Plan) -> Plan:
    if not plan.run_sheet:
        return plan
    first = plan.run_sheet[0]
    later = min(minutes(first.end) + RUN_OVER_MIN, 23 * 60 + 59)
    sheet = (first.model_copy(update={"end": hhmm(later)}), *plan.run_sheet[1:])
    return plan.model_copy(update={"run_sheet": sheet})


def apply_stress(
    brief: EventBrief, plan: Plan, stress: Stress, today: date
) -> tuple[EventBrief, Plan]:
    """Return the brief and plan as they would be under one stress scenario."""
    if stress == Stress.GUESTS_UP:
        return brief.model_copy(
            update={"guests": min(MAX_GUESTS, math.ceil(brief.guests * 1.2))}
        ), plan
    if stress == Stress.BUDGET_DOWN:
        return brief.model_copy(
            update={"budget_inr": max(1_000, min(MAX_BUDGET_INR, brief.budget_inr * 9 // 10))}
        ), plan
    if stress == Stress.CATERER_CANCELS:
        return brief, _late_caterer(brief, plan)
    if stress == Stress.RUNS_OVER:
        return brief, _run_over(plan)
    moved = max(today + timedelta(days=1), brief.event_date - timedelta(days=MOVE_EARLIER_DAYS))
    return brief.model_copy(update={"event_date": moved}), plan
