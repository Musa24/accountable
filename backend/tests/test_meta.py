def test_meta_gives_today_and_the_stages(client):
    body = client.get("/api/meta").json()
    assert body["today"] == "2026-12-05"
    assert [s["key"] for s in body["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert body["stages"][2] == {"key": "proposal", "label": "Proposal", "open": True, "probability": 50}
    assert body["stages"][5]["open"] is False
