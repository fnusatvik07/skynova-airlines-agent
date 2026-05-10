"""E2E: 'Customer 3 complained about flight SN401. What is our delay
compensation policy, what did they actually fly, and what is the ticket
status?' Should fire RAG + SQL + Mongo."""
import pytest
from fastapi.testclient import TestClient
from app import app


pytestmark = pytest.mark.e2e


def _post(message: str) -> dict:
    client = TestClient(app)
    r = client.post("/chat", json={"message": message}, timeout=60.0)
    assert r.status_code == 200, r.text
    return r.json()


def test_q1_uses_three_tools_and_cites_section():
    body = _post(
        "Customer 3 complained about flight SN401. What is our delay "
        "compensation policy, what did they actually fly, and what is the "
        "ticket status?"
    )

    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "handbook_search" in tools_used, body["tool_calls"]
    assert "sql_query" in tools_used, body["tool_calls"]
    assert "mongo_query" in tools_used, body["tool_calls"]

    answer = body["answer"]
    assert "SN401" in answer
    # Should cite the policy section. The handbook section number can be 3.5
    # or whatever the markdown actually contains; just check a digit-dot-digit
    # OR a plain section number reference.
    import re
    # Require an explicit "section <number>" citation. The handbook chunks
    # are at top-level granularity (e.g. "3. Cancellation, Changes & Refunds")
    # so a bare digit is acceptable; we just need "section" near it.
    assert re.search(r"[Ss]ection\s+\d+(?:\.\d+)?", answer), answer

    assert body["warnings"] == []
