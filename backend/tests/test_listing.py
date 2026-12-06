import pytest


def names(body):
    return [item["name"] for item in body["items"]]


def get(client, path, **params):
    response = client.get(path, params=params)
    assert response.status_code == 200, response.text
    return response.json()


# Search


def test_organization_search_matches_any_part_of_name_industry_or_website_ignoring_case(client, make):
    make.org(name="Northwind Logistics", industry="Transport", website="nw.example")
    make.org(name="Bluefin Health", industry="Healthcare", website="bluefin.example")
    make.org(name="Calder", industry="Manufacturing", website="calder-logistics.example")
    assert names(get(client, "/api/organizations", q="LOGIST")) == ["Calder", "Northwind Logistics"]
    assert names(get(client, "/api/organizations", q="health")) == ["Bluefin Health"]
    assert names(get(client, "/api/organizations", q="nw.ex")) == ["Northwind Logistics"]


def test_contact_search_covers_name_email_phone_job_title_and_organization(client, make):
    org = make.org(name="Kestrel Logistics")
    make.contact(name="Ana Ruiz", email="ana@acme.example")
    make.contact(name="Ben Ode", phone="+1 555 0100")
    make.contact(name="Cara Lin", job_title="Head of Finance")
    make.contact(name="Dev Rao", organization_id=org["id"])
    assert names(get(client, "/api/contacts", q="ACME")) == ["Ana Ruiz"]
    assert names(get(client, "/api/contacts", q="555 01")) == ["Ben Ode"]
    assert names(get(client, "/api/contacts", q="finance")) == ["Cara Lin"]
    assert names(get(client, "/api/contacts", q="kestrel")) == ["Dev Rao"]


def test_deal_search_covers_name_organization_and_main_contact(client, make):
    org = make.org(name="Harbor & Pine Retail")
    ana = make.contact(name="Ana Ruiz", organization_id=org["id"])
    make.deal(org["id"], name="Training package")
    make.deal(org["id"], name="Renewal 2027", contact_id=ana["id"])
    make.deal(name="Pilot program")
    assert names(get(client, "/api/deals", q="TRAINING")) == ["Training package"]
    assert names(get(client, "/api/deals", q="harbor")) == ["Renewal 2027", "Training package"]
    assert names(get(client, "/api/deals", q="ruiz")) == ["Renewal 2027"]


def test_search_ignores_case_for_accented_letters_too(client, make):
    make.org(name="Örebro Logistik")
    make.contact(name="Émile Dubois")
    assert names(get(client, "/api/organizations", q="örebro")) == ["Örebro Logistik"]
    assert names(get(client, "/api/organizations", q="ÖREBRO")) == ["Örebro Logistik"]
    assert names(get(client, "/api/contacts", q="émile")) == ["Émile Dubois"]
    assert names(get(client, "/api/contacts", q="DUBOIS")) == ["Émile Dubois"]


def test_percent_and_underscore_are_taken_literally(client, make):
    make.org(name="100% Growth")
    make.org(name="1000 Growth")
    make.org(name="snake_case Ltd")
    make.org(name="snakeXcase Ltd")
    assert names(get(client, "/api/organizations", q="100%")) == ["100% Growth"]
    assert names(get(client, "/api/organizations", q="e_c")) == ["snake_case Ltd"]


# Sorting


SORTS = {
    "/api/organizations": ["name", "industry", "website", "contact_count", "open_deal_count", "open_pipeline"],
    "/api/contacts": ["name", "organization", "job_title", "email", "phone", "status"],
    "/api/deals": [
        "name",
        "organization",
        "contact",
        "stage",
        "value",
        "probability",
        "expected_revenue",
        "close_date",
    ],
}


