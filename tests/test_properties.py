"""Property-based tests: invariants that must hold for every possible brief, not just examples."""

from __future__ import annotations

from datetime import timedelta

from app.models import EventBrief, EventType
from app.rules.checks import min_budget, run_checks
from app.rules.money import format_inr, split_exact
from app.rules.repair import repair_plan
from app.rules.template import template_plan
from app.rules.whatif import counter_offer
from hypothesis import given, settings
from hypothesis import strategies as st

from tests.conftest import TODAY

briefs = st.builds(
    EventBrief,
    event_type=st.sampled_from(list(EventType)),
    event_date=st.integers(min_value=1, max_value=730).map(lambda d: TODAY + timedelta(days=d)),
    budget_inr=st.integers(min_value=1_000, max_value=100_000_000),
    guests=st.integers(min_value=1, max_value=5_000),
)


@given(
    total=st.integers(min_value=0, max_value=10**9),
    weights=st.dictionaries(
        st.text(min_size=1, max_size=5), st.floats(0.01, 1.0), min_size=1, max_size=8
    ),
)
def test_split_never_loses_or_invents_a_rupee(total: int, weights: dict[str, float]) -> None:
    shares = split_exact(total, weights)
    assert sum(shares.values()) == total
    assert all(v >= 0 for v in shares.values())


@given(st.integers(min_value=-(10**12), max_value=10**12))
def test_inr_format_keeps_every_digit(n: int) -> None:
    text = format_inr(n)
    assert text.lstrip("-").startswith("₹")
    assert int(text.replace("₹", "").replace(",", "")) == n


@settings(max_examples=150, deadline=None)
@given(briefs)
def test_template_plan_passes_every_rule_whenever_the_brief_is_feasible(brief: EventBrief) -> None:
    issues = {i.rule_id for i in run_checks(brief, template_plan(brief, TODAY), TODAY)}
    if brief.budget_inr >= min_budget(brief):
        assert issues == set()
    else:
        assert "FEASIBILITY" in issues


@settings(max_examples=100, deadline=None)
@given(briefs)
def test_counter_offer_exists_exactly_when_brief_is_infeasible(brief: EventBrief) -> None:
    offer = counter_offer(brief)
    assert (offer is None) == (brief.budget_inr >= min_budget(brief))
    if offer is not None:
        assert offer.min_budget_inr > brief.budget_inr
        assert 1 <= offer.max_guests <= brief.guests
        assert offer.snacks_guests >= offer.max_guests


@settings(max_examples=100, deadline=None)
@given(briefs, st.integers(min_value=50, max_value=150))
def test_rebalance_after_budget_change_keeps_money_rules(brief: EventBrief, pct: int) -> None:
    plan = template_plan(brief, TODAY)
    changed = brief.model_copy(update={"budget_inr": max(1_000, brief.budget_inr * pct // 100)})
    fixed = repair_plan(changed, plan, TODAY)
    issues = {i.rule_id for i in run_checks(changed, fixed, TODAY)}
    assert {"BUDGET_SUM", "POSITIVE_AMOUNTS", "CONTINGENCY", "REQUIRED_CATEGORIES"}.isdisjoint(
        issues
    )
