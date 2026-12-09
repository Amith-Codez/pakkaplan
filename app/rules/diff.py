"""Readable before/after lines for one package, so every correction can be shown as proof."""

from __future__ import annotations

from app.models import Package, Plan
from app.rules.money import format_inr


def package_lines(plan: Plan, package: Package) -> list[str]:
    """One human-readable line per item in a package."""
    if package is Package.SCHEDULE:
        marks = [f"{m.due_date.isoformat()} · {m.title}" for m in plan.milestones]
        return marks + [f"{s.start}-{s.end} · {s.title}" for s in plan.run_sheet]
    if package is Package.BUDGET:
        return [f"{b.category} · {format_inr(b.amount_inr)}" for b in plan.budget]
    return [f"{c.text} · by {c.due_date.isoformat()}" for c in plan.checklist]


def changes(before: Plan, after: Plan, package: Package) -> tuple[list[str], list[str]]:
    """Lines removed from and added to a package, in their original order."""
    old, new = package_lines(before, package), package_lines(after, package)
    kept_old, kept_new = set(new), set(old)
    return [line for line in old if line not in kept_old], [
        line for line in new if line not in kept_new
    ]
