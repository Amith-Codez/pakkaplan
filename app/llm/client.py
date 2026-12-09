"""The AI boundary: a small protocol, LLM-facing schemas and the Gemini adapter."""

from __future__ import annotations

import asyncio
import os
from dataclasses import dataclass
from typing import Protocol, TypeVar

from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)
DEFAULT_MODEL = "gemini-3.5-flash-lite"
CALL_TIMEOUT_S = 25.0


class AIUnavailableError(RuntimeError):
    """The model could not answer in time or in the right shape."""


@dataclass(frozen=True)
class AIResult[M: BaseModel]:
    """A schema-validated model answer and what it cost."""

    data: M
    tokens: int


class LLMClient(Protocol):
    """Anything that can turn a system prompt and user data into a validated schema."""

    async def generate(self, system: str, user: str, schema: type[T]) -> AIResult[T]:
        """Return the model's answer parsed into ``schema``, or raise AIUnavailableError."""
        ...


class GeminiClient:
    """Gemini via the official google-genai SDK with JSON-schema output and a hard timeout."""

    def __init__(self, api_key: str, model: str = DEFAULT_MODEL, timeout_s: float = CALL_TIMEOUT_S) -> None:
        from google import genai  # imported lazily so tests never need the SDK online

        self._client = genai.Client(api_key=api_key)
        self._model = model
        self._timeout_s = timeout_s

    async def generate(self, system: str, user: str, schema: type[T]) -> AIResult[T]:  # pragma: no cover
        from google.genai import types

        config = types.GenerateContentConfig(
            system_instruction=system,
            response_mime_type="application/json",
            response_schema=schema,
            temperature=0.4,
        )
        try:
            resp = await asyncio.wait_for(
                self._client.aio.models.generate_content(model=self._model, contents=user, config=config),
                timeout=self._timeout_s,
            )
            data = schema.model_validate_json(resp.text or "")
        except Exception as exc:  # any SDK, network, timeout or parse failure means "no AI"
            raise AIUnavailableError(type(exc).__name__) from exc
        usage = resp.usage_metadata
        return AIResult(data=data, tokens=int(getattr(usage, "total_token_count", 0) or 0))


def client_from_env() -> LLMClient | None:
    """Build the Gemini client from the environment, or None to run on templates."""
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    return GeminiClient(api_key=key, model=os.environ.get("GEMINI_MODEL", DEFAULT_MODEL))
