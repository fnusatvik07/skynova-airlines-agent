from unittest.mock import patch
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel

from app import app


class _ToolAwareFakeChatModel(GenericFakeChatModel):
    """create_agent calls model.bind_tools — return self so the iterator
    keeps emitting our scripted messages."""
    def bind_tools(self, tools, **kwargs):
        return self


def _stubbed_llm():
    return _ToolAwareFakeChatModel(messages=iter([
        AIMessage(content="", tool_calls=[{
            "name": "sql_query",
            "args": {"sql": "SELECT count(*) AS n FROM customers"},
            "id": "call_1",
        }]),
        AIMessage(content="There are 25 customers."),
    ]))


def test_healthz():
    client = TestClient(app)
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"ok": True}


def test_chat_returns_answer_and_tool_calls():
    with patch("agent._build_chat_model", return_value=_stubbed_llm()), \
         patch("agent._sql_query", return_value=[{"n": 25}]):
        client = TestClient(app)
        r = client.post("/chat", json={"message": "How many customers?"})
    assert r.status_code == 200
    body = r.json()
    assert "25" in body["answer"]
    assert any(tc["tool"] == "sql_query" for tc in body["tool_calls"])
    assert "elapsed_ms" in body
    assert body["warnings"] == []


def test_chat_rejects_empty_message():
    client = TestClient(app)
    r = client.post("/chat", json={"message": ""})
    assert r.status_code == 422


def test_chat_rejects_missing_field():
    client = TestClient(app)
    r = client.post("/chat", json={})
    assert r.status_code == 422


def test_chat_handles_recursion_limit_gracefully():
    """If the agent hits recursion_limit, return 200 with the warning,
    not a 500."""
    from langgraph.errors import GraphRecursionError

    def _raises_recursion(*args, **kwargs):
        raise GraphRecursionError("simulated")

    with patch("app.build_agent") as mock_build:
        mock_agent = mock_build.return_value
        mock_agent.invoke.side_effect = _raises_recursion
        client = TestClient(app)
        r = client.post("/chat", json={"message": "anything"})
    assert r.status_code == 200
    body = r.json()
    assert "max_iterations_reached" in body["warnings"]
    assert body["tool_calls"] == []
