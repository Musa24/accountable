"""What the API accepts: the field rules in spec 2.

Create models need their required fields. Patch models take any subset; a field
that can't be empty refuses null, and a field left out is left alone.
"""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field

from backend.tables import SQLITE_MAX_INT

# Something@something.something. Kept simple on purpose, and the same pattern as the frontend's.
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
SCHEME_PATTERN = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*://")
NAME_MAX = 200


def _blank_to_none(value: object) -> object:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _name(value: object) -> object:
    value = _blank_to_none(value)
    if value is None:
        raise ValueError("Enter a name")
    if isinstance(value, str) and len(value) > NAME_MAX:
        raise ValueError(f"Keep the name to {NAME_MAX} characters or fewer")
    return value


def _website(value: object) -> object:
    value = _blank_to_none(value)
    if isinstance(value, str) and not SCHEME_PATTERN.match(value):
        value = "https://" + value
    return value


def _email(value: object) -> object:
    value = _blank_to_none(value)
    if isinstance(value, str) and not EMAIL_PATTERN.match(value):
        raise ValueError("Enter an email address, like name@company.com")
    return value


def _description(value: object) -> object:
    value = _blank_to_none(value)
    if value is None:
        raise ValueError("Enter a description")
    return value


def _when(value: object) -> object:
    if value is None or value == "":
        raise ValueError("Enter when it happened")
    return value


def aware(value: datetime) -> datetime:
    """A time with no zone is taken as this computer's local time."""
    return value if value.tzinfo is not None else value.astimezone()


Name = Annotated[str, BeforeValidator(_name)]
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
Website = Annotated[str | None, BeforeValidator(_website)]
Email = Annotated[str | None, BeforeValidator(_email)]
Description = Annotated[str, BeforeValidator(_description)]
When = Annotated[datetime, BeforeValidator(_when)]
Money = Annotated[int, Field(ge=0, le=1_000_000_000_000)]
Percent = Annotated[int, Field(ge=0, le=100)]
# A record's id. One SQLite couldn't store can't belong to a record, so it gets a 422 for its field.
Id = Annotated[int, Field(ge=1, le=SQLITE_MAX_INT)]
StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email", "stage_change"]


class _In(BaseModel):
    model_config = ConfigDict(extra="ignore")


# Organizations


class OrganizationCreate(_In):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(_In):
    name: Name = None  # type: ignore[assignment]
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


# Contacts


class ContactCreate(_In):
    name: Name
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: Id | None = None
    status: Status = "lead"


class ContactPatch(_In):
    name: Name = None  # type: ignore[assignment]
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: Id | None = None
    status: Status = None  # type: ignore[assignment]


# Deals


class DealCreate(_In):
    name: Name
    organization_id: Id
    contact_id: Id | None = None
    stage: StageKey = "new"
    value: Money
    probability: Percent | None = None
    close_date: date | None = None


class DealPatch(_In):
    name: Name = None  # type: ignore[assignment]
    organization_id: Id = None  # type: ignore[assignment]
    contact_id: Id | None = None
    stage: StageKey = None  # type: ignore[assignment]
    value: Money = None  # type: ignore[assignment]
    probability: Percent = None  # type: ignore[assignment]
    close_date: date = None  # type: ignore[assignment]


class DealMove(_In):
    stage: StageKey
    before_deal_id: Id | None = None


# Activities


class ActivityCreate(_In):
    type: ActivityType
    contact_id: Id | None = None
    deal_id: Id | None = None
    description: Description
    occurred_at: When
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(_In):
    type: ActivityType = None  # type: ignore[assignment]
    contact_id: Id | None = None
    deal_id: Id | None = None
    description: Description = None  # type: ignore[assignment]
    occurred_at: When = None  # type: ignore[assignment]
    follow_up_date: date | None = None
    done: bool = None  # type: ignore[assignment]
