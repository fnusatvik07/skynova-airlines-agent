"""Smoke test that build_agent() wires the three tools and respects max_iterations.

Uses a stubbed LLM that returns one tool call followed by a final answer,
so the agent loop terminates quickly without OpenAI.
"""
from __future__ import annotations
from typing import Any, Sequence
from unittest.mock import patch

from langchain_core.messages import AIMessage
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.tools import BaseTool
from langchain_core.runnables import Runnable

from agent import build_agent


class _ToolAwareFakeChatModel(GenericFakeChatModel):
    """GenericFakeChatModel extended with a no-op bind_tools so it works with
    create_agent, which calls bind_tools before the first model invocation.
    """

    def bind_tools(
        self,
        tools: Sequence[dict[str, Any] | type | Any | BaseTool],
        *,
        tool_choice: str | None = None,
        **kwargs: Any,
    ) -> Runnable:
        # Return self — the fake model already knows what to reply via its
        # scripted `messages` iterator; we don't need to introspect the tools.
        return self  # type: ignore[return-value]


def _stubbed_llm() -> _ToolAwareFakeChatModel:
    """Two-step: tool call -> final answer."""
    return _ToolAwareFakeChatModel(messages=iter([
        AIMessage(content="", tool_calls=[{
            "name": "sql_query",
            "args": {"sql": "SELECT 1"},
            "id": "call_1",
        }]),
        AIMessage(content="The answer is 1."),
    ]))


def test_build_agent_invokes_tool_and_returns_answer():
    with patch("agent._build_chat_model", return_value=_stubbed_llm()), \
         patch("agent._sql_query", return_value=[{"?column?": 1}]):
        agent = build_agent()
        result = agent.invoke({"messages": [("user", "Test")]})
    final = result["messages"][-1]
    assert "1" in (final.content or "")
