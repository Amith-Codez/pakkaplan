"""Devil's Advocate: checks every plan for mistakes and sends work back."""

from __future__ import annotations

from datetime import date

from app.agents.base import Usage, block, load_prompt
from app.llm.client import AIUnavailableError, LLMClient
from app.llm.schemas import ReviewDraft
from app.models import EventBrief, Issue, Package, Plan, Verdict
from app.rules.checks import RULE_IDS, run_checks

AI_RULE = "AI_REVIEW"
MAX_AI_ISSUES = 2
MAX_MESSAGE = 240


class DevilsAdvocate:
    """Twelve hard code checks that decide, plus an AI review for real-world risks.

    The AI may add at most two blocking issues; it can never clear a failed code check.
    """

    name = "Devil's Advocate"

    def __init__(self, llm: LLMClient | None) -> None:
        self._llm = llm

    async def review(
        self, brief: EventBrief, plan: Plan, today: date, usage: Usage, ask_ai: bool
    ) -> tuple[Verdict, tuple[str, ...]]:
        """Return the verdict and the ids of the code rules that passed."""
        code_issues = run_checks(brief, plan, today)
        failed = {i.rule_id for i in code_issues}
        passed = tuple(r for r in RULE_IDS if r not in failed)
        ai_issues: list[Issue] = []
        if ask_ai and self._llm is not None and "FEASIBILITY" not in failed:
            ai_issues = await self._ai_review(self._llm, brief, plan, code_issues, usage)
        issues = (*code_issues, *ai_issues)
        return Verdict(approved=not issues, issues=issues), passed

    @staticmethod
    async def _ai_review(
        llm: LLMClient, brief: EventBrief, plan: Plan, findings: list[Issue], usage: Usage
    ) -> list[Issue]:
        user = "\n".join(
            [
                block("brief", brief.model_dump(mode="json")),
                block("plan", plan.model_dump(mode="json", exclude={"tasks"})),
                block(
                    "code_findings", [i.message for i in findings] or ["all twelve checks passed"]
                ),
            ]
        )
        try:
            result = await llm.generate(load_prompt("devils_advocate"), user, ReviewDraft)
        except AIUnavailableError:
            usage.fell_back("Devil's Advocate:ai_review", "devils_advocate")
            return []
        usage.add(result.tokens, result.provider, "devils_advocate")
        packages = {p.value for p in Package}
        return [
            Issue(
                rule_id=AI_RULE,
                package=Package(i.package),
                message=i.message[:MAX_MESSAGE],
                source="ai",
            )
            for i in result.data.issues
            if i.blocking and i.package in packages and i.message.strip()
        ][:MAX_AI_ISSUES]
