"""The sample business (spec 8): a small company selling software subscriptions and
implementation work to other companies.

Everything is generated from a fixed random seed with dates relative to clock.today(),
so loading it twice on the same day gives the same records. Each deal's history is
generated first, as a walk through the stages with dates, and its stage, probability,
close date, furthest stage and stage-change entries all come from that history.
"""

import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from backend import clock, stages
from backend.tables import activities, contacts, deals, organizations

SEED = 8_172
STEP = 1024.0

# name, industry, website domain, notes
ORGANIZATIONS: list[tuple[str, str, str, str | None]] = [
    ("Northwind Logistics", "Logistics", "northwind.example", "Two warehouses, moving to one system next year."),
    ("Bluefin Health", "Healthcare", "bluefinhealth.example", "Eight clinics across the state."),
    ("Calder Manufacturing", "Manufacturing", "caldermfg.example", None),
    ("Harbor & Pine Retail", "Retail", "harborpine.example", "Twelve stores. Peak season is November and December."),
    ("Meridian Credit Union", "Financial services", "meridiancu.example", None),
    ("Summit Ridge Schools", "Education", "summitridge.example", "Budget decisions happen in spring."),
    ("Brightwell Analytics", "Software", "brightwell.example", None),
    ("Kestrel Logistics", "Logistics", "kestrel.example", None),
    ("Vela Biotech", "Healthcare", "velabio.example", "Small team, fast decisions."),
    ("Ironbridge Engineering", "Manufacturing", "ironbridge.example", None),
    ("Oakridge Dental Group", "Healthcare", "oakridgedental.example", None),
    ("Tidewater Insurance", "Financial services", "tidewater.example", "Procurement needs three quotes."),
    ("Larkspur Academy", "Education", "larkspur.example", None),
    ("Granite Peak Outfitters", "Retail", "granitepeak.example", None),
    ("Cobalt Software", "Software", "cobaltsoftware.example", "Partner as well as customer."),
]

# People at each organization, in the same order: name, job title.
PEOPLE: list[list[tuple[str, str]]] = [
    [("Ana Ruiz", "Head of Operations"), ("Tom Becker", "IT Manager"), ("Grace Holloway", "Finance Director")],
    [("Priya Raman", "Practice Manager"), ("Owen Fischer", "Chief Medical Officer"), ("Lena Novak", "IT Lead")],
    [("Marcus Bell", "Plant Manager"), ("Hannah Cole", "Operations Analyst"), ("Victor Mendes", "CFO")],
    [("Jonah Weiss", "Head of Retail Systems"), ("Sofia Marchetti", "Store Operations Lead"), ("Aaron Pike", "Buyer")],
    [("Elena Ortiz", "VP of Member Services"), ("Daniel Okoro", "Compliance Officer"), ("Ruth Lindqvist", "CIO")],
    [("Dana Whitfield", "Superintendent"), ("Leo Carter", "Technology Coordinator"), ("Mia Sorensen", "Business Manager")],
    [("Kenji Watanabe", "CTO"), ("Isla Grant", "Product Manager"), ("Ben Adler", "Head of Data")],
    [("Fatima Haddad", "Logistics Director"), ("Chris Dunn", "Warehouse Manager"), ("Nora Quinn", "Procurement Lead")],
    [("Rafael Costa", "COO"), ("Amelia Strand", "Lab Operations Manager"), ("Yusuf Demir", "IT Manager")],
    [("Helen Brooks", "Engineering Manager"), ("Sam Kowalski", "Project Lead"), ("Ivy Chen", "Finance Manager")],
    [("Maya Patel", "Practice Owner"), ("Lucas Moreau", "Office Manager"), ("Zoe Turner", "Billing Lead")],
    [("George Lambert", "Head of Claims"), ("Alice Varga", "IT Director"), ("Peter Shaw", "Procurement Manager")],
    [("Clara Jensen", "Head Teacher"), ("Martin Ellis", "Bursar"), ("Ruby Owens", "Systems Administrator")],
    [("Tobias Reed", "E-commerce Manager"), ("Lily Nakamura", "Store Manager"), ("Ethan Price", "Finance Lead")],
    [("Olivia Hart", "Partnerships Lead"), ("Noah Fitzgerald", "Engineering Director"), ("Emma Lund", "Sales Operations")],
]

# Leads with no organization yet.
UNATTACHED: list[tuple[str, str | None]] = [
    ("Jamie Rowe", "Consultant"),
    ("Kai Bergstrom", None),
    ("Rosa Delgado", "Founder"),
    ("Felix Wagner", "Operations Lead"),
    ("Hana Sato", None),
]

