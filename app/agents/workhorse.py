"""Workhorse: completes each task, one work package at a time, and fixes work sent back."""

from __future__ import annotations

from datetime import date

from pydantic import BaseModel

from app.agents.base import Usage, block, keep_valid, load_prompt
from app.llm.client import AIUnavailableError, LLMClient
from app.llm.schemas import BudgetPackageDraft, ChecklistPackageDraft, ScheduleDraft
from app.models import (
    BudgetLine,
    ChecklistItem,
    EventBrief,
    Issue,
    Milestone,
    Package,
    Plan,
    Slot,
    Task,
)
from app.rules.template import template_package

SCHEMAS: dict[Package, type[BaseModel]] = {
    Package.SCHEDULE: ScheduleDraft,
    Package.BUDGET: BudgetPackageDraft,
    Package.CHECKLIST: ChecklistPackageDraft,
}


def _to_plan(tasks: tuple[Task, ...], package: Package, draft: BaseModel) -> Plan:
    raw = draft.model_dump()
    if package == Package.SCHEDULE:
        return Plan(
            tasks=tasks,
            milestones=tuple(keep_valid(Milestone, raw["milestones"])),
            run_sheet=tuple(keep_valid(Slot, raw["run_sheet"])),
        )
    if package == Package.BUDGET:
        return Plan(tasks=tasks, budget=tuple(keep_valid(BudgetLine, raw["lines"])))
    return Plan(tasks=tasks, checklist=tuple(keep_valid(ChecklistItem, raw["items"])))


def _package_view(plan: Plan, package: Package) -> dict[str, object]:
    if package == Package.SCHEDULE:
        return plan.model_dump(mode="json", include={"milestones", "run_sheet"})
    if package == Package.BUDGET:
        return plan.model_dump(mode="json", include={"budget"})
    return plan.model_dump(mode="json", include={"checklist"})


class Workhorse:
    """Does the work Mastermind assigned and revises it when Devil's Advocate sends it back."""

    name = "Workhorse"

    def __init__(self, llm: LLMClient | None) -> None:
        self._llm = llm

    async def complete(
        self,
        brief: EventBrief,
        tasks: tuple[Task, ...],
        package: Package,
        *,
        today: date,
        usage: Usage,
        feedback: tuple[Issue, ...] = (),
        previous: Plan | None = None,
    ) -> Plan:
        """Complete one package; with ``feedback`` this is a revision of ``previous``."""
        if self._llm is not None:
            try:
                return await self._ask(
                    self._llm,
                    brief,
                    tasks,
                    package,
                    today=today,
                    usage=usage,
                    feedback=feedback,
                    previous=previous,
                )
            except AIUnavailableError:
                pass
        usage.fell_back(f"{self.name}:{package.value}", "workhorse")
        return template_package(brief, tasks, package)

    @staticmethod
    async def _ask(
        llm: LLMClient,
        brief: EventBrief,
        tasks: tuple[Task, ...],
        package: Package,
        *,
        today: date,
        usage: Usage,
        feedback: tuple[Issue, ...],
        previous: Plan | None,
    ) -> Plan:
        parts = [
            f"Package: {package.value}",
            block("brief", {**brief.model_dump(mode="json"), "today_in_india": today.isoformat()}),
            block("tasks", [t.model_dump(mode="json") for t in tasks]),
        ]
        if feedback and previous is not None:
            parts.append(
                block(
                    "feedback",
                    {
                        "problems": [i.message for i in feedback],
                        "previous_answer": _package_view(previous, package),
                    },
                )
            )
        result = await llm.generate(load_prompt("workhorse"), "\n".join(parts), SCHEMAS[package])
        usage.add(result.tokens, result.provider, "workhorse")
        return _to_plan(tasks, package, result.data)
