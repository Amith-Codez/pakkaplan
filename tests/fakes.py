"""A scripted stand-in for Gemini so agent tests are fast, offline and deterministic."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, TypeVar

from app.llm.client import AIResult, AIUnavailableError
from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)
Reply = dict[str, Any] | Exception | Callable[[str], dict[str, Any]]


class FakeLLM:
    """Answers each schema from a queue of scripted replies and records every call."""

    def __init__(self, replies: dict[str, list[Reply]], tokens: int = 100) -> None:
        self.replies = {k: list(v) for k, v in replies.items()}
        self.calls: list[tuple[str, str]] = []
        self.tokens = tokens

    async def generate(self, system: str, user: str, schema: type[T]) -> AIResult[T]:
        """Pop the next reply for this schema; an exception reply is raised."""
        self.calls.append((schema.__name__, user))
        queue = self.replies.get(schema.__name__, [])
        if not queue:
            raise AIUnavailableError("no scripted reply")
        reply = queue.pop(0) if len(queue) > 1 else queue[0]
        if isinstance(reply, Exception):
            raise reply
        data = reply(user) if callable(reply) else reply
        return AIResult(data=schema.model_validate(data), tokens=self.tokens)

    def count(self, schema_name: str) -> int:
        """How many times a schema was requested."""
        return sum(1 for name, _ in self.calls if name == schema_name)
