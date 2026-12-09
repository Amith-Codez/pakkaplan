"""Whole-rupee money helpers: Indian digit grouping and exact splits."""

from __future__ import annotations

from collections.abc import Mapping


def format_inr(amount: int) -> str:
    """Format whole rupees with Indian grouping, e.g. 1234567 -> '₹12,34,567'."""
    sign = "-" if amount < 0 else ""
    digits = str(abs(amount))
    if len(digits) <= 3:
        return f"{sign}₹{digits}"
    head, tail = digits[:-3], digits[-3:]
    pairs: list[str] = []
    while len(head) > 2:
        pairs.insert(0, head[-2:])
        head = head[:-2]
    if head:
        pairs.insert(0, head)
    return f"{sign}₹{','.join(pairs)},{tail}"


def split_exact(total: int, weights: Mapping[str, float]) -> dict[str, int]:
    """Split ``total`` by ``weights`` into whole rupees that add up to exactly ``total``.

    Uses the largest-remainder method so rounding never loses or invents a rupee.
    """
    weight_sum = sum(weights.values())
    raw = {k: total * w / weight_sum for k, w in weights.items()}
    floors = {k: int(v) for k, v in raw.items()}
    left = total - sum(floors.values())
    by_remainder = sorted(raw, key=lambda k: raw[k] - floors[k], reverse=True)
    for key in by_remainder[:left]:
        floors[key] += 1
    return floors
