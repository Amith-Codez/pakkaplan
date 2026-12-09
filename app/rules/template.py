"""Built-in planner used when the AI is unavailable. Its output always passes every rule."""

from __future__ import annotations

from datetime import date, timedelta

from app.models import (
    BudgetLine,
    ChecklistItem,
    EventBrief,
    EventType,
    Milestone,
    Package,
    Plan,
    Slot,
    Task,
    Topic,
)
from app.rules.catalog import profile_for
from app.rules.money import split_exact
from app.rules.repair import clip, repair_plan

WHY = {
    "Venue": "Space for every guest, booked early.",
    "Catering": "Food for every guest at a fair per-plate price.",
    "Contingency": "Reserve for surprises.",
}
RUN_SHEETS: dict[EventType, tuple[tuple[str, str, str], ...]] = {
    EventType.WEDDING: (
        ("16:00", "17:00", "Guests arrive and welcome drinks"),
        ("17:00", "19:00", "Ceremony"),
        ("19:00", "21:30", "Dinner and music"),
        ("21:30", "22:30", "Send-off and clean-up"),
    ),
    EventType.CONFERENCE: (
        ("08:30", "09:30", "Registration and breakfast"),
        ("09:30", "13:00", "Morning sessions"),
        ("13:00", "14:00", "Lunch"),
        ("14:00", "17:30", "Afternoon sessions and close"),
    ),
    EventType.CORPORATE_OFFSITE: (
        ("09:00", "10:00", "Arrival and kick-off"),
        ("10:00", "13:00", "Team workshops"),
        ("13:00", "14:00", "Lunch"),
        ("14:00", "18:00", "Activities and wrap-up"),
    ),
    EventType.COLLEGE_FEST: (
        ("10:00", "11:00", "Opening ceremony"),
        ("11:00", "14:00", "Competitions"),
        ("14:00", "15:00", "Food stalls"),
        ("15:00", "20:00", "Stage events and night show"),
    ),
}
DEFAULT_SHEET = (
    ("18:00", "18:45", "Guests arrive"),
    ("18:45", "20:00", "Main programme"),
    ("20:00", "21:30", "Dinner"),
    ("21:30", "22:00", "Thank-you and wrap-up"),
)


def template_tasks(brief: EventBrief, today: date) -> tuple[Task, ...]:
    """Mastermind's fallback breakdown: seven tasks across the three packages."""
    prof = profile_for(brief.event_type)
    ev = brief.event_date

    def due(days_before: int) -> date:
        return clip(ev - timedelta(days=days_before), today, ev)

    rows = (
        (
            "Book the venue",
            Package.SCHEDULE,
            Topic.VENUE,
            prof.venue_lead_days,
            "Venue confirmed in writing",
        ),
        (
            "Confirm the caterer",
            Package.SCHEDULE,
            Topic.CATERING,
            prof.catering_lead_days,
            "Menu and headcount agreed",
        ),
        (
            "Split the budget",
            Package.BUDGET,
            Topic.LOGISTICS,
            0,
            "Every rupee assigned, reserve kept",
        ),
        (
            "Send invitations",
            Package.CHECKLIST,
            Topic.INVITES,
            21,
            "All guests invited, RSVPs tracked",
        ),
        (
            "Book decor and vendors",
            Package.CHECKLIST,
            Topic.VENDORS,
            14,
            "Vendors confirmed with advance paid",
        ),
        (
            "Plan the event-day run sheet",
            Package.SCHEDULE,
            Topic.PROGRAMME,
            7,
            "Timed plan shared with the team",
        ),
        ("Final confirmations", Package.CHECKLIST, Topic.LOGISTICS, 2, "Every vendor reconfirmed"),
    )
    return tuple(
        Task(
            id=f"T{i}",
            title=title,
            package=pkg,
            topic=topic,
            due_date=due(days) if days else today,
            acceptance=done,
        )
        for i, (title, pkg, topic, days, done) in enumerate(rows, start=1)
    )


def template_package(brief: EventBrief, tasks: tuple[Task, ...], package: Package) -> Plan:
    """Workhorse's fallback for one package, as a partial plan."""
    mine = [t for t in tasks if t.package == package]
    if package == Package.BUDGET:
        shares = split_exact(brief.budget_inr, profile_for(brief.event_type).split)
        owner = mine[0].id if mine else tasks[0].id
        lines = tuple(
            BudgetLine(
                task_id=owner, category=c, amount_inr=a, why=WHY.get(c, f"{c} for the event.")
            )
            for c, a in shares.items()
        )
        return Plan(tasks=tasks, budget=lines)
    if package == Package.SCHEDULE:
        sheet_owner = next(
            (t.id for t in mine if t.topic == Topic.PROGRAMME), mine[-1].id if mine else "T1"
        )
        sheet = tuple(
            Slot(task_id=sheet_owner, start=a, end=b, title=c)
            for a, b, c in RUN_SHEETS.get(brief.event_type, DEFAULT_SHEET)
        )
        marks = tuple(
            Milestone(task_id=t.id, title=t.title, due_date=t.due_date)
            for t in mine
            if t.topic != Topic.PROGRAMME
        )
        return Plan(tasks=tasks, milestones=marks, run_sheet=sheet)
    items = tuple(
        ChecklistItem(task_id=t.id, text=t.acceptance, due_date=t.due_date) for t in tasks
    )
    return Plan(tasks=tasks, checklist=items)


def merge(base: Plan, part: Plan, package: Package) -> Plan:
    """Replace one package's output in ``base`` with ``part``'s."""
    fields = {
        Package.BUDGET: ("budget",),
        Package.SCHEDULE: ("milestones", "run_sheet"),
        Package.CHECKLIST: ("checklist",),
    }[package]
    return base.model_copy(update={f: getattr(part, f) for f in fields})


def template_plan(brief: EventBrief, today: date) -> Plan:
    """A complete plan from the built-in planner, repaired so every rule passes."""
    tasks = template_tasks(brief, today)
    plan = Plan(tasks=tasks)
    for package in Package:
        plan = merge(plan, template_package(brief, tasks, package), package)
    return repair_plan(brief, plan, today)
