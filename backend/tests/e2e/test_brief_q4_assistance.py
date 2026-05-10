import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q4_assistance():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "Aisha Khan has a wheelchair assistance request. What is "
                   "the cut off for booking that, and is her flight still "
                   "scheduled?"
    })
    assert r.status_code == 200, r.text
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "handbook_search" in tools_used
    assert "sql_query" in tools_used
    assert body["warnings"] == []
