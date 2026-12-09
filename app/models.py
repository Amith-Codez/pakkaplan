"""Typed data contracts shared by the agents, the rules and the API."""

from __future__ import annotations

from datetime import date
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_BUDGET_INR = 100_000_000
MAX_GUESTS = 5_000
MAX_DAYS_AHEAD = 730
TIME_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class Strict(BaseModel):
    """Base model: unknown fields are rejected and instances are immutable."""

    model_config = ConfigDict(extra="forbid", frozen=True)


class EventType(StrEnum):
    """Event types the planner knows how to budget and schedule."""

    WEDDING = "wedding"
    BIRTHDAY = "birthday"
    CORPORATE_OFFSITE = "corporate_offsite"
    CONFERENCE = "conference"
    COLLEGE_FEST = "college_fest"
    OTHER = "other"


class Package(StrEnum):
    """The three work packages Mastermind assigns to Workhorse."""

    SCHEDULE = "schedule"
    BUDGET = "budget"
    CHECKLIST = "checklist"


class Topic(StrEnum):
    """What a task is about; drives lead-time and coverage rules."""

    VENUE = "venue"
    CATERING = "catering"
    DECOR = "decor"
    INVITES = "invites"
    VENDORS = "vendors"
    LOGISTICS = "logistics"
    PROGRAMME = "programme"


class EventBrief(Strict):
    """The four inputs the user gives. Nothing else is accepted."""

    event_type: EventType
    event_date: date
    budget_inr: int = Field(ge=1_000, le=MAX_BUDGET_INR)
    guests: int = Field(ge=1, le=MAX_GUESTS)


class Task(Strict):
    """One unit of work Mastermind assigns to Workhorse."""

    id: str = Field(pattern=r"^T\d{1,2}$")
    title: str = Field(min_length=3, max_length=80)
    package: Package
    topic: Topic
    due_date: date
    acceptance: str = Field(min_length=3, max_length=160)


class Milestone(Strict):
    """A dated planning step before the event day."""

    task_id: str
    title: str = Field(min_length=3, max_length=80)
    due_date: date


class Slot(Strict):
    """One block of the event-day run sheet."""

    task_id: str
    start: str = Field(pattern=TIME_PATTERN)
    end: str = Field(pattern=TIME_PATTERN)
    title: str = Field(min_length=3, max_length=80)


class BudgetLine(Strict):
    """One category of the budget split, in whole rupees."""

    task_id: str
    category: str = Field(min_length=3, max_length=40)
    amount_inr: int = Field(ge=-MAX_BUDGET_INR, le=MAX_BUDGET_INR)
    why: str = Field(default="", max_length=160)


class ChecklistItem(Strict):
    """One tickable to-do tied to a task."""

    task_id: str
    text: str = Field(min_length=3, max_length=120)
    due_date: date


class Plan(Strict):
    """The full plan Workhorse produces and Devil's Advocate checks."""

    tasks: tuple[Task, ...] = Field(min_length=1, max_length=20)
    milestones: tuple[Milestone, ...] = Field(default=(), max_length=40)
    run_sheet: tuple[Slot, ...] = Field(default=(), max_length=20)
    budget: tuple[BudgetLine, ...] = Field(default=(), max_length=20)
    checklist: tuple[ChecklistItem, ...] = Field(default=(), max_length=60)


class Issue(Strict):
    """A mistake found by Devil's Advocate, routed back to one package."""

    rule_id: str
    package: Package
    message: str
    source: Literal["code", "ai"] = "code"


class Verdict(Strict):
    """Devil's Advocate's decision for one review round."""

    approved: bool
    issues: tuple[Issue, ...] = ()


class CounterOffer(Strict):
    """Honest alternatives when the brief cannot work as entered."""

    min_budget_inr: int
    max_guests: int
    snacks_guests: int
    message: str


class Meter(Strict):
    """What one planning run cost."""

    ai_calls: int = 0
    tokens: int = 0
    seconds: float = 0.0
    source: Literal["ai", "template", "cache"] = "template"
