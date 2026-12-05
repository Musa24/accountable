import pytest


def test_a_new_contact_is_a_lead(make):
    assert make.contact()["status"] == "lead"


def test_an_example_address_is_accepted(make):
    assert make.contact(email="ana.ruiz@northwind.example")["email"] == "ana.ruiz@northwind.example"


@pytest.mark.parametrize("email", ["ana@", "ana", "ana@northwind", "@northwind.example", "ana ruiz@northwind.example"])
def test_a_bad_address_is_refused(client, email):
    response = client.post("/api/contacts", json={"name": "Ana Ruiz", "email": email})
    assert response.status_code == 422
    assert response.json()["errors"]["email"] == "Enter an email address, like name@company.com"


def test_blank_optional_fields_are_stored_as_empty(make):
    contact = make.contact(email="  ", phone="", job_title=" ")
    assert contact["email"] is None and contact["phone"] is None and contact["job_title"] is None


def test_status_must_be_one_of_three(client, make):
    contact = make.contact()
    response = client.patch(f"/api/contacts/{contact['id']}", json={"status": "vip"})
    assert response.status_code == 422
    assert response.json()["errors"]["status"] == "Choose lead, qualified or customer"
    assert client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer"}).json()["status"] == "customer"


def test_a_contact_reads_with_their_organization(make):
    org = make.org(name="Northwind Logistics")
    contact = make.contact(organization_id=org["id"])
    assert contact["organization_name"] == "Northwind Logistics"
    assert make.contact()["organization_name"] is None


def test_a_missing_organization_is_refused(client):
    response = client.post("/api/contacts", json={"name": "Ana", "organization_id": 999})
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


def test_changing_organization_clears_them_as_main_contact_on_old_deals_only(client, make):
    northwind, other = make.org(name="Northwind Logistics"), make.org()
    ana = make.contact(name="Ana Ruiz", organization_id=northwind["id"])
    first = make.deal(northwind["id"], contact_id=ana["id"], name="Annual subscription")
    second = make.deal(northwind["id"], contact_id=ana["id"], name="Training package")
    colleague = make.contact(organization_id=northwind["id"])
    untouched = make.deal(northwind["id"], contact_id=colleague["id"])
    assert client.get(f"/api/contacts/{ana['id']}").json()["deal_count"] == 2

    response = client.patch(f"/api/contacts/{ana['id']}", json={"organization_id": other["id"]})
    assert response.status_code == 200
    body = response.json()
    assert body["organization_id"] == other["id"]
    assert body["cleared_deals"] == [
        {"id": first["id"], "name": "Annual subscription"},
        {"id": second["id"], "name": "Training package"},
    ]
    assert client.get(f"/api/deals/{first['id']}").json()["contact_id"] is None
    assert client.get(f"/api/deals/{second['id']}").json()["contact_id"] is None
    assert client.get(f"/api/deals/{untouched['id']}").json()["contact_id"] == colleague["id"]


def test_a_change_that_keeps_the_organization_clears_nothing(client, make):
    org = make.org()
    ana = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], contact_id=ana["id"])
    body = client.patch(f"/api/contacts/{ana['id']}", json={"organization_id": org["id"], "status": "qualified"}).json()
    assert body["cleared_deals"] == []
    assert client.get(f"/api/deals/{deal['id']}").json()["contact_id"] == ana["id"]


def test_counts_by_status_follow_the_search_not_the_status_filter(client, make):
    make.contact(name="Alpha Lead")
    make.contact(name="Alpha Qualified", status="qualified")
    make.contact(name="Alpha Customer", status="customer")
    make.contact(name="Alpha Customer Two", status="customer")
    make.contact(name="Beta Customer", status="customer")
    body = client.get("/api/contacts", params={"q": "alpha", "status": "customer"}).json()
    assert body["total"] == 2
    assert body["counts"] == {"all": 4, "lead": 1, "qualified": 1, "customer": 2}
    everyone = client.get("/api/contacts").json()
    assert everyone["counts"] == {"all": 5, "lead": 1, "qualified": 1, "customer": 3}


def test_a_missing_contact_gets_a_404(client):
    response = client.get("/api/contacts/999")
    assert response.status_code == 404
    assert response.json() == {"error": "Contact not found"}
