"""Deterministic repairs: what Rebalance does, and the last resort after two rounds."""

from __future__ import annotations

from datetime import date, timedelta

from app.models import BudgetLine, ChecklistItem, EventBrief, Milestone, Package, Plan, Slot, Topic
from app.rules.catalog import CATERING, CONTINGENCY, CONTINGENCY_TARGET, profile_for
from app.rules.checks import minutes
from app.rules.money import split_exact

DAY_END = 23 * 60 + 59
MIN_SLOT = 5


def clip(day: date, lo: date, hi: date) -> date:
    """Clamp a date into ``[lo, hi]``."""
    return min(max(day, lo), hi)


def hhmm(total: int) -> str:
    """Minutes after midnight back to ``HH:MM``."""
    return f"{total // 60:02d}:{total % 60:02d}"


def _first_task(plan: Plan, package: Package) -> str:
    return next((t.id for t in plan.tasks if t.package == package), plan.tasks[0].id)


def rebalance_budget(brief: EventBrief, plan: Plan) -> tuple[BudgetLine, ...]:
    """Rebuild the budget so every money rule passes, keeping the user's proportions."""
    prof = profile_for(brief.event_type)
    owner = _first_task(plan, Package.BUDGET)
    current = {b.category: b for b in plan.budget if b.amount_inr > 0}
    for cat in prof.split:
        if not any(c.casefold() == cat.casefold() for c in current):
            current[cat] = BudgetLine(
                task_id=owner, category=cat, amount_inr=0, why="Added: required for this event."
            )
    amounts = _amounts(brief, current)
    known = {t.id for t in plan.tasks}
    lines = [
        BudgetLine(
            task_id=current[c].task_id if c in current and current[c].task_id in known else owner,
            category=c,
            amount_inr=amounts[c],
            why=current[c].why if c in current else "Reserve for surprises.",
        )
        for c in amounts
    ]
    return _cover_budget_tasks(plan, lines)


def _amounts(brief: EventBrief, current: dict[str, BudgetLine]) -> dict[str, int]:
    """New whole-rupee amounts: 7% reserve, every guest fed, the rest in the user's proportions.

    Every line gets at least one rupee, so a budget cut never silently zeroes a category.
    """
    prof = profile_for(brief.event_type)
    reserve = round(brief.budget_inr * CONTINGENCY_TARGET)
    spend = brief.budget_inr - reserve
    food_key = next(c for c in current if c.casefold() == CATERING.casefold())
    skip = {CATERING.casefold(), CONTINGENCY.casefold()}
    others = [c for c in current if c.casefold() not in skip]
    now = sum(current[c].amount_inr for c in (*others, food_key)) or 1
    proportional = round(current[food_key].amount_inr / now * spend)
    food = min(max(proportional, brief.guests * prof.plate_min_inr), spend - len(others))
    weights = {
        c: float(current[c].amount_inr or prof.split.get(c, 0.1) * brief.budget_inr) for c in others
    }
    shares = {c: v + 1 for c, v in split_exact(spend - food - len(others), weights).items()}
    computed = {**shares, food_key: food, CONTINGENCY: reserve}
    order = [c for c in current if c in computed] + [c for c in computed if c not in current]
    return {c: computed[c] for c in order}


def _cover_budget_tasks(plan: Plan, lines: list[BudgetLine]) -> tuple[BudgetLine, ...]:
    """Make sure every budget task owns at least one line (TASK_IDS)."""
    for task in (t for t in plan.tasks if t.package == Package.BUDGET):
        if any(b.task_id == task.id for b in lines):
            continue
        counts = {b.task_id: sum(x.task_id == b.task_id for x in lines) for b in lines}
        spare = next((i for i, b in enumerate(lines) if counts[b.task_id] > 1), None)
        if spare is not None:
            lines[spare] = lines[spare].model_copy(update={"task_id": task.id})
    return tuple(lines)


def repair_run_sheet(slots: tuple[Slot, ...]) -> tuple[Slot, ...]:
    """Sort, fix backwards slots and push clashes later, squeezing to fit the day."""
    if not slots:
        return slots
    ordered = sorted(slots, key=lambda s: minutes(s.start))
    durations = [max(MIN_SLOT, minutes(s.end) - minutes(s.start)) for s in ordered]
    start = minutes(ordered[0].start)
    room = DAY_END - start
    if sum(durations) > room:
        start = max(0, DAY_END - sum(durations))
        room = DAY_END - start
        scale = min(1.0, room / sum(durations))
        durations = [max(1, int(d * scale)) for d in durations]
    fixed: list[Slot] = []
    for slot, length in zip(ordered, durations, strict=True):
        end = min(start + length, DAY_END)
        fixed.append(
            slot.model_copy(update={"start": hhmm(start), "end": hhmm(max(end, start + 1))})
        )
        start = max(end, start + 1)
    return tuple(fixed)


def repair_milestones(brief: EventBrief, plan: Plan, today: date) -> tuple[Milestone, ...]:
    """Pull every milestone into the window and in front of its booking lead time."""
    prof = profile_for(brief.event_type)
    leads = {Topic.VENUE: prof.venue_lead_days, Topic.CATERING: prof.catering_lead_days}
    known = {t.id: t for t in plan.tasks}
    have = {m.task_id for m in plan.milestones}
    missing = [
        Milestone(task_id=t.id, title=t.title, due_date=t.due_date)
        for t in plan.tasks
        if t.package == Package.SCHEDULE
        and t.id not in have
        and not any(s.task_id == t.id for s in plan.run_sheet)
    ]
    out: list[Milestone] = []
    for m in (*plan.milestones, *missing):
        if m.task_id not in known:
            continue
        lead = leads.get(known[m.task_id].topic)
        hi = (
            brief.event_date
            if lead is None
            else max(today, brief.event_date - timedelta(days=lead))
        )
        out.append(
            m.model_copy(update={"due_date": clip(m.due_date, today, min(hi, brief.event_date))})
        )
    return tuple(out)


def repair_checklist(brief: EventBrief, plan: Plan, today: date) -> tuple[ChecklistItem, ...]:
    """Keep items of real tasks, date them inside the window, add one per uncovered task."""
    known = {t.id for t in plan.tasks}
    kept = [c for c in plan.checklist if c.task_id in known]
    covered = {c.task_id for c in kept}
    kept += [
        ChecklistItem(task_id=t.id, text=t.acceptance[:120] or t.title, due_date=t.due_date)
        for t in plan.tasks
        if t.id not in covered
    ]
    return tuple(
        c.model_copy(update={"due_date": clip(c.due_date, today, brief.event_date)}) for c in kept
    )


def _sheet_owner(plan: Plan) -> str:
    """The task the run sheet belongs to: the programme task if there is one."""
    programme = [t.id for t in plan.tasks if t.topic == Topic.PROGRAMME]
    return programme[0] if programme else _first_task(plan, Package.SCHEDULE)


def repair_plan(brief: EventBrief, plan: Plan, today: date) -> Plan:
    """Apply every repair. Afterwards all rules pass unless the brief itself is infeasible."""
    known = {t.id for t in plan.tasks}
    sheet_owner = _sheet_owner(plan)
    sheet = tuple(
        s if s.task_id in known else s.model_copy(update={"task_id": sheet_owner})
        for s in plan.run_sheet
    )
    base = plan.model_copy(update={"run_sheet": sheet})
    return base.model_copy(
        update={
            "budget": rebalance_budget(brief, base),
            "run_sheet": repair_run_sheet(sheet),
            "milestones": repair_milestones(brief, base, today),
            "checklist": repair_checklist(brief, base, today),
        }
    )
