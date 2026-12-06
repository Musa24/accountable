"""The large data set, to check speed (spec 7.6): adds records on top of the sample
until there are 3,000 organizations, 3,000 contacts, 3,000 deals and 20,000 activities.

Shaped like the sample: most deals closed over the past three years, a few hundred open,
and follow-ups spread so only tens are due.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, func, insert, select

from backend import clock, stages
from backend.tables import activities, contacts, deals, organizations

SEED = 3_000
TARGET = {"organizations": 3_000, "contacts": 3_000, "deals": 3_000, "activities": 20_000}
BATCH = 1_000
OPEN_DEALS = 300
STEP = 1024.0

PREFIXES = [
    "North",
    "Blue",
    "Silver",
    "Granite",
    "Cedar",
    "Harbor",
    "Summit",
    "Maple",
    "River",
    "Iron",
    "Golden",
    "Pine",
    "Clear",
    "Bright",
    "Coastal",
    "Prairie",
    "Redwood",
    "Lake",
    "Stone",
    "Copper",
]
NOUNS = [
    "field",
    "gate",
    "bridge",
    "stone",
    "wood",
    "point",
    "crest",
    "view",
    "brook",
    "ridge",
    "haven",
    "line",
    "works",
    "path",
    "light",
]
SUFFIXES = [
    "Logistics",
    "Health",
    "Manufacturing",
    "Retail",
    "Credit Union",
    "Schools",
    "Analytics",
    "Biotech",
    "Engineering",
    "Dental",
    "Insurance",
    "Academy",
    "Outfitters",
    "Software",
    "Foods",
    "Energy",
]
INDUSTRIES = [
    "Software",
    "Healthcare",
    "Manufacturing",
    "Retail",
    "Financial services",
    "Logistics",
    "Education",
    "Energy",
    "Food and drink",
    "Construction",
]
FIRST = [
    "Ana",
    "Ben",
    "Cara",
    "Dev",
    "Ella",
    "Finn",
    "Gita",
    "Hugo",
    "Iris",
    "Jon",
    "Kira",
    "Liam",
    "Mina",
    "Nate",
    "Omar",
    "Pia",
    "Quinn",
    "Rosa",
    "Sean",
    "Tara",
    "Uma",
    "Vik",
    "Wren",
    "Yara",
    "Zane",
]
LAST = [
    "Abbott",
    "Banks",
    "Chandra",
    "Dalton",
    "Eriksen",
    "Flores",
    "Gupta",
    "Hayes",
    "Ibarra",
    "Jensen",
    "Khan",
    "Lowe",
    "Mendez",
    "Nolan",
    "Okafor",
    "Park",
    "Quist",
    "Rossi",
    "Silva",
    "Tanaka",
    "Ueda",
    "Vance",
    "Walsh",
    "Xu",
    "Young",
    "Zimmer",
]
TITLES = [
    "Operations Manager",
    "IT Director",
    "CFO",
    "Head of Sales",
    "Procurement Lead",
    "Office Manager",
    "CTO",
    "Project Manager",
    None,
]
DEAL_NAMES = [
    "Annual subscription, {n} seats",
    "Implementation and data migration",
    "Renewal",
    "Training package",
    "Pilot program",
    "Analytics add-on",
    "Support plan upgrade",
    "Reporting module",
    "Integration services",
    "Enterprise subscription, {n} seats",
]
NOTES = [
    "Called about next steps",
    "Sent the proposal",
    "Shared pricing",
    "Demo with the team",
    "Checked in",
    "Sent the contract",
    "Answered questions about integrations",
    "Agreed a timeline",
]


def _moment(day: date, rng: random.Random) -> datetime:
    return datetime.combine(day, time(rng.randint(9, 16), rng.randint(0, 59))).astimezone()


def _count(conn: Connection, table) -> int:
    return conn.scalar(select(func.count()).select_from(table)) or 0


def _insert(conn: Connection, table, rows: list[dict]) -> list[int]:
    """Insert in batches and return the new ids, in order."""
    if not rows:
        return []
    last = conn.scalar(select(func.max(table.c.id))) or 0
    for start in range(0, len(rows), BATCH):
        conn.execute(insert(table), rows[start : start + BATCH])
    return list(conn.scalars(select(table.c.id).where(table.c.id > last).order_by(table.c.id)))


def load_large(conn: Connection) -> None:
    rng = random.Random(SEED)
    today = clock.today()
    now = clock.now()

    # Organizations
    org_rows = []
    for n in range(TARGET["organizations"] - _count(conn, organizations)):
        name = f"{rng.choice(PREFIXES)}{rng.choice(NOUNS)} {rng.choice(SUFFIXES)} {n + 1}"
        slug = name.lower().replace(" ", "-")
        org_rows.append(
            {
                "name": name,
                "industry": rng.choice(INDUSTRIES),
                "website": f"https://{slug}.example",
                "notes": None,
                "created_at": now,
                "updated_at": now,
            }
        )
    org_ids = _insert(conn, organizations, org_rows)

    # Contacts, nearly all at an organization
    contact_rows = []
    contact_org: list[int | None] = []
    for n in range(TARGET["contacts"] - _count(conn, contacts)):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        org_id = rng.choice(org_ids) if rng.random() < 0.95 else None
        contact_org.append(org_id)
        contact_rows.append(
            {
                "name": f"{first} {last}",
                "email": f"{first}.{last}{n}@company{n % 500}.example".lower(),
                "phone": f"+1 555 {rng.randint(1000, 9999)}",
                "job_title": rng.choice(TITLES),
                "organization_id": org_id,
                "status": rng.choice(["lead", "qualified", "customer"]),
                "created_at": now,
                "updated_at": now,
            }
        )
    contact_ids = _insert(conn, contacts, contact_rows)
    people_at: dict[int, list[int]] = {}
    for contact_id, org_id in zip(contact_ids, contact_org, strict=True):
        if org_id is not None:
            people_at.setdefault(org_id, []).append(contact_id)

    # Deals: a few hundred open, the rest closed over the past three years
    positions = {
        key: conn.scalar(select(func.max(deals.c.position)).where(deals.c.stage == key)) or 0.0 for key in stages.KEYS
    }
    deal_rows = []
    histories: list[tuple[str, str, datetime]] = []  # from stage, to stage, when
    for n in range(TARGET["deals"] - _count(conn, deals)):
        org_id = rng.choice(org_ids)
        if n < OPEN_DEALS:
            stage = stages.OPEN[n % 4]
            close = today + timedelta(days=rng.randint(-20, 150))
            created_day = today - timedelta(days=rng.randint(5, 200))
            furthest = stage
        else:
            stage = "won" if rng.random() < 0.55 else "lost"
            close = today - timedelta(days=rng.randint(0, 3 * 365))
            created_day = close - timedelta(days=rng.randint(20, 120))
            furthest = "won" if stage == "won" else rng.choice(stages.OPEN)
        positions[stage] += STEP
        team = people_at.get(org_id, [])
        changed_at = _moment(close if not stages.is_open(stage) else min(today, close), rng)
        histories.append(("negotiation" if stage == "won" else furthest, stage, changed_at))
        deal_rows.append(
            {
                "name": rng.choice(DEAL_NAMES).format(n=rng.choice([10, 20, 25, 40, 60, 80])),
                "organization_id": org_id,
                "contact_id": rng.choice(team) if team and rng.random() < 0.85 else None,
                "stage": stage,
                "value": rng.randint(10, 300) * 500,
                "probability": stages.usual_probability(stage),
                "close_date": close,
                "position": positions[stage],
                "furthest_stage": furthest,
                "created_at": _moment(created_day, rng),
                "updated_at": changed_at,
            }
        )
    deal_ids = _insert(conn, deals, deal_rows)

    # Activities: a stage-change entry for each deal that has moved, then notes, calls and emails
    activity_rows = []
    for deal_id, row, (from_stage, to_stage, when) in zip(deal_ids, deal_rows, histories, strict=True):
        if from_stage == to_stage:
            continue
        activity_rows.append(
            {
                "type": "stage_change",
                "deal_id": deal_id,
                "contact_id": None,
                "description": "",
                "occurred_at": when,
                "follow_up_date": None,
                "done": False,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "created_at": when,
                "updated_at": when,
            }
        )
    remaining = TARGET["activities"] - _count(conn, activities) - len(activity_rows)
    for n in range(max(remaining, 0)):
        on_deal = rng.random() < 0.5
        day = today - timedelta(days=rng.randint(1, 3 * 365))
        when = _moment(day, rng)
        follow_up, done = None, False
        if n < 30:
            # A realistic handful due: overdue or due in the next week.
            follow_up = today + timedelta(days=rng.randint(-10, 7))
        elif rng.random() < 0.15:
            follow_up = day + timedelta(days=rng.randint(3, 30))
            # Any that would be due by next week are done, so only the 30 above show as due.
            done = follow_up <= today + timedelta(days=7)
        activity_rows.append(
            {
                "type": rng.choice(["note", "call", "email"]),
                "deal_id": rng.choice(deal_ids) if on_deal else None,
                "contact_id": None if on_deal else rng.choice(contact_ids),
                "description": rng.choice(NOTES),
                "occurred_at": when,
                "follow_up_date": follow_up,
                "done": done,
                "from_stage": None,
                "to_stage": None,
                "created_at": when,
                "updated_at": when,
            }
        )
    _insert(conn, activities, activity_rows)
