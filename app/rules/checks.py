"""The twelve hard checks Devil's Advocate runs on every plan. Pure functions, no AI."""

from __future__ import annotations

import itertools
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta

from app.models import EventBrief, Issue, Package, Plan, Topic
from app.rules.catalog import (
    CATERING,
    CONTINGENCY,
    CONTINGENCY_MAX,
    CONTINGENCY_MIN,
    MAX_CATERING_SHARE,
    profile_for,
    round_up,
)
from app.rules.money import format_inr


@dataclass(frozen=True)
class Context:
    """Everything a rule needs: the brief, the plan and today's date in India."""

    brief: EventBrief
    plan: Plan
    today: date


RuleFn = Callable[[Context], list[Issue]]


def minutes(hhmm: str) -> int:
    """Convert ``HH:MM`` to minutes after midnight."""
    hours, mins = hhmm.split(":")
    return int(hours) * 60 + int(mins)


def _line(ctx: Context, category: str) -> int | None:
    wanted = category.casefold()
    found = [b.amount_inr for b in ctx.plan.budget if b.category.casefold() == wanted]
    return sum(found) if found else None


def _issue(rule_id: str, package: Package, message: str) -> list[Issue]:
    return [Issue(rule_id=rule_id, package=package, message=message)]


def budget_sum(ctx: Context) -> list[Issue]:
    """Budget lines must add up exactly to the budget."""
    total = sum(b.amount_inr for b in ctx.plan.budget)
    gap = total - ctx.brief.budget_inr
    if gap == 0:
        return []
    word = "over" if gap > 0 else "under"
    return _issue(
        "BUDGET_SUM",
        Package.BUDGET,
        f"Budget lines total {format_inr(total)}, {format_inr(abs(gap))} {word} the "
        f"{format_inr(ctx.brief.budget_inr)} budget.",
    )


def positive_amounts(ctx: Context) -> list[Issue]:
    """Every budget line must be more than zero."""
    bad = [b.category for b in ctx.plan.budget if b.amount_inr <= 0]
    if not bad:
        return []
    return _issue(
        "POSITIVE_AMOUNTS", Package.BUDGET, f"Zero or negative amount for: {', '.join(bad)}."
    )


def contingency(ctx: Context) -> list[Issue]:
    """A reserve of 5-10% must be kept for surprises."""
    amount = _line(ctx, CONTINGENCY) or 0
    share = amount / ctx.brief.budget_inr
    if CONTINGENCY_MIN <= share <= CONTINGENCY_MAX:
        return []
    return _issue(
        "CONTINGENCY",
        Package.BUDGET,
        f"Contingency is {share:.0%} of the budget; keep 5-10% for surprises.",
    )


def catering_per_guest(ctx: Context) -> list[Issue]:
    """Catering must cover every guest at the minimum price per plate."""
    amount = _line(ctx, CATERING)
    if amount is None:
        return []
    plate = profile_for(ctx.brief.event_type).plate_min_inr
    needed = ctx.brief.guests * plate
    if amount >= needed:
        return []
    return _issue(
        "CATERING_PER_GUEST",
        Package.BUDGET,
        f"Catering {format_inr(amount)} can't feed {ctx.brief.guests} guests; "
        f"needs at least {format_inr(needed)} ({format_inr(plate)} a plate).",
    )


def required_categories(ctx: Context) -> list[Issue]:
    """Each event type has budget categories it cannot do without."""
    have = {b.category.casefold() for b in ctx.plan.budget}
    missing = [c for c in profile_for(ctx.brief.event_type).split if c.casefold() not in have]
    if not missing:
        return []
    return _issue(
        "REQUIRED_CATEGORIES", Package.BUDGET, f"Missing budget for: {', '.join(missing)}."
    )


def deadline_window(ctx: Context) -> list[Issue]:
    """Every dated step must fall between today and the event day."""
    lo, hi = ctx.today, ctx.brief.event_date
    issues: list[Issue] = []
    late = [m.title for m in ctx.plan.milestones if not lo <= m.due_date <= hi]
    if late:
        issues += _issue(
            "DEADLINE_WINDOW",
            Package.SCHEDULE,
            f"Dates outside today-to-event window: {', '.join(late)}.",
        )
    stray = [c.text for c in ctx.plan.checklist if not lo <= c.due_date <= hi]
    if stray:
        issues += _issue(
            "DEADLINE_WINDOW",
            Package.CHECKLIST,
            f"Checklist dates outside today-to-event window: {', '.join(stray)}.",
        )
    return issues


