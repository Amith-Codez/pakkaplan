"""Mistake-injection matrix: plant one mistake, prove exactly one rule catches it.

This is the proof behind "every mistake caught": 12 rules, 12 planted mistakes, 12 catches.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, timedelta

import pytest
from app.models import BudgetLine, EventBrief, Plan
from app.rules.checks import RULE_IDS, run_checks
from app.rules.repair import repair_plan

from tests.conftest import TODAY

Injector = Callable[[EventBrief, Plan], tuple[EventBrief, Plan]]


def _move(plan: Plan, src: str, dst: str, amount: int) -> Plan:
    """Move money between two budget lines, keeping the total unchanged."""

    def shift(b: BudgetLine) -> BudgetLine:
        delta = -amount if b.category == src else amount if b.category == dst else 0
        return b.model_copy(update={"amount_inr": b.amount_inr + delta})

    return plan.model_copy(update={"budget": tuple(shift(b) for b in plan.budget)})


def _amount(plan: Plan, category: str) -> int:
    return next(b.amount_inr for b in plan.budget if b.category == category)


def over_budget(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    lines = tuple(
        b.model_copy(update={"amount_inr": b.amount_inr + 5_000}) if b.category == "Decor" else b
        for b in plan.budget
    )
    return brief, plan.model_copy(update={"budget": lines})


def zero_line(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    return brief, _move(plan, "Photography", "Decor", _amount(plan, "Photography"))


def no_reserve(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    keep = brief.budget_inr * 2 // 100
    return brief, _move(plan, "Contingency", "Decor", _amount(plan, "Contingency") - keep)


def starve_guests(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    return brief, _move(plan, "Catering", "Venue", _amount(plan, "Catering") - 100_000)


def drop_category(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    lines = tuple(
        b.model_copy(update={"category": "Fireworks"}) if b.category == "Photography" else b
        for b in plan.budget
    )
    return brief, plan.model_copy(update={"budget": lines})


def after_event(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    late = plan.checklist[0].model_copy(update={"due_date": brief.event_date + timedelta(days=3)})
    return brief, plan.model_copy(update={"checklist": (late, *plan.checklist[1:])})


def shuffled_day(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    first, second, *rest = plan.run_sheet
    return brief, plan.model_copy(update={"run_sheet": (second, first, *rest)})


def clashing_slots(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    first, *rest = plan.run_sheet
    h, m = rest[0].start.split(":")
    longer = first.model_copy(update={"end": f"{h}:30" if m == "00" else f"{int(h) + 1:02d}:00"})
    return brief, plan.model_copy(update={"run_sheet": (longer, *rest)})


def late_venue(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    venue_id = next(t.id for t in plan.tasks if t.topic.value == "venue")
    marks = tuple(
        m.model_copy(update={"due_date": brief.event_date - timedelta(days=5)})
        if m.task_id == venue_id
        else m
        for m in plan.milestones
    )
    return brief, plan.model_copy(update={"milestones": marks})


def uncovered_task(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    first = plan.tasks[0].id
    return brief, plan.model_copy(
        update={"checklist": tuple(c for c in plan.checklist if c.task_id != first)}
    )


def unknown_task(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    stray = plan.budget[1].model_copy(update={"task_id": "T99"})
    return brief, plan.model_copy(update={"budget": (plan.budget[0], stray, *plan.budget[2:])})


def impossible_budget(brief: EventBrief, plan: Plan) -> tuple[EventBrief, Plan]:
    poor = brief.model_copy(update={"budget_inr": 200_000})
    return poor, repair_plan(poor, plan, TODAY)


MATRIX: dict[str, Injector] = {
    "BUDGET_SUM": over_budget,
    "POSITIVE_AMOUNTS": zero_line,
    "CONTINGENCY": no_reserve,
    "CATERING_PER_GUEST": starve_guests,
    "REQUIRED_CATEGORIES": drop_category,
    "DEADLINE_WINDOW": after_event,
    "DAY_OF_ORDER": shuffled_day,
    "NO_OVERLAP": clashing_slots,
    "LEAD_TIME": late_venue,
    "CHECKLIST_COVERAGE": uncovered_task,
    "TASK_IDS": unknown_task,
    "FEASIBILITY": impossible_budget,
}


def test_matrix_covers_every_rule() -> None:
    assert set(MATRIX) == set(RULE_IDS)
    assert len(RULE_IDS) == 12


def test_clean_plan_passes_all_rules(brief: EventBrief, plan: Plan, today: date) -> None:
    assert run_checks(brief, plan, today) == []


@pytest.mark.parametrize("rule_id", RULE_IDS)
def test_planted_mistake_is_caught_by_exactly_its_rule(
    rule_id: str, brief: EventBrief, plan: Plan, today: date
) -> None:
    bad_brief, bad_plan = MATRIX[rule_id](brief, plan)
    fired = {issue.rule_id for issue in run_checks(bad_brief, bad_plan, today)}
    assert fired == {rule_id}


@pytest.mark.parametrize("rule_id", [r for r in RULE_IDS if r != "FEASIBILITY"])
def test_code_repair_fixes_every_fixable_mistake(
    rule_id: str, brief: EventBrief, plan: Plan, today: date
) -> None:
    bad_brief, bad_plan = MATRIX[rule_id](brief, plan)
    assert run_checks(bad_brief, repair_plan(bad_brief, bad_plan, today), today) == []
