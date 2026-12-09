"""Mastermind: breaks the event down into tasks and assigns them to Workhorse."""

from __future__ import annotations

from datetime import date

from app.agents.base import Usage, block, keep_valid, load_prompt
from app.llm.client import AIUnavailableError, LLMClient
from app.llm.schemas import MastermindDraft
from app.models import EventBrief, Package, Task
from app.rules.template import template_tasks

MIN_TASKS = 3


class Mastermind:
    """Plans the work: 6-10 tasks, each assigned to one of the three packages."""

    name = "Mastermind"

    def __init__(self, llm: LLMClient | None) -> None:
        self._llm = llm

    async def plan(self, brief: EventBrief, today: date, usage: Usage) -> tuple[Task, ...]:
        """Return the task breakdown, from the AI or the built-in template."""
        if self._llm is not None:
            try:
                tasks = await self._ask(self._llm, brief, today, usage)
                if self._usable(tasks):
                    return tasks
            except AIUnavailableError:
                pass
        usage.fell_back(self.name, "mastermind")
        return template_tasks(brief, today)

    @staticmethod
    async def _ask(
        llm: LLMClient, brief: EventBrief, today: date, usage: Usage
    ) -> tuple[Task, ...]:
        user = block(
            "brief", {**brief.model_dump(mode="json"), "today_in_india": today.isoformat()}
        )
        result = await llm.generate(load_prompt("mastermind"), user, MastermindDraft)
        usage.add(result.tokens, result.provider, "mastermind")
        rows = [t.model_dump() for t in result.data.tasks]
        return tuple(keep_valid(Task, rows))

    @staticmethod
    def _usable(tasks: tuple[Task, ...]) -> bool:
        ids = [t.id for t in tasks]
        has_all = {t.package for t in tasks} == set(Package)
        return len(tasks) >= MIN_TASKS and len(set(ids)) == len(ids) and has_all
