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
from typing import TypedDict

from sqlalchemy import Connection, Table, insert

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
    [
        ("Dana Whitfield", "Superintendent"),
        ("Leo Carter", "Technology Coordinator"),
        ("Mia Sorensen", "Business Manager"),
    ],
    [("Kenji Watanabe", "CTO"), ("Isla Grant", "Product Manager"), ("Ben Adler", "Head of Data")],
    [("Fatima Haddad", "Logistics Director"), ("Chris Dunn", "Warehouse Manager"), ("Nora Quinn", "Procurement Lead")],
    [("Rafael Costa", "COO"), ("Amelia Strand", "Lab Operations Manager"), ("Yusuf Demir", "IT Manager")],
    [("Helen Brooks", "Engineering Manager"), ("Sam Kowalski", "Project Lead"), ("Ivy Chen", "Finance Manager")],
    [("Maya Patel", "Practice Owner"), ("Lucas Moreau", "Office Manager"), ("Zoe Turner", "Billing Lead")],
    [("George Lambert", "Head of Claims"), ("Alice Varga", "IT Director"), ("Peter Shaw", "Procurement Manager")],
    [("Clara Jensen", "Head Teacher"), ("Martin Ellis", "Bursar"), ("Ruby Owens", "Systems Administrator")],
    [("Tobias Reed", "E-commerce Manager"), ("Lily Nakamura", "Store Manager"), ("Ethan Price", "Finance Lead")],
    [
        ("Olivia Hart", "Partnerships Lead"),
        ("Noah Fitzgerald", "Engineering Director"),
        ("Emma Lund", "Sales Operations"),
    ],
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
    ("won", 3),
    ("won", 0),
    ("open", "qualified", -3),
    ("open", "new", 26),
    ("open", "proposal", -12),
    ("lost", 0),
    ("won", 9),
    ("open", "qualified", 41),
    ("won", 5),
    ("open", "negotiation", 10),
    ("lost", 2),
    ("open", "proposal", 33),
    ("won", 0),
    ("open", "proposal", 26),
    ("open", "negotiation", 6),
    ("won", 11),
    ("lost", 6),
    ("open", "qualified", 13),
    ("won", 7),
    ("won", 1),
    ("open", "proposal", 15),
    ("open", "new", 56),
    ("won", 2),
    ("lost", 1),
    ("won", 6),
    ("won", 1),
    ("lost", 4),
    ("open", "new", -7),
    ("won", 4),
    ("lost", 9),
    ("open", "proposal", 26),
    ("lost", 1),
    ("won", 8),
    ("open", "new", 77),
    ("won", 10),
    ("lost", 3),
    ("open", "negotiation", 17),
    ("won", 2),
    ("open", "qualified", 48),
    ("open", "negotiation", 4),
    ("won", 1),
    ("lost", 7),
    ("open", "new", 88),
    ("won", 6),
    ("lost", 10),
    ("open", "qualified", 22),
    ("won", 8),
    ("open", "new", 35),
    ("won", 3),
    ("won", 5),
    ("won", 11),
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


class NewContact(TypedDict):
    """A contact's columns before it's saved. Its status changes as its deals are planned."""

    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    status: str


@dataclass
class SavedContact:
    id: int
    name: str

    @property
    def first_name(self) -> str:
        return self.name.split()[0]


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
    # Every step draws from the same random generator, so the order of the steps fixes the records.
    rng = random.Random(SEED)
    today = clock.today()
    organization_ids = insert_organizations(conn, rng, today)
    teams = plan_teams(rng, organization_ids)
    leads = plan_leads(rng)
    plans = plan_deals(rng, today, teams)
    set_statuses(rng, teams, plans)
    saved_teams = [insert_contacts(conn, rng, today, team, days_ago=(400, 480)) for team in teams]
    saved_leads = insert_contacts(conn, rng, today, leads, days_ago=(3, 40))
    deal_ids = insert_deals(conn, plans, organization_ids, saved_teams)

    # Activities: stage-change entries from each history, then notes, calls and emails.
    every_contact = [contact.id for team in saved_teams for contact in team] + [lead.id for lead in saved_leads]
    rows = stage_changes(plans, deal_ids)
    rows += deal_activities(rng, today, plans, deal_ids, saved_teams)
    rows += contact_activities(rng, today, every_contact)
    rows += follow_ups(rng, today, plans, deal_ids, saved_teams)
    rows += recent_activities(rng, today, saved_teams)
    conn.execute(insert(activities), rows)


