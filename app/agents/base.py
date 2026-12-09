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
class Usage:
    """Running total of AI calls and tokens for one planning run."""

    ai_calls: int = 0
    tokens: int = 0
    fallbacks: list[str] = field(default_factory=list)

    def add(self, tokens: int) -> None:
        """Record one successful AI call."""
        self.ai_calls += 1
        self.tokens += tokens