# Deal names for each organization (by position in ORGANIZATIONS), with values in US dollars.
DEALS: list[tuple[int, str, int]] = [
    (0, "Annual subscription, 40 seats", 48_000),
    (0, "Training package", 12_000),
    (0, "Warehouse rollout", 55_000),
    (0, "Renewal {next_year}", 46_000),
    (1, "Clinic scheduling setup", 57_000),
    (1, "Support plan", 39_000),
    (1, "Implementation and data migration", 84_000),
    (1, "Annual subscription, 60 seats", 72_000),
    (2, "Implementation, phase 1", 62_000),
    (2, "Implementation, phase 2", 94_000),
    (2, "Reporting module", 18_500),
    (3, "Store systems integration", 68_000),
    (3, "Training and onboarding", 32_000),
    (3, "Annual subscription, 120 seats", 126_000),
    (4, "Data platform migration", 64_000),
    (4, "Annual subscription, 60 seats", 72_000),
    (4, "Security review and setup", 21_000),
    (5, "Training package", 12_000),
    (5, "Annual subscription, 25 seats", 30_000),
    (5, "Renewal {this_year}", 28_000),
    (6, "Renewal {next_year}", 48_000),
    (6, "Analytics add-on", 24_000),
    (6, "Integration services", 36_500),
    (6, "Starter subscription, 10 seats", 9_500),
    (7, "Warehouse rollout", 55_000),
    (7, "Enterprise subscription, 100 seats", 112_000),
    (7, "Support plan upgrade", 15_000),
    (8, "Pilot program", 35_000),
    (8, "Implementation, phase 1", 58_500),
    (8, "Analytics add-on", 22_000),
    (9, "Enterprise subscription, 120 seats", 126_000),
    (9, "Implementation and training", 76_000),
    (9, "Reporting module", 41_000),
    (10, "Annual subscription, 25 seats", 30_000),
    (10, "Annual subscription, 45 seats", 54_000),
    (10, "Training package", 8_000),
    (11, "Annual subscription, 80 seats", 96_000),
    (11, "Reporting module", 41_000),
    (11, "Claims workflow automation", 148_000),
    (12, "Renewal and 10 extra seats", 33_000),
    (12, "Training package", 18_000),
    (12, "Starter subscription, 15 seats", 14_000),
    (13, "Starter subscription, 10 seats", 22_000),
    (13, "Store systems integration", 61_000),
    (13, "Implementation and data migration", 79_000),
    (14, "Partner integration", 45_000),
    (14, "Annual subscription, 40 seats", 48_000),
    (14, "Support plan upgrade", 16_500),
    (14, "Data platform migration", 102_000),
    (2, "Training and onboarding", 14_500),
    (7, "Pilot program", 26_000),
]

# What happens to each deal, in the same order as DEALS.
# ("won", months ago) and ("lost", months ago) close in that calendar month;
# ("open", stage, days to close) are still open, with a negative number for late deals.
FATES: list[tuple] = [
    ("won", 3), ("won", 0), ("open", "qualified", -3), ("open", "new", 26),
    ("open", "proposal", -12), ("lost", 0), ("won", 9), ("open", "qualified", 41),
    ("won", 5), ("open", "negotiation", 10), ("lost", 2), ("open", "proposal", 33),
    ("won", 0), ("open", "proposal", 26), ("open", "negotiation", 6), ("won", 11),
    ("lost", 6), ("open", "qualified", 13), ("won", 7), ("won", 1),
    ("open", "proposal", 15), ("open", "new", 56), ("won", 2), ("lost", 1),
    ("won", 6), ("won", 1), ("lost", 4), ("open", "new", -7),
    ("won", 4), ("lost", 9), ("open", "proposal", 26), ("lost", 1),
    ("won", 8), ("open", "new", 77), ("won", 10), ("lost", 3),
    ("open", "negotiation", 17), ("won", 2), ("open", "qualified", 48), ("open", "negotiation", 4),
    ("won", 1), ("lost", 7), ("open", "new", 88), ("won", 6),
    ("lost", 10), ("open", "qualified", 22), ("won", 8), ("open", "new", 35),
    ("won", 3), ("won", 5), ("won", 11),
]

