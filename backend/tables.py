"""The four tables (spec 7.3), in SQLAlchemy Core."""

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    or_,
)
from sqlalchemy.types import TypeDecorator

from backend import clock

# The largest whole number SQLite stores, so no id is bigger.
SQLITE_MAX_INT = 2**63 - 1


class UTCDateTime(TypeDecorator):
    """Stores timestamps in UTC and gives them back timezone-aware."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Timestamps must be timezone-aware")
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        return value.replace(tzinfo=timezone.utc)


# Text that people sort by compares without regard to case, so "acme" sorts beside "Acme".
def _text(length: int | None = None) -> String:
    return String(length, collation="NOCASE")


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime, nullable=False, default=clock.now),
        Column("updated_at", UTCDateTime, nullable=False, default=clock.now, onupdate=clock.now),
    ]


metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", _text(200), nullable=False),
    Column("website", _text()),
    Column("industry", _text()),
    Column("notes", Text),
    *_timestamps(),
    Index("ix_organizations_name", "name"),
    Index("ix_organizations_industry", "industry"),
    Index("ix_organizations_website", "website"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", _text(200), nullable=False),
    Column("email", _text()),
    Column("phone", _text()),
    Column("job_title", _text()),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE")),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_name", "name"),
    Index("ix_contacts_email", "email"),
    Index("ix_contacts_phone", "phone"),
    Index("ix_contacts_job_title", "job_title"),
    Index("ix_contacts_status", "status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", _text(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Float, nullable=False),
    Column("furthest_stage", String(20), nullable=False),
    *_timestamps(),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
    Index("ix_deals_name", "name"),
    Index("ix_deals_value", "value"),
    Index("ix_deals_probability", "probability"),
    Index("ix_deals_created_at", "created_at"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False, default=""),
    Column("occurred_at", UTCDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    *_timestamps(),
    Index("ix_activities_contact_id", "contact_id", "occurred_at"),
    Index("ix_activities_deal_id", "deal_id", "occurred_at"),
    Index("ix_activities_occurred_at", "occurred_at"),
    Index("ix_activities_follow_up_date", "follow_up_date"),
)

contacts.append_constraint(
    CheckConstraint(contacts.c.status.in_(["lead", "qualified", "customer"]), name="ck_contacts_status")
)
deals.append_constraint(CheckConstraint(deals.c.value >= 0, name="ck_deals_value"))
deals.append_constraint(CheckConstraint(deals.c.probability.between(0, 100), name="ck_deals_probability"))
activities.append_constraint(
    CheckConstraint(activities.c.type.in_(["note", "call", "email", "stage_change"]), name="ck_activities_type")
)
# Exactly one of contact_id and deal_id.
activities.append_constraint(
    CheckConstraint(
        or_(
            and_(activities.c.contact_id.is_not(None), activities.c.deal_id.is_(None)),
            and_(activities.c.contact_id.is_(None), activities.c.deal_id.is_not(None)),
        ),
        name="ck_activities_one_record",
    )
)