def insert_one(conn: Connection, table: Table, **values: object) -> int:
    """Insert a row and return the id the database gave it."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def insert_organizations(conn: Connection, rng: random.Random, today: date) -> list[int]:
    ids = []
    for i, (name, industry, domain, notes) in enumerate(ORGANIZATIONS):
        created = at(today - timedelta(days=500 - i * 5), rng)
        ids.append(
            insert_one(
                conn,
                organizations,
                name=name,
                industry=industry,
                website=f"https://www.{domain}",
                notes=notes,
                created_at=created,
                updated_at=created,
            )
        )
    return ids


def plan_teams(rng: random.Random, organization_ids: list[int]) -> list[list[NewContact]]:
    """The people at each organization, with work emails at its domain."""
    teams: list[list[NewContact]] = []
    for org_index, people in enumerate(PEOPLE):
        domain = ORGANIZATIONS[org_index][2]
        team: list[NewContact] = []
        for name, title in people:
            first, last = name.split(" ", 1)
            team.append(
                {
                    "name": name,
                    "email": f"{first}.{last.replace(' ', '')}@{domain}".lower(),
                    "phone": f"+1 555 01{rng.randint(10, 99)}",
                    "job_title": title,
                    "organization_id": organization_ids[org_index],
                    "status": "lead",
                }
            )
        teams.append(team)
    return teams


def plan_leads(rng: random.Random) -> list[NewContact]:
    """The leads with no organization: every other one has an email, the rest a phone number."""
    leads: list[NewContact] = []
    for i, (name, title) in enumerate(UNATTACHED):
        leads.append(
            {
                "name": name,
                "email": f"{name.split()[0]}@mail.example".lower() if i % 2 == 0 else None,
                "phone": f"+1 555 02{rng.randint(10, 99)}" if i % 2 == 1 else None,
                "job_title": title,
                "organization_id": None,
                "status": "lead",
            }
        )
    return leads


def plan_deals(rng: random.Random, today: date, teams: list[list[NewContact]]) -> list[DealPlan]:
    """Each deal's history, and most deals' main contact from the people at its organization."""
    plans: list[DealPlan] = []
    for (org_index, name, value), fate in zip(DEALS, FATES, strict=True):
        name = name.format(this_year=today.year, next_year=today.year + 1)
        plan = plan_deal(rng, today, fate, name, org_index, value)
        if org_index == 0 and name in ("Annual subscription, 40 seats", "Training package"):
            plan.contact = 0  # Ana Ruiz, the main contact on 2 deals with Northwind Logistics
        elif rng.random() < 0.88:
            plan.contact = rng.randrange(len(teams[org_index]))
        plans.append(plan)
    return plans


def set_statuses(rng: random.Random, teams: list[list[NewContact]], plans: list[DealPlan]) -> None:
    """Contact statuses follow their deals: customers have won, qualified ones have deals open.

    A few more leads are qualified without a deal yet.
    """
    for plan in plans:
        if plan.contact is None:
            continue
        person = teams[plan.organization][plan.contact]
        if plan.stage == "won":
            person["status"] = "customer"
        elif stages.is_open(plan.stage) and person["status"] == "lead":
            person["status"] = "qualified"
    for team in teams:
        for person in team:
            if person["status"] == "lead" and rng.random() < 0.25:
                person["status"] = "qualified"


def insert_contacts(
    conn: Connection, rng: random.Random, today: date, people: list[NewContact], *, days_ago: tuple[int, int]
) -> list[SavedContact]:
    """Save the people, each added a random number of days ago in that range."""
    saved = []
    for person in people:
        created = at(today - timedelta(days=rng.randint(*days_ago)), rng)
        new_id = insert_one(conn, contacts, **person, created_at=created, updated_at=created)
        saved.append(SavedContact(new_id, person["name"]))
    return saved


def board_positions(plans: list[DealPlan]) -> list[float]:
    """Each deal's position in its column on the board, in the order of the plans.

    Soonest close first in open columns, most recent first in Won and Lost.
    """
    positions = [0.0] * len(plans)
    for stage in stages.KEYS:
        in_column = [i for i, plan in enumerate(plans) if plan.stage == stage]
        in_column.sort(key=lambda i: (plans[i].close_date, i), reverse=not stages.is_open(stage))
        for rank, i in enumerate(in_column):
            positions[i] = (rank + 1) * STEP
    return positions


def insert_deals(
    conn: Connection, plans: list[DealPlan], organization_ids: list[int], teams: list[list[SavedContact]]
) -> list[int]:
    ids = []
    for plan, position in zip(plans, board_positions(plans), strict=True):
        ids.append(
            insert_one(
                conn,
                deals,
                name=plan.name,
                organization_id=organization_ids[plan.organization],
                contact_id=None if plan.contact is None else teams[plan.organization][plan.contact].id,
                stage=plan.stage,
                value=plan.value,
                probability=stages.usual_probability(plan.stage),
                close_date=plan.close_date,
                position=position,
                furthest_stage=plan.furthest,
                created_at=plan.created,
                updated_at=plan.changes[-1].when if plan.changes else plan.created,
            )
        )
    return ids


def activity(
    kind: str,
    description: str,
    when: datetime,
    *,
    deal: int | None = None,
    contact: int | None = None,
    follow_up: date | None = None,
    done: bool = False,
    change: Change | None = None,
) -> dict[str, object]:
    """An activity's row, to insert with the others in one go."""
    return {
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


def first_name_on(plan: DealPlan, teams: list[list[SavedContact]]) -> str:
    """Who activities on the deal mention: its main contact, or the team when it has none."""
    return "the team" if plan.contact is None else teams[plan.organization][plan.contact].first_name


def stage_changes(plans: list[DealPlan], deal_ids: list[int]) -> list[dict[str, object]]:
    return [
        activity("stage_change", "", change.when, deal=deal_id, change=change)
        for plan, deal_id in zip(plans, deal_ids, strict=True)
        for change in plan.changes
    ]


def deal_activities(
    rng: random.Random, today: date, plans: list[DealPlan], deal_ids: list[int], teams: list[list[SavedContact]]
) -> list[dict[str, object]]:
    """Notes, calls and emails on most deals, between the day each was added and its close."""
    rows = []
    for plan, deal_id in zip(plans, deal_ids, strict=True):
        if rng.random() < 0.15:
            continue
        end = min(plan.close_date, today) if not stages.is_open(plan.stage) else today
        start = plan.created.astimezone().date()
        for _ in range(rng.randint(1, 3)):
            kind, text = rng.choice(DEAL_ACTIVITIES)
            day = start + timedelta(days=rng.randint(0, max((end - start).days, 0)))
            rows.append(activity(kind, text.format(first=first_name_on(plan, teams)), at(day, rng), deal=deal_id))
    return rows


def contact_activities(rng: random.Random, today: date, contact_ids: list[int]) -> list[dict[str, object]]:
    """Notes, calls and emails on most contacts, over the past five months."""
    rows = []
    for contact_id in contact_ids:
        if rng.random() < 0.2:
            continue
        for _ in range(rng.randint(1, 2)):
            kind, text = rng.choice(CONTACT_ACTIVITIES)
            day = today - timedelta(days=rng.randint(1, 150))
            rows.append(activity(kind, text, at(day, rng), contact=contact_id))
    return rows


def follow_ups(
    rng: random.Random, today: date, plans: list[DealPlan], deal_ids: list[int], teams: list[list[SavedContact]]
) -> list[dict[str, object]]:
    """Follow-ups go on open deals and on contacts at those deals' organizations."""
    open_deals = [i for i, plan in enumerate(plans) if stages.is_open(plan.stage)]
    rows = []
    for n, (due_in, text, done, on_deal) in enumerate(FOLLOW_UPS):
        deal_index = open_deals[(n * 7) % len(open_deals)]
        plan = plans[deal_index]
        logged = today - timedelta(days=rng.randint(1, 6) + max(0, -due_in))
        due = today + timedelta(days=due_in)
        if on_deal:
            kind = rng.choice(["call", "email", "note"])
            description = text.format(first=first_name_on(plan, teams))
            rows.append(
                activity(kind, description, at(logged, rng), deal=deal_ids[deal_index], follow_up=due, done=done)
            )
        else:
            team = teams[plan.organization]
            contact = team[(n + 1) % len(team)]
            description = text.format(first=contact.first_name)
            rows.append(activity("call", description, at(logged, rng), contact=contact.id, follow_up=due, done=done))
    return rows


def recent_activities(rng: random.Random, today: date, teams: list[list[SavedContact]]) -> list[dict[str, object]]:
    """A few from this morning and yesterday, so recent activity looks current."""
    yesterday = today - timedelta(days=1)
    return [
        activity("call", "Quick call to confirm the seat count", at(today, rng), contact=teams[1][0].id),
        activity("email", "Sent the agenda for next week's workshop", at(yesterday, rng), contact=teams[3][0].id),
    ]