DEAL_ACTIVITIES: list[tuple[str, str]] = [
    ("call", "Intro call. Interested in the analytics add-on"),
    ("email", "Sent the signed order form"),
    ("note", "Budget approved for Q1, waiting on procurement"),
    ("call", "Went through the security questionnaire with {first}"),
    ("email", "Shared a case study from a retail customer"),
    ("note", "Asked for a pilot before committing"),
    ("call", "Walked through pricing for the extra seats"),
    ("email", "Sent the revised proposal"),
    ("note", "Legal is reviewing the contract"),
    ("call", "Demo for the operations team. Good questions about reporting"),
    ("email", "Sent references from two customers in their industry"),
    ("note", "Competing quote from a larger vendor, about 15% higher"),
    ("call", "Agreed the rollout dates with {first}"),
    ("email", "Followed up on the open questions from the demo"),
]

CONTACT_ACTIVITIES: list[tuple[str, str]] = [
    ("call", "Caught up on their plans for next year"),
    ("email", "Sent the product overview"),
    ("note", "Met at the regional operations conference"),
    ("call", "Checked in after the training session"),
    ("email", "Introduced our implementation lead"),
    ("note", "Prefers email to calls"),
    ("call", "Asked about integrations with their accounting system"),
    ("email", "Sent the invite for the customer webinar"),
]

# Follow-ups: days from today it's due, description, done, on a deal (else a contact)
FOLLOW_UPS: list[tuple[int, str, bool, bool]] = [
    (-4, "Send revised proposal with phase 2 pricing", False, True),
    (-2, "Call {first} about the seat count", False, False),
    (0, "Check legal has the contract", False, True),
    (2, "Book the onboarding call", False, False),
    (3, "Ask for feedback on the demo", False, True),
    (4, "Send the renewal quote", False, True),
    (6, "Confirm their decision date", False, True),
    (12, "Check in on the budget for next year", False, False),
    (19, "Send the implementation plan", False, True),
    (33, "Plan the quarterly review", False, False),
    (-9, "Send the security documents", True, True),
    (-15, "Introduce our support lead", True, False),
    (-3, "Share the pricing for 20 more seats", True, True),
    (1, "Send the meeting notes", True, False),
]


@dataclass
class Change:
    when: datetime
    from_stage: str
    to_stage: str


@dataclass
class DealPlan:
    name: str
    organization: int
    value: int
    contact: int | None
    created: datetime
    stage: str
    close_date: date
    changes: list[Change] = field(default_factory=list)

    @property
    def furthest(self) -> str:
        reached = self.changes[0].from_stage if self.changes else self.stage
        for change in self.changes:
            reached = stages.furthest(reached, change.to_stage)
        return stages.furthest(reached, self.stage)


def at(day: date, rng: random.Random) -> datetime:
    """A moment in business hours on that day, in this computer's time zone.

    Today's moments are early in the morning, so they're rarely later than now.
    """
    start, end = (8, 9) if day >= clock.today() else (9, 17)
    minute = rng.choice([0, 10, 15, 20, 30, 40, 45, 50])
    return datetime.combine(day, time(rng.randint(start, end - 1), minute)).astimezone()


def month_start(today: date, months_ago: int) -> date:
    year, month = today.year, today.month - months_ago
    while month < 1:
        month += 12
        year -= 1
    return date(year, month, 1)


def day_in_month(today: date, months_ago: int, rng: random.Random) -> date:
    start = month_start(today, months_ago)
    if months_ago == 0:
        return start + timedelta(days=rng.randint(0, today.day - 1))
    following = month_start(today, months_ago - 1)
    return start + timedelta(days=rng.randint(0, (following - start).days - 1))


def walk(rng: random.Random, start: str, end: str) -> list[str]:
    """Open stages from start to end, sometimes skipping one in between."""
    order = stages.OPEN
    path = order[order.index(start) : order.index(end) + 1]
    middle = [stage for stage in path[1:-1] if rng.random() > 0.15]
    return [path[0], *middle, path[-1]] if len(path) > 1 else path


