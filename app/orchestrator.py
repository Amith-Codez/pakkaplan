"""The planning loop: Mastermind -> Workhorse (in parallel) -> Devil's Advocate -> send back."""

from __future__ import annotations

import asyncio
import time
from collections import OrderedDict
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from app.agents.base import Usage
from app.agents.devils_advocate import DevilsAdvocate
from app.agents.mastermind import Mastermind
from app.agents.workhorse import Workhorse
from app.llm.client import LLMClient
from app.models import EventBrief, Issue, Meter, Package, Plan, Task
from app.rules.checks import RULE_IDS, run_checks
from app.rules.diff import changes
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


@dataclass
class _Run:
    """Mutable state of one planning session."""

    brief: EventBrief
    today: date
    usage: Usage = field(default_factory=Usage)
    started: float = field(default_factory=time.monotonic)
    tasks: tuple[Task, ...] = ()
    plan: Plan | None = None
    rounds: list[tuple[Issue, ...]] = field(default_factory=list)
    passed: tuple[str, ...] = RULE_IDS
    repaired: bool = False
    infeasible: bool = False
    done: bool = False
    changes: list[Event] = field(default_factory=list)

    def timed(self, agent: str, since: float) -> None:
        """Add the time since ``since`` to an agent's clock."""
        self.usage.stat(agent).seconds += time.monotonic() - since

    def record(self, before: Plan, packages: list[Package], round_no: int, by: str) -> None:
        """Keep the before/after lines of every package that changed."""
        for pkg in packages:
            removed, added = changes(before, self.current, pkg)
            if removed or added:
                self.changes.append(
                    {
                        "round": round_no,
                        "package": pkg.value,
                        "by": by,
                        "removed": removed,
                        "added": added,
                    }
                )

    @property
    def current(self) -> Plan:
        """The plan so far (always set once Workhorse has run)."""
        if self.plan is None:  # pragma: no cover - programming error, never reached in a run
            raise RuntimeError("Workhorse has not run yet")
        return self.plan


class Planner:
    """Runs one planning session and yields events the UI can show live."""

    def __init__(self, llm: LLMClient | None) -> None:
        self.mastermind = Mastermind(llm)
        self.workhorse = Workhorse(llm)
        self.devils_advocate = DevilsAdvocate(llm)

    async def run(self, brief: EventBrief, today: date) -> AsyncIterator[Event]:
        """Plan the event, streaming every agent step."""
        state = _Run(brief=brief, today=today)
        async for event in self._assign_and_work(state):
            yield event
        for n in range(1, MAX_SEND_BACKS + 2):
            async for event in self._review_round(state, n):
                yield event
            if state.done:
                break
        yield _result(state)

    async def _assign_and_work(self, s: _Run) -> AsyncIterator[Event]:
        """Mastermind assigns tasks; Workhorse completes all three packages in parallel."""
        yield {"type": "agent", "agent": "mastermind", "status": "working"}
        since = time.monotonic()
        s.tasks = await self.mastermind.plan(s.brief, s.today, s.usage)
        s.timed("mastermind", since)
        yield {"type": "tasks", "tasks": [t.model_dump(mode="json") for t in s.tasks]}
        yield {"type": "agent", "agent": "workhorse", "status": "working", "round": 1}
        await self._redo(s, list(Package), ())
        for task in s.tasks:
            yield {"type": "task_done", "task_id": task.id, "package": task.package.value}

    async def _redo(self, s: _Run, packages: list[Package], feedback: tuple[Issue, ...]) -> None:
        """Have Workhorse (re)do some packages and merge them into the plan."""
        before = s.plan
        plan = before or Plan(tasks=s.tasks)
        since = time.monotonic()
        done = await _work(
            self.workhorse,
            s.brief,
            s.tasks,
            packages,
            today=s.today,
            usage=s.usage,
            feedback=feedback,
            previous=s.plan,
        )
        s.timed("workhorse", since)
        for pkg, part in done:
            plan = merge(plan, part, pkg)
        s.plan = plan
        if before is not None:
            s.record(before, packages, len(s.rounds) + 1, "workhorse")

    async def _review_round(self, s: _Run, n: int) -> AsyncIterator[Event]:
        """Devil's Advocate reviews; approve, stop, repair, or send work back."""
        yield {"type": "agent", "agent": "devils_advocate", "status": "working", "round": n}
        since = time.monotonic()
        verdict, s.passed = await self.devils_advocate.review(
            s.brief, s.current, s.today, s.usage, ask_ai=n == 1
        )
        s.timed("devils_advocate", since)
        s.rounds.append(verdict.issues)
        issues = _issues_json(verdict.issues)
        yield {
            "type": "review",
            "round": n,
            "approved": verdict.approved,
            "issues": issues,
            "passed": list(s.passed),
        }
        s.infeasible = any(i.rule_id == "FEASIBILITY" for i in verdict.issues)
        s.done = verdict.approved or s.infeasible or n > MAX_SEND_BACKS
        if s.done:
            if not verdict.approved and not s.infeasible:
                yield _repair(s)
            return
        packages = sorted({i.package for i in verdict.issues})
        yield {
            "type": "send_back",
            "round": n,
            "packages": [p.value for p in packages],
            "issues": issues,
        }
        yield {"type": "agent", "agent": "workhorse", "status": "working", "round": n + 1}
        await self._redo(s, packages, verdict.issues)
        yield {
            "type": "revised",
            "round": n + 1,
            "changes": [c for c in s.changes if c["round"] == n + 1],
        }


def _repair(s: _Run) -> Event:
    """Last resort after two send-backs: fix in code and re-check."""
    before = s.current
    s.plan, s.repaired = repair_plan(s.brief, before, s.today), True
    s.record(before, list(Package), len(s.rounds), "code")
    failed = {i.rule_id for i in run_checks(s.brief, s.current, s.today)}
    s.passed = tuple(r for r in RULE_IDS if r not in failed)
    return {"type": "repair", "passed": list(s.passed), "changes": s.changes}


def _result(s: _Run) -> Event:
    """The final event: plan, cost meter, audit trail and any counter-offer."""
    meter = Meter(
        ai_calls=s.usage.ai_calls,
        tokens=s.usage.tokens,
        seconds=round(time.monotonic() - s.started, 1),
        source="ai" if s.usage.ai_calls else "template",
    )
    offer = counter_offer(s.brief) if s.infeasible else None
    return {
        "type": "plan",
        "plan": s.current.model_dump(mode="json"),
        "meter": meter.model_dump(),
        "rounds": len(s.rounds),
        "passed": list(s.passed),
        "audit": _audit(s.rounds, s.repaired),
        "feasible": not s.infeasible,
        "counter_offer": offer.model_dump() if offer else None,
        "fallbacks": s.usage.fallbacks,
        "agents": {name: stat.dump() for name, stat in s.usage.agents.items()},
        "changes": s.changes,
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
