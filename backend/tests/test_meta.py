def test_meta_gives_today_and_the_stages(client):
    body = client.get("/api/meta").json()
    assert body["today"] == "2026-12-05"
    # A new deal's close date when none is given: 30 days from today (spec 2.3).
    assert body["default_close_date"] == "2027-01-04"
    assert [s["key"] for s in body["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert body["stages"][2] == {"key": "proposal", "label": "Proposal", "open": True, "probability": 50}
    assert body["stages"][5]["open"] is False
