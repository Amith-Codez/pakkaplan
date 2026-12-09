"""The planning loop: Mastermind -> Workhorse (in parallel) -> Devil's Advocate -> send back."""

from __future__ import annotations

import asyncio
import time
from collections import OrderedDict
from collections.abc import AsyncIterator
from datetime import date
from typing import Any

from app.agents.base import Usage
from app.agents.devils_advocate import DevilsAdvocate
from app.agents.mastermind import Mastermind
from app.agents.workhorse import Workhorse
from app.llm.client import LLMClient
from app.models import EventBrief, Issue, Meter, Package, Plan, Task
from app.rules.checks import RULE_IDS, run_checks
from app.rules.repair import repair_plan
from app.rules.template import merge
from app.rules.whatif import counter_offer

MAX_SEND_BACKS = 2
Event = dict[str, Any]


def _issues_json(issues: tuple[Issue, ...] | list[Issue]) -> list[dict[str, Any]]:
    return [i.model_dump(mode="json") for i in issues]


async def _work(
    hands: Workhorse,
    brief: EventBrief,
    tasks: tuple[Task, ...],
    packages: list[Package],
    *,
    today: date,
    usage: Usage,
    feedback: tuple[Issue, ...] = (),
    previous: Plan | None = None,
) -> list[tuple[Package, Plan]]:
    """Run Workhorse on several packages at the same time."""
    jobs = [
        hands.complete(
            brief,
            tasks,
            pkg,
            today=today,
            usage=usage,
            feedback=tuple(i for i in feedback if i.package == pkg),
            previous=previous,
        )
        for pkg in packages
    ]
    return list(zip(packages, await asyncio.gather(*jobs), strict=True))


def _audit(rounds: list[tuple[Issue, ...]], repaired: bool) -> list[Event]:
    """Explain what happened to every issue raised in every round."""
    trail: list[Event] = []
    for n, issues in enumerate(rounds, start=1):
        later = rounds[n] if n < len(rounds) else ()
        still = {(i.rule_id, i.package) for i in later}
        for issue in issues:
            if (issue.rule_id, issue.package) not in still and n < len(rounds):
                fix = f"Fixed by Workhorse in round {n + 1}"
            elif repaired and n == len(rounds):
                fix = "Fixed by code repair after two send-backs"
            else:
                fix = "Carried to the next round"
            trail.append({"round": n, **issue.model_dump(mode="json"), "outcome": fix})
    return trail


class Planner:
    """Runs one planning session and yields events the UI can show live."""

    def __init__(self, llm: LLMClient | None) -> None:
        self.mastermind = Mastermind(llm)
        self.workhorse = Workhorse(llm)
        self.devils_advocate = DevilsAdvocate(llm)

    async def run(self, brief: EventBrief, today: date) -> AsyncIterator[Event]:
        """Plan the event, streaming every agent step."""
        started, usage = time.monotonic(), Usage()
        yield {"type": "agent", "agent": "mastermind", "status": "working"}
        tasks = await self.mastermind.plan(brief, today, usage)
        yield {"type": "tasks", "tasks": [t.model_dump(mode="json") for t in tasks]}
        yield {"type": "agent", "agent": "workhorse", "status": "working", "round": 1}
        plan = Plan(tasks=tasks)
        for pkg, part in await _work(
            self.workhorse, brief, tasks, list(Package), today=today, usage=usage
        ):
            plan = merge(plan, part, pkg)
        for task in tasks:
            yield {"type": "task_done", "task_id": task.id, "package": task.package.value}
        rounds: list[tuple[Issue, ...]] = []
        repaired, infeasible, passed = False, False, RULE_IDS
        for n in range(1, MAX_SEND_BACKS + 2):
            yield {"type": "agent", "agent": "devils_advocate", "status": "working", "round": n}
            verdict, passed = await self.devils_advocate.review(
                brief, plan, today, usage, ask_ai=n == 1
            )
            rounds.append(verdict.issues)
            yield {
                "type": "review",
                "round": n,
                "approved": verdict.approved,
                "issues": _issues_json(verdict.issues),
                "passed": list(passed),
            }
            if verdict.approved:
                break
            if any(i.rule_id == "FEASIBILITY" for i in verdict.issues):
                infeasible = True
                break
            if n > MAX_SEND_BACKS:
                plan, repaired = repair_plan(brief, plan, today), True
                passed = tuple(
                    r
                    for r in RULE_IDS
                    if r not in {i.rule_id for i in run_checks(brief, plan, today)}
                )
                yield {"type": "repair", "passed": list(passed)}
                break
            packages = sorted({i.package for i in verdict.issues})
            yield {
                "type": "send_back",
                "round": n,
                "packages": [p.value for p in packages],
                "issues": _issues_json(verdict.issues),
            }
            yield {"type": "agent", "agent": "workhorse", "status": "working", "round": n + 1}
            for pkg, part in await _work(
                self.workhorse,
                brief,
                tasks,
                packages,
                today=today,
                usage=usage,
                feedback=verdict.issues,
                previous=plan,
            ):
                plan = merge(plan, part, pkg)
        meter = Meter(
            ai_calls=usage.ai_calls,
            tokens=usage.tokens,
            seconds=round(time.monotonic() - started, 1),
            source="ai" if usage.ai_calls else "template",
        )
        offer = counter_offer(brief) if infeasible else None
        yield {
            "type": "plan",
            "plan": plan.model_dump(mode="json"),
            "meter": meter.model_dump(),
            "rounds": len(rounds),
            "passed": list(passed),
            "audit": _audit(rounds, repaired),
            "feasible": not infeasible,
            "counter_offer": offer.model_dump() if offer else None,
            "fallbacks": usage.fallbacks,
        }


class PlanCache:
    """A small in-memory LRU of finished runs, keyed by brief and date (per server instance)."""

    def __init__(self, size: int = 64) -> None:
        self._size = size
        self._data: OrderedDict[str, list[Event]] = OrderedDict()

    @staticmethod
    def key(brief: EventBrief, today: date) -> str:
        """Cache key: the exact brief plus today's date."""
        return f"{brief.model_dump_json()}|{today.isoformat()}"

    def get(self, key: str) -> list[Event] | None:
        """Return a cached run and mark it recently used."""
        if key not in self._data:
            return None
        self._data.move_to_end(key)
        return self._data[key]

    def put(self, key: str, events: list[Event]) -> None:
        """Store a finished run, evicting the oldest if full."""
        self._data[key] = events
        self._data.move_to_end(key)
        while len(self._data) > self._size:
            self._data.popitem(last=False)