def day_of_order(ctx: Context) -> list[Issue]:
    """The event-day run sheet must run forwards in time."""
    slots = ctx.plan.run_sheet
    backwards = [s.title for s in slots if minutes(s.end) <= minutes(s.start)]
    unsorted = any(minutes(a.start) > minutes(b.start) for a, b in itertools.pairwise(slots))
    if not backwards and not unsorted:
        return []
    detail = (
        f"slots end before they start: {', '.join(backwards)}"
        if backwards
        else "slots out of order"
    )
    return _issue("DAY_OF_ORDER", Package.SCHEDULE, f"Run sheet problem: {detail}.")


def no_overlap(ctx: Context) -> list[Issue]:
    """Two run-sheet slots cannot happen at the same time."""
    slots = sorted(ctx.plan.run_sheet, key=lambda s: minutes(s.start))
    clashes = [
        f"{a.title} / {b.title}"
        for a, b in itertools.pairwise(slots)
        if minutes(a.end) > minutes(b.start)
    ]
    if not clashes:
        return []
    return _issue("NO_OVERLAP", Package.SCHEDULE, f"Overlapping slots: {'; '.join(clashes)}.")


def lead_time(ctx: Context) -> list[Issue]:
    """Venue and caterer must be booked early enough to get them."""
    prof = profile_for(ctx.brief.event_type)
    leads = {Topic.VENUE: prof.venue_lead_days, Topic.CATERING: prof.catering_lead_days}
    topic_of = {t.id: t.topic for t in ctx.plan.tasks}
    late: list[str] = []
    for m in ctx.plan.milestones:
        lead = leads.get(topic_of.get(m.task_id, Topic.LOGISTICS))
        if lead is None:
            continue
        latest = max(ctx.today, ctx.brief.event_date - timedelta(days=lead))
        if m.due_date > latest:
            late.append(f"{m.title} (book by {latest.isoformat()})")
    if not late:
        return []
    return _issue("LEAD_TIME", Package.SCHEDULE, f"Booked too late: {', '.join(late)}.")


def checklist_coverage(ctx: Context) -> list[Issue]:
    """Every task needs at least one checklist item someone can tick."""
    covered = {c.task_id for c in ctx.plan.checklist}
    bare = [t.id for t in ctx.plan.tasks if t.id not in covered]
    if not bare:
        return []
    return _issue(
        "CHECKLIST_COVERAGE", Package.CHECKLIST, f"No checklist item for tasks: {', '.join(bare)}."
    )


def task_ids(ctx: Context) -> list[Issue]:
    """Every task must be completed, and every output must belong to a real task."""
    ids = {t.id for t in ctx.plan.tasks}
    done = {
        Package.BUDGET: {b.task_id for b in ctx.plan.budget},
        Package.SCHEDULE: {m.task_id for m in ctx.plan.milestones}
        | {s.task_id for s in ctx.plan.run_sheet},
        Package.CHECKLIST: {c.task_id for c in ctx.plan.checklist},
    }
    issues: list[Issue] = []
    for pkg, refs in done.items():
        mine = {t.id for t in ctx.plan.tasks if t.package == pkg}
        problems = sorted((mine - refs) | (refs - ids))
        if problems:
            issues += _issue(
                "TASK_IDS", pkg, f"Tasks not completed or unknown: {', '.join(problems)}."
            )
    return issues


def min_budget(brief: EventBrief) -> int:
    """Smallest budget that can feed every guest and still pay for everything else."""
    plate = profile_for(brief.event_type).plate_min_inr
    return round_up(brief.guests * plate / MAX_CATERING_SHARE)


def feasibility(ctx: Context) -> list[Issue]:
    """The budget must be able to feed every guest at all."""
    need = min_budget(ctx.brief)
    if ctx.brief.budget_inr >= need:
        return []
    return _issue(
        "FEASIBILITY",
        Package.BUDGET,
        f"{format_inr(ctx.brief.budget_inr)} can't host {ctx.brief.guests} guests; "
        f"the minimum is about {format_inr(need)}.",
    )


RULES: tuple[tuple[str, RuleFn], ...] = (
    ("BUDGET_SUM", budget_sum),
    ("POSITIVE_AMOUNTS", positive_amounts),
    ("CONTINGENCY", contingency),
    ("CATERING_PER_GUEST", catering_per_guest),
    ("REQUIRED_CATEGORIES", required_categories),
    ("DEADLINE_WINDOW", deadline_window),
    ("DAY_OF_ORDER", day_of_order),
    ("NO_OVERLAP", no_overlap),
    ("LEAD_TIME", lead_time),
    ("CHECKLIST_COVERAGE", checklist_coverage),
    ("TASK_IDS", task_ids),
    ("FEASIBILITY", feasibility),
)
RULE_IDS: tuple[str, ...] = tuple(rule_id for rule_id, _ in RULES)


def run_checks(brief: EventBrief, plan: Plan, today: date) -> list[Issue]:
    """Run all twelve rules and return every issue found, in rule order."""
    ctx = Context(brief=brief, plan=plan, today=today)
    return [issue for _, rule in RULES for issue in rule(ctx)]
