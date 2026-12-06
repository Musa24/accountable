import pytest


@pytest.mark.parametrize(
    ("given", "stored"),
    [
        ("northwind.example", "https://northwind.example"),
        ("www.northwind.example/about", "https://www.northwind.example/about"),
        ("https://northwind.example", "https://northwind.example"),
        ("http://northwind.example", "http://northwind.example"),
        ("", None),
    ],
)
def test_https_is_added_to_a_website_without_a_scheme(make, given, stored):
    assert make.org(website=given)["website"] == stored


def test_industries_in_use_are_distinct_sorted_and_without_blanks(client, make):
    for industry in ["Retail", "healthcare", "Software", "Retail", "", None, "  "]:
        make.org(industry=industry)
    assert client.get("/api/industries").json() == ["healthcare", "Retail", "Software"]


def test_name_is_required_and_kept_to_200_characters(client):
    assert client.post("/api/organizations", json={"name": " "}).json()["errors"]["name"] == "Enter a name"
    assert client.post("/api/organizations", json={"name": "x" * 201}).status_code == 422
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_list_totals(client, make):
    org = make.org(name="Northwind Logistics")
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(org["id"], value=10_000, stage="new")
    make.deal(org["id"], value=20_000, stage="proposal")
    make.deal(org["id"], value=50_000, stage="won")
    make.deal(org["id"], value=7_000, stage="lost")
    make.org(name="Empty Org")
    items = {item["name"]: item for item in client.get("/api/organizations").json()["items"]}
    assert items["Northwind Logistics"]["contact_count"] == 2
    assert items["Northwind Logistics"]["open_deal_count"] == 2
    assert items["Northwind Logistics"]["open_pipeline"] == 30_000
    assert items["Empty Org"]["contact_count"] == 0
    assert items["Empty Org"]["open_pipeline"] == 0


def test_read_totals(client, make):
    org = make.org()
    make.contact(organization_id=org["id"])
    make.deal(org["id"], value=10_005, stage="new")  # 1,000.5 expected
    make.deal(org["id"], value=20_001, stage="proposal")  # 10,000.5 expected
    make.deal(org["id"], value=50_000, stage="won")
    make.deal(org["id"], value=30_000, stage="won")
    make.deal(org["id"], value=7_000, stage="lost")
    body = client.get(f"/api/organizations/{org['id']}").json()
    assert body["contact_count"] == 1
    assert body["open_deal_count"] == 2
    assert body["open_pipeline"] == 30_006
    # Rounded once at the end: 11,001 rather than 1,001 + 10,001.
    assert body["expected_revenue"] == 11_001
    assert body["won_to_date"] == 80_000


def test_a_change_keeps_fields_not_sent(client, make):
    org = make.org(website="northwind.example", industry="Logistics", notes="Two offices")
    body = client.patch(f"/api/organizations/{org['id']}", json={"name": "Northwind"}).json()
    assert body["name"] == "Northwind"
    assert body["website"] == "https://northwind.example"
    assert body["industry"] == "Logistics"
    assert body["notes"] == "Two offices"
    cleared = client.patch(f"/api/organizations/{org['id']}", json={"industry": None}).json()
    assert cleared["industry"] is None


def test_a_missing_organization_gets_a_404(client):
    response = client.get("/api/organizations/999")
    assert response.status_code == 404
    assert response.json() == {"error": "Organization not found"}


def test_a_change_to_a_missing_organization_gets_a_404(client):
    response = client.patch("/api/organizations/999", json={"name": "Northwind"})
    assert response.status_code == 404
    assert response.json() == {"error": "Organization not found"}
