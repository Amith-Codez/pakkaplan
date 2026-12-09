"""Flat, permissive shapes the model fills in. Strict validation happens after, in app.models."""

from __future__ import annotations

from pydantic import BaseModel


class TaskDraft(BaseModel):
    """A task as Mastermind writes it."""

    id: str
    title: str
    package: str
    topic: str
    due_date: str
    acceptance: str


class MastermindDraft(BaseModel):
    """Mastermind's whole answer."""

    tasks: list[TaskDraft]


class MilestoneDraft(BaseModel):
    """A dated planning step."""

    task_id: str
    title: str
    due_date: str


class SlotDraft(BaseModel):
    """An event-day run-sheet block."""

    task_id: str
    start: str
    end: str
    title: str


class BudgetDraft(BaseModel):
    """A budget line in whole rupees."""

    task_id: str
    category: str
    amount_inr: int
    why: str


class ChecklistDraft(BaseModel):
    """A tickable item."""

    task_id: str
    text: str
    due_date: str


class ScheduleDraft(BaseModel):
    """Workhorse's answer for the schedule package."""

    milestones: list[MilestoneDraft]
    run_sheet: list[SlotDraft]


class BudgetPackageDraft(BaseModel):
    """Workhorse's answer for the budget package."""

    lines: list[BudgetDraft]


class ChecklistPackageDraft(BaseModel):
    """Workhorse's answer for the checklist package."""

    items: list[ChecklistDraft]


class ReviewIssueDraft(BaseModel):
    """One concern from Devil's Advocate's AI review."""

    package: str
    message: str
    blocking: bool


class ReviewDraft(BaseModel):
    """Devil's Advocate's AI review."""

    issues: list[ReviewIssueDraft]
