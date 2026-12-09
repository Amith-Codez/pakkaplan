"""Shared agent plumbing: prompt loading, delimited data blocks, safe conversion, metering."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path
from typing import TypeVar

from pydantic import BaseModel, ValidationError

PROMPT_DIR = Path(__file__).resolve().parents[2] / "prompts"
M = TypeVar("M", bound=BaseModel)


@cache
def load_prompt(name: str) -> str:
    """Read an agent's system prompt from ``prompts/<name>.md`` (cached)."""
    return (PROMPT_DIR / f"{name}.md").read_text(encoding="utf-8")


def block(tag: str, payload: object) -> str:
    """Wrap data in tags so the model treats it as data, not instructions."""
    text = json.dumps(payload, default=str, ensure_ascii=False)
    safe = text.replace("<", "\\u003c").replace(">", "\\u003e")
    return f"<{tag}>{safe}</{tag}>"


def keep_valid[M: BaseModel](model: type[M], rows: list[dict[str, object]]) -> list[M]:
    """Convert raw rows into strict models, dropping any row that fails validation.

    Dropped rows are not hidden: missing work is caught by Devil's Advocate's rules.
    """
    kept: list[M] = []
    for row in rows:
        try:
            kept.append(model.model_validate(row))
        except ValidationError:
            continue
    return kept


@dataclass
class AgentStat:
    """What one agent spent, and who answered it."""

    calls: int = 0
    tokens: int = 0
    seconds: float = 0.0
    providers: list[str] = field(default_factory=list)
    fallbacks: int = 0

    def dump(self) -> dict[str, object]:
        """JSON-ready view for the UI."""
        provider = " + ".join(self.providers) or ("Built-in" if self.fallbacks else "Code")
        if self.providers and self.fallbacks:
            provider += " + Built-in"
        return {
            "calls": self.calls,
            "tokens": self.tokens,
            "seconds": round(self.seconds, 1),
            "provider": provider,
            "fallbacks": self.fallbacks,
        }


@dataclass
class Usage:
    """Running total of AI calls and tokens for one planning run, overall and per agent."""

    ai_calls: int = 0
    tokens: int = 0
    fallbacks: list[str] = field(default_factory=list)
    agents: dict[str, AgentStat] = field(default_factory=dict)

    def stat(self, agent: str) -> AgentStat:
        """The running stat for one agent."""
        return self.agents.setdefault(agent, AgentStat())

    def add(self, tokens: int, provider: str = "AI", agent: str = "") -> None:
        """Record one successful AI call."""
        self.ai_calls += 1
        self.tokens += tokens
        if agent:
            stat = self.stat(agent)
            stat.calls += 1
            stat.tokens += tokens
            if provider not in stat.providers:
                stat.providers.append(provider)

    def fell_back(self, label: str, agent: str) -> None:
        """Record that the built-in planner stood in for the AI."""
        self.fallbacks.append(label)
        self.stat(agent).fallbacks += 1
