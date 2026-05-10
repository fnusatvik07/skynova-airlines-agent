import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q5_ratings():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "Which flights had the lowest average ratings recently, "
                   "and what did passengers complain about?"
    })
    assert r.status_code == 200, r.text
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    # Mongo aggregation expected
    mongo_calls = [tc for tc in body["tool_calls"] if tc["tool"] == "mongo_query"]
    assert len(mongo_calls) >= 1
    # At least one must be aggregation (over flight_reviews)
    assert any("aggregate" in str(tc.get("input", {})) for tc in mongo_calls), mongo_calls
    assert body["warnings"] == []
