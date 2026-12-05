"""The only code that reads the time, so tests can fix it.

today() is the date on this computer. now() is a timezone-aware UTC timestamp.
"""

from datetime import date, datetime, timezone

_fixed_now: datetime | None = None


def now() -> datetime:
    if _fixed_now is not None:
        return _fixed_now
    return datetime.now(timezone.utc)


def today() -> date:
    if _fixed_now is not None:
        return _fixed_now.astimezone().date()
    return date.today()


def fix(moment: datetime | None) -> None:
    """Fix the clock at a timezone-aware moment, or pass None to free it."""
    global _fixed_now
    if moment is not None and moment.tzinfo is None:
        raise ValueError("fix() needs a timezone-aware datetime")
    _fixed_now = moment