@pytest.fixture
def varied(make):
    orgs = [
        make.org(name=n, industry=i, website=w)
        for n, i, w in [
            ("Bravo", "Retail", "b.example"),
            ("alpha", "Software", "a.example"),
            ("Charlie", "Banking", "c.example"),
        ]
    ]
    people = [
        make.contact(
            name="Zed",
            organization_id=orgs[0]["id"],
            job_title="CEO",
            email="z@b.example",
            phone="3",
            status="customer",
        ),
        make.contact(
            name="amy",
            organization_id=orgs[1]["id"],
            job_title="Analyst",
            email="a@a.example",
            phone="1",
            status="lead",
        ),
        make.contact(
            name="Max",
            organization_id=orgs[2]["id"],
            job_title="Buyer",
            email="m@c.example",
            phone="2",
            status="qualified",
        ),
    ]
    make.deal(orgs[0]["id"], name="Deal B", contact_id=people[0]["id"], stage="won", value=30, close_date="2026-12-20")
    make.deal(orgs[1]["id"], name="deal a", contact_id=people[1]["id"], stage="new", value=10, close_date="2026-12-10")
    make.deal(
        orgs[2]["id"], name="Deal C", contact_id=people[2]["id"], stage="proposal", value=20, close_date="2026-12-01"
    )


@pytest.mark.parametrize(("path", "sort"), [(p, s) for p, sorts in SORTS.items() for s in sorts])
def test_each_column_sorts_both_ways(client, varied, path, sort):
    up = names(get(client, path, sort=sort, order="asc"))
    down = names(get(client, path, sort=sort, order="desc"))
    assert len(up) == 3
    assert up == list(reversed(down)) or sort == "expected_revenue"


def test_sorting_ignores_case_and_follows_the_stage_order(client, varied):
    assert names(get(client, "/api/organizations")) == ["alpha", "Bravo", "Charlie"]
    assert names(get(client, "/api/deals", sort="stage")) == ["deal a", "Deal C", "Deal B"]
    assert names(get(client, "/api/contacts", sort="status")) == ["amy", "Max", "Zed"]
    assert names(get(client, "/api/deals", sort="close_date", order="desc")) == ["Deal B", "deal a", "Deal C"]


def test_closed_deals_have_no_expected_revenue_and_sort_last(client, varied):
    assert names(get(client, "/api/deals", sort="expected_revenue", order="desc")) == ["Deal C", "deal a", "Deal B"]
    assert names(get(client, "/api/deals", sort="expected_revenue", order="asc")) == ["deal a", "Deal C", "Deal B"]


@pytest.mark.parametrize("path", list(SORTS))
def test_an_unknown_sort_column_gets_a_422(client, path):
    response = client.get(path, params={"sort": "shoe_size"})
    assert response.status_code == 422
    assert "sort" in response.json()["errors"]


def test_a_bad_order_gets_a_422(client):
    assert client.get("/api/deals", params={"order": "sideways"}).status_code == 422


# Pages


