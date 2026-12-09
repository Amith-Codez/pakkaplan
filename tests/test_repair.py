"""Code repair edge cases: overfull days, stray task ids, missing milestones."""

from __future__ import annotations

import itertools
from datetime import date

import pytest
from app.llm.client import client_from_env
from app.models import EventBrief, Milestone, Plan, Slot
from app.rules.checks import minutes, run_checks
from app.rules.repair import repair_plan, repair_run_sheet


def test_overfull_evening_is_squeezed_into_the_day() -> None:
    slots = tuple(
        Slot(task_id="T6", start=f"{20 + i}:00", end=f"{21 + i}:30", title=f"Part {i}")
        for i in range(3)
    )
    fixed = repair_run_sheet(slots)
    ends = [minutes(s.end) for s in fixed]
    assert all(minutes(a.end) <= minutes(b.start) for a, b in itertools.pairwise(fixed))
    assert max(ends) <= 23 * 60 + 59
    assert all(minutes(s.end) > minutes(s.start) for s in fixed)


def test_backwards_slot_is_given_a_minimum_length() -> None:
    fixed = repair_run_sheet((Slot(task_id="T6", start="18:00", end="17:00", title="Oops"),))
    assert (fixed[0].start, fixed[0].end) == ("18:00", "18:05")


def test_empty_run_sheet_stays_empty() -> None:
    assert repair_run_sheet(()) == ()


def test_stray_ids_are_reassigned_and_missing_milestones_added(
    brief: EventBrief, plan: Plan, today: date
) -> None:
    stray_slot = plan.run_sheet[0].model_copy(update={"task_id": "T42"})
    ghost = Milestone(task_id="T77", title="Ghost task", due_date=today)
    broken = plan.model_copy(
        update={
            "run_sheet": (stray_slot, *plan.run_sheet[1:]),
            "milestones": (ghost,),
        }
    )
    fixed = repair_plan(brief, broken, today)
    assert all(m.task_id != "T77" for m in fixed.milestones)
    assert {m.task_id for m in fixed.milestones} >= {"T1", "T2"}
    assert run_checks(brief, fixed, today) == []


def test_client_needs_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert client_from_env() is None
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setenv("GEMINI_MODEL", "some-model")
    client = client_from_env()
    assert client is not None and client.names == ["Gemini"]
