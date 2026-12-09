"""HTTP endpoints: stream a planning run, re-check an edited plan, stress-test, samples."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator
from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import Field

from app.llm.client import client_from_env, provider_names
from app.models import MAX_DAYS_AHEAD, EventBrief, EventType, Plan, Strict
from app.orchestrator import Event, PlanCache, Planner
from app.rules.catalog import today_ist
from app.rules.checks import RULE_IDS, run_checks
from app.rules.repair import repair_plan
from app.rules.whatif import Stress, apply_stress, counter_offer
from app.security.middleware import error

RUN_TIMEOUT_S = 55.0
HEARTBEAT_S = 8.0
router = APIRouter(prefix="/api")
cache = PlanCache()


class CheckRequest(Strict):
    """A brief and a (possibly hand-edited) plan to check or repair."""

    brief: EventBrief
    plan: Plan


class StressRequest(CheckRequest):
    """A check request plus the stress scenario to apply."""

    stress: Stress = Field(description="Which what-if to run")


def _line(event: Event) -> bytes:
    return (json.dumps(event, ensure_ascii=False) + "\n").encode("utf-8")


def _result(brief: EventBrief, plan: Plan) -> dict[str, Any]:
    issues = run_checks(brief, plan, today_ist())
    failed = {i.rule_id for i in issues}
    offer = counter_offer(brief)
    return {
        "approved": not issues,
        "issues": [i.model_dump(mode="json") for i in issues],
        "passed": [r for r in RULE_IDS if r not in failed],
        "counter_offer": offer.model_dump() if offer else None,
    }


async def _produce(brief: EventBrief, today: date, queue: asyncio.Queue[Event | None]) -> None:
    """Run the planner into a queue, ending with None; a slow run ends with an error event."""
    try:
        async with asyncio.timeout(RUN_TIMEOUT_S):
            async for event in Planner(client_from_env()).run(brief, today):
                await queue.put(event)
    except TimeoutError:
        await queue.put({"type": "error", "message": "Planning took too long. Please try again."})
    finally:
        await queue.put(None)


async def _drain(queue: asyncio.Queue[Event | None]) -> AsyncIterator[Event]:
    """Yield queued events, with a heartbeat whenever the agents are quiet for a while."""
    while True:
        try:
            event = await asyncio.wait_for(queue.get(), timeout=HEARTBEAT_S)
        except TimeoutError:
            yield {"type": "heartbeat"}
            continue
        if event is None:
            return
        yield event


async def _stream(brief: EventBrief) -> AsyncIterator[bytes]:
    """Stream a run (or replay a cached one) as NDJSON lines."""
    today = today_ist()
    key = PlanCache.key(brief, today)
    cached = cache.get(key)
    if cached is not None:
        for event in cached:
            yield _line({**event, "cached": True} if event["type"] == "plan" else event)
        return
    queue: asyncio.Queue[Event | None] = asyncio.Queue()
    task = asyncio.create_task(_produce(brief, today, queue))
    events: list[Event] = []
    async for event in _drain(queue):
        if event["type"] != "heartbeat":
            events.append(event)
        yield _line(event)
    await task
    if events and events[-1]["type"] == "plan":
        cache.put(key, events)


def date_problem(brief: EventBrief) -> str | None:
    """The event must be after today in India and at most two years away."""
    today = today_ist()
    if brief.event_date <= today:
        return "event_date: Pick a date after today."
    if brief.event_date > today + timedelta(days=MAX_DAYS_AHEAD):
        return "event_date: Pick a date within the next two years."
    return None


@router.post("/plan", response_model=None)
async def plan(brief: EventBrief) -> StreamingResponse | JSONResponse:
    """Stream a full three-agent planning run as NDJSON."""
    problem = date_problem(brief)
    if problem:
        return error(422, "invalid_input", problem)
    headers = {"Cache-Control": "no-store", "X-Accel-Buffering": "no"}
    return StreamingResponse(_stream(brief), media_type="application/x-ndjson", headers=headers)


@router.post("/check")
async def check(req: CheckRequest) -> dict[str, Any]:
    """Re-run the twelve rules on an edited plan. No AI, instant."""
    return _result(req.brief, req.plan)


@router.post("/rebalance")
async def rebalance(req: CheckRequest) -> dict[str, Any]:
    """Fix every rule that code can fix, then re-check. No AI."""
    fixed = repair_plan(req.brief, req.plan, today_ist())
    return {"plan": fixed.model_dump(mode="json"), **_result(req.brief, fixed)}


@router.post("/stress")
async def stress(req: StressRequest) -> dict[str, Any]:
    """Show which rules break under a what-if scenario. No AI."""
    brief, plan_ = apply_stress(req.brief, req.plan, req.stress, today_ist())
    return {
        "brief": brief.model_dump(mode="json"),
        "plan": plan_.model_dump(mode="json"),
        **_result(brief, plan_),
    }


@router.get("/samples")
async def samples() -> dict[str, Any]:
    """Two ready briefs: one that works and one that cannot."""
    today = today_ist()
    good = EventBrief(
        event_type=EventType.WEDDING,
        event_date=today + timedelta(days=75),
        budget_inr=1_200_000,
        guests=250,
    )
    bad = EventBrief(
        event_type=EventType.WEDDING,
        event_date=today + timedelta(days=40),
        budget_inr=50_000,
        guests=500,
    )
    return {"sample": good.model_dump(mode="json"), "impossible": bad.model_dump(mode="json")}


@router.get("/health")
async def health() -> JSONResponse:
    """Liveness and whether the AI is configured (never reveals the key)."""
    return JSONResponse(
        {
            "status": "ok",
            "ai": client_from_env() is not None,
            "providers": provider_names(),
            "rules": len(RULE_IDS),
            "today_ist": today_ist().isoformat(),
        }
    )
