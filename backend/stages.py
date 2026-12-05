"""The deal stages (spec 3.1) and the rules that depend only on a stage and a date."""

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Stage:
    key: str
    label: str
    open: bool
    probability: int


STAGES: list[Stage] = [
    Stage("new", "New", True, 10),
    Stage("qualified", "Qualified", True, 25),
    Stage("proposal", "Proposal", True, 50),
    Stage("negotiation", "Negotiation", True, 75),
    Stage("won", "Won", False, 100),
    Stage("lost", "Lost", False, 0),
]

BY_KEY: dict[str, Stage] = {stage.key: stage for stage in STAGES}
KEYS: list[str] = [stage.key for stage in STAGES]
OPEN: list[str] = [stage.key for stage in STAGES if stage.open]
CLOSED: list[str] = [stage.key for stage in STAGES if not stage.open]

# The order a deal moves forward in. Lost isn't in it, so losing a deal never raises its furthest stage.
FURTHEST_ORDER: list[str] = ["new", "qualified", "proposal", "negotiation", "won"]


def label(key: str) -> str:
    return BY_KEY[key].label


def usual_probability(key: str) -> int:
    return BY_KEY[key].probability


def is_open(key: str) -> bool:
    return BY_KEY[key].open


def furthest(current: str, new: str) -> str:
    """The furthest stage after a deal reaches `new`, given the furthest it had reached."""
    if new not in FURTHEST_ORDER:
        return current
    if current not in FURTHEST_ORDER:
        return new
    return max(current, new, key=FURTHEST_ORDER.index)


def is_late(stage: str, close_date: date, today: date) -> bool:
    """Open with a close date before today. Closed deals are never late."""
    return is_open(stage) and close_date < today


def days_late(stage: str, close_date: date, today: date) -> int:
    return (today - close_date).days if is_late(stage, close_date, today) else 0


def expected_revenue(stage: str, value: int, probability: int) -> int | None:
    """Value times probability, to the nearest dollar (halves round up). Closed deals have none."""
    if not is_open(stage):
        return None
    return (value * probability + 50) // 100