@pytest.mark.parametrize("size", [25, 50, 100])
def test_pages_of_each_size(client, make, size):
    for i in range(130):
        make.org(name=f"Org {i:03}")
    body = get(client, "/api/organizations", page_size=size)
    assert body["total"] == 130 and body["page_size"] == size and len(body["items"]) == size
    last_page = -(-130 // size)
    last = get(client, "/api/organizations", page_size=size, page=last_page)
    assert len(last["items"]) == 130 - size * (last_page - 1)


@pytest.mark.parametrize("size", [10, 26, 0, 1000])
def test_other_page_sizes_get_a_422(client, size):
    response = client.get("/api/organizations", params={"page_size": size})
    assert response.status_code == 422
    assert response.json()["errors"]["page_size"] == "Show 25, 50 or 100 rows a page"


def test_page_0_gets_a_422(client):
    assert client.get("/api/organizations", params={"page": 0}).status_code == 422


def test_no_row_repeats_or_goes_missing_when_values_tie(client, make):
    org = make.org()
    made = {make.deal(org["id"], name="Same name", value=500)["id"] for _ in range(60)}
    for sort in ["name", "value", "organization"]:
        for order in ["asc", "desc"]:
            seen = []
            for page in (1, 2, 3):
                seen += [i["id"] for i in get(client, "/api/deals", sort=sort, order=order, page=page)["items"]]
            assert len(seen) == 60 and set(seen) == made


# Filters


def test_contact_filters(client, make):
    org = make.org()
    make.contact(name="Lead Here", organization_id=org["id"])
    make.contact(name="Customer Here", organization_id=org["id"], status="customer")
    make.contact(name="Customer Elsewhere", status="customer")
    assert names(get(client, "/api/contacts", status="customer")) == ["Customer Elsewhere", "Customer Here"]
    assert names(get(client, "/api/contacts", organization_id=org["id"])) == ["Customer Here", "Lead Here"]
    assert names(get(client, "/api/contacts", organization_id=org["id"], status="lead")) == ["Lead Here"]
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_deal_filters(client, make):
    org = make.org()
    ana = make.contact(organization_id=org["id"])
    make.deal(org["id"], name="New on time", close_date="2026-12-20", contact_id=ana["id"])
    make.deal(org["id"], name="Proposal late", stage="proposal", close_date="2026-12-01")
    make.deal(name="Won elsewhere", stage="won", close_date="2026-11-01")
    make.deal(name="Lost elsewhere", stage="lost", close_date="2026-11-01")
    assert names(get(client, "/api/deals", stage="proposal")) == ["Proposal late"]
    assert names(get(client, "/api/deals", stage="open")) == ["New on time", "Proposal late"]
    assert names(get(client, "/api/deals", stage="late")) == ["Proposal late"]
    assert names(get(client, "/api/deals", stage="won")) == ["Won elsewhere"]
    assert names(get(client, "/api/deals", organization_id=org["id"])) == ["New on time", "Proposal late"]
    assert names(get(client, "/api/deals", contact_id=ana["id"])) == ["New on time"]
    assert client.get("/api/deals", params={"stage": "someday"}).status_code == 422


def test_a_deal_in_the_list_says_how_late_it_is(client, make):
    make.deal(name="Late", stage="proposal", close_date="2026-11-23")
    item = get(client, "/api/deals")["items"][0]
    assert item["late"] is True and item["days_late"] == 12


@pytest.mark.parametrize("path", ["/api/organizations/999", "/api/contacts/999", "/api/deals/999"])
def test_a_missing_record_gets_a_404(client, path):
    assert client.get(path).status_code == 404


# Whole numbers bigger than SQLite can store

TOO_BIG = 10**20


@pytest.mark.parametrize(
    "method, path",
    [
        ("GET", "/api/organizations/{id}"),
        ("GET", "/api/contacts/{id}"),
        ("GET", "/api/deals/{id}"),
        ("GET", "/api/deals/{id}/timeline"),
        ("GET", "/api/contacts/{id}/delete-preview"),
        ("PATCH", "/api/organizations/{id}"),
        ("PATCH", "/api/activities/{id}"),
        ("DELETE", "/api/deals/{id}"),
        ("GET", "/api/deals/abc"),
    ],
)
def test_an_id_that_cant_belong_to_a_record_gets_a_404(client, method, path):
    response = client.request(method, path.format(id=TOO_BIG), json={})
    assert response.status_code == 404, response.text
    assert response.json()["error"].endswith("not found")


@pytest.mark.parametrize(
    "path, body, field",
    [
        ("/api/deals", {"name": "D", "organization_id": TOO_BIG, "value": 1}, "organization_id"),
        ("/api/contacts", {"name": "C", "organization_id": TOO_BIG}, "organization_id"),
        (
            "/api/activities",
            {"type": "note", "deal_id": TOO_BIG, "description": "Called", "occurred_at": "2026-12-05T12:00"},
            "deal_id",
        ),
    ],
)
def test_a_body_id_that_cant_belong_to_a_record_gets_a_422(client, path, body, field):
    response = client.post(path, json=body)
    assert response.status_code == 422, response.text
    assert field in response.json()["errors"]


def test_a_filter_id_that_cant_belong_to_a_record_gets_a_422(client):
    response = client.get("/api/deals", params={"organization_id": TOO_BIG})
    assert response.status_code == 422, response.text
    assert "organization_id" in response.json()["errors"]


def test_a_page_or_offset_far_past_the_end_is_empty(client, make):
    deal = make.deal()
    body = get(client, "/api/deals", page=TOO_BIG)
    assert body["items"] == [] and body["total"] == 1
    assert get(client, f"/api/deals/{deal['id']}/timeline", offset=TOO_BIG)["items"] == []