def plan_deal(rng: random.Random, today: date, fate: tuple, name: str, organization: int, value: int) -> DealPlan:
    kind = fate[0]
    start = rng.choices(["new", "qualified", "proposal"], weights=[7, 2, 1])[0]
    if kind in ("won", "lost"):
        close = day_in_month(today, fate[1], rng)
        if kind == "won":
            path = [*walk(rng, start, "negotiation"), "won"]
        else:
            reached = rng.choice([s for s in stages.OPEN if stages.OPEN.index(s) >= stages.OPEN.index(start)])
            path = [*walk(rng, start, reached), "lost"]
        last = close
        stage = kind
    else:
        stage, days_to_close = fate[1], fate[2]
        start = start if stages.OPEN.index(start) <= stages.OPEN.index(stage) else "new"
        path = walk(rng, start, stage)
        close = today + timedelta(days=days_to_close)
        # The latest change was recent, and never after today.
        last = today - timedelta(days=rng.randint(0, 20))
    steps = len(path) - 1
    created_day = last - timedelta(days=steps * rng.randint(9, 24) + rng.randint(2, 12))
    created = at(created_day, rng)

    # Spread the changes between the day it was added and the last change.
    span = (last - created_day).days
    change_days = sorted(created_day + timedelta(days=round(span * (i + 1) / steps)) for i in range(steps))
    changes = []
    previous = created
    for i, day in enumerate(change_days):
        moment = at(day, rng)
        if moment <= previous:
            moment = previous + timedelta(hours=1)
        changes.append(Change(moment, path[i], path[i + 1]))
        previous = moment
    if kind in ("won", "lost"):
        # Moving to Won or Lost sets the close date to that day.
        close = changes[-1].when.astimezone().date() if changes else close
    return DealPlan(name, organization, value, None, created, stage, close, changes)


