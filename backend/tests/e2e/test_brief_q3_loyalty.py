import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q3_loyalty():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "How much has Aarav Mehta spent with us this year, what "
                   "tier is he, and what miles bonus should his Business "
                   "class trip have earned per the program?"
    })
    assert r.status_code == 200, r.text
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "sql_query" in tools_used
    assert "handbook_search" in tools_used
    answer = body["answer"].lower()
    assert "aarav" in answer or "mehta" in answer
    assert body["warnings"] == []
