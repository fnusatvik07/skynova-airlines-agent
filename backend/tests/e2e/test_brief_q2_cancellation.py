import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q2_cancellation():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "For SN301, who was affected, what is our cancellation "
                   "policy, and what did the affected passengers say?"
    })
    assert r.status_code == 200, r.text
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "sql_query" in tools_used
    assert "handbook_search" in tools_used
    assert "mongo_query" in tools_used
    assert "SN301" in body["answer"]
    assert body["warnings"] == []