def load_sample(conn: Connection) -> None:
    rng = random.Random(SEED)
    today = clock.today()

    # Organizations
    org_ids: list[int] = []
    for i, (name, industry, domain, notes) in enumerate(ORGANIZATIONS):
        created = at(today - timedelta(days=500 - i * 5), rng)
        org_ids.append(
            conn.execute(
                insert(organizations).values(
                    name=name,
                    industry=industry,
                    website=f"https://www.{domain}",
                    notes=notes,
                    created_at=created,
                    updated_at=created,
                )
            ).inserted_primary_key[0]
        )

    # Contacts
    people: list[list[dict]] = []
    for org_index, team in enumerate(PEOPLE):
        domain = ORGANIZATIONS[org_index][2]
        rows = []
        for name, title in team:
            first, last = name.split(" ", 1)
            rows.append(
                {
                    "name": name,
                    "email": f"{first}.{last.replace(' ', '')}@{domain}".lower(),
                    "phone": f"+1 555 01{rng.randint(10, 99)}",
                    "job_title": title,
                    "organization_id": org_ids[org_index],
                    "status": "lead",
                }
            )
        people.append(rows)
    unattached = [
        {
            "name": name,
            "email": f"{name.split()[0]}@mail.example".lower() if i % 2 == 0 else None,
            "phone": f"+1 555 02{rng.randint(10, 99)}" if i % 2 == 1 else None,
            "job_title": title,
            "organization_id": None,
            "status": "lead",
        }
        for i, (name, title) in enumerate(UNATTACHED)
    ]

    # Deals: plan each one's history first.
    plans: list[DealPlan] = []
    for (org_index, name, value), fate in zip(DEALS, FATES, strict=True):
        name = name.format(this_year=today.year, next_year=today.year + 1)
        plan = plan_deal(rng, today, fate, name, org_index, value)
        team = people[org_index]
        if org_index == 0 and name in ("Annual subscription, 40 seats", "Training package"):
            plan.contact = 0  # Ana Ruiz, the main contact on 2 deals with Northwind Logistics
        elif rng.random() < 0.88:
            plan.contact = rng.randrange(len(team))
        plans.append(plan)

    # Contact statuses follow their deals: customers have won, qualified ones have deals open.
    for plan in plans:
        if plan.contact is None:
            continue
        person = people[plan.organization][plan.contact]
        if plan.stage == "won":
            person["status"] = "customer"
        elif stages.is_open(plan.stage) and person["status"] == "lead":
            person["status"] = "qualified"
    for team in people:
        for person in team:
            if person["status"] == "lead" and rng.random() < 0.25:
                person["status"] = "qualified"

    contact_ids: list[list[int]] = []
    contact_names: dict[int, str] = {}
    for team in people:
        ids = []
        for person in team:
            created = at(today - timedelta(days=rng.randint(400, 480)), rng)
            new_id = conn.execute(
                insert(contacts).values(**person, created_at=created, updated_at=created)
            ).inserted_primary_key[0]
            ids.append(new_id)
            contact_names[new_id] = person["name"]
        contact_ids.append(ids)
    loose_ids = []
    for person in unattached:
        created = at(today - timedelta(days=rng.randint(3, 40)), rng)
        new_id = conn.execute(
            insert(contacts).values(**person, created_at=created, updated_at=created)
        ).inserted_primary_key[0]
        loose_ids.append(new_id)
        contact_names[new_id] = person["name"]

    # Positions: soonest close first in open columns, most recent first in Won and Lost.
    positions: dict[int, float] = {}
    for stage in stages.KEYS:
        in_column = [i for i, plan in enumerate(plans) if plan.stage == stage]
        if stages.is_open(stage):
            in_column.sort(key=lambda i: (plans[i].close_date, i))
        else:
            in_column.sort(key=lambda i: (plans[i].close_date, i), reverse=True)
        for rank, i in enumerate(in_column):
            positions[i] = (rank + 1) * STEP

    deal_ids: list[int] = []
    for i, plan in enumerate(plans):
        updated = plan.changes[-1].when if plan.changes else plan.created
        new_id = conn.execute(
            insert(deals).values(
                name=plan.name,
                organization_id=org_ids[plan.organization],
                contact_id=None if plan.contact is None else contact_ids[plan.organization][plan.contact],
                stage=plan.stage,
                value=plan.value,
                probability=stages.usual_probability(plan.stage),
                close_date=plan.close_date,
                position=positions[i],
                furthest_stage=plan.furthest,
                created_at=plan.created,
                updated_at=updated,
            )
        ).inserted_primary_key[0]
        deal_ids.append(new_id)

    # Activities: stage-change entries from each history, then notes, calls and emails.
    rows: list[dict] = []

    def activity(kind: str, description: str, when: datetime, *, deal: int | None = None, contact: int | None = None, follow_up: date | None = None, done: bool = False, change: Change | None = None) -> None:
        rows.append(
            {
                "type": kind,
                "deal_id": deal,
                "contact_id": contact,
                "description": description,
                "occurred_at": when,
                "follow_up_date": follow_up,
                "done": done,
                "from_stage": change.from_stage if change else None,
                "to_stage": change.to_stage if change else None,
                "created_at": when,
                "updated_at": when,
            }
        )

    for plan, deal_id in zip(plans, deal_ids, strict=True):
        for change in plan.changes:
            activity("stage_change", "", change.when, deal=deal_id, change=change)

    def first_name(contact_id: int) -> str:
        return contact_names[contact_id].split()[0]

    def deal_first_name(i: int) -> str:
        plan = plans[i]
        return "the team" if plan.contact is None else first_name(contact_ids[plan.organization][plan.contact])

    for i, (plan, deal_id) in enumerate(zip(plans, deal_ids, strict=True)):
        if rng.random() < 0.15:
            continue
        end = min(plan.close_date, today) if not stages.is_open(plan.stage) else today
        start = plan.created.astimezone().date()
        for _ in range(rng.randint(1, 3)):
            kind, text = rng.choice(DEAL_ACTIVITIES)
            day = start + timedelta(days=rng.randint(0, max((end - start).days, 0)))
            activity(kind, text.format(first=deal_first_name(i)), at(day, rng), deal=deal_id)

    all_contacts = [cid for ids in contact_ids for cid in ids] + loose_ids
    for contact_id in all_contacts:
        if rng.random() < 0.2:
            continue
        for _ in range(rng.randint(1, 2)):
            kind, text = rng.choice(CONTACT_ACTIVITIES)
            day = today - timedelta(days=rng.randint(1, 150))
            activity(kind, text, at(day, rng), contact=contact_id)

    # Follow-ups go on open deals and on contacts at those deals' organizations.
    open_deals = [i for i, plan in enumerate(plans) if stages.is_open(plan.stage)]
    for n, (due_in, text, done, on_deal) in enumerate(FOLLOW_UPS):
        deal_index = open_deals[(n * 7) % len(open_deals)]
        logged = today - timedelta(days=rng.randint(1, 6) + max(0, -due_in))
        if on_deal:
            activity(
                rng.choice(["call", "email", "note"]),
                text.format(first=deal_first_name(deal_index)),
                at(logged, rng),
                deal=deal_ids[deal_index],
                follow_up=today + timedelta(days=due_in),
                done=done,
            )
        else:
            plan = plans[deal_index]
            contact_id = contact_ids[plan.organization][(n + 1) % len(contact_ids[plan.organization])]
            activity(
                "call",
                text.format(first=first_name(contact_id)),
                at(logged, rng),
                contact=contact_id,
                follow_up=today + timedelta(days=due_in),
                done=done,
            )

    # A few from this morning and yesterday, so recent activity looks current.
    activity("call", "Quick call to confirm the seat count", at(today, rng), contact=contact_ids[1][0])
    activity("email", "Sent the agenda for next week's workshop", at(today - timedelta(days=1), rng), contact=contact_ids[3][0])

    conn.execute(insert(activities), rows)
