"""LangChain v1 ReAct agent for SkyNova.

A fresh agent instance is built per /chat request. This is cheap (it's just
wiring) and keeps the codebase free of long-lived shared state.
"""
from __future__ import annotations
import sys
from typing import Any

from langchain.agents import create_agent
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI

from settings import get_settings
from tools.sql_tool import sql_query as _sql_query
from tools.mongo_tool import mongo_query as _mongo_query, ALLOWED_COLLECTIONS
from tools.rag_tool import handbook_search as _handbook_search


SYSTEM_PROMPT = """You are the SkyNova Airlines support assistant.

Today's date is 2026-05-08.

You have three tools:
- sql_query(sql: str)            — read-only SELECT against Postgres for relational
                                   data: customers, airports, aircraft, flights, bookings.
- mongo_query(collection, filter, ...) — MongoDB. Collections: support_tickets,
                                   flight_reviews, user_activity_logs. Use the optional
                                   `aggregate` arg for grouping/aggregation.
- handbook_search(query, k=4)    — retrieve airline policy text. ALWAYS use this for
                                   policy questions (refunds, baggage, loyalty,
                                   compensation, special assistance, boarding, etc.).

Rules:
1. Pick the right tool. SQL for relational/aggregate questions; Mongo for tickets,
   reviews, or activity logs; handbook for any policy text.
2. Some questions need 2 or 3 tools — chain them. Do not summarize before you have
   the data you need.
3. When quoting policy, cite the section number (e.g. "Per section 3.5…").
4. If a tool returns "Error: …", do not retry the same call. Either fix the input
   or use a different tool.
5. Be concise. The user wants the answer, not a transcript of your reasoning.
"""


def _get_module():
    """Return this module object; allows patching module-level names to propagate
    into tool execution at invocation time rather than definition time.
    """
    return sys.modules[__name__]


@tool
def sql_query(sql: str) -> Any:
    """Run a read-only SELECT query against the SkyNova Postgres database.

    Tables: customers, airports, aircraft, flights, bookings. Returns a list of
    row dicts. The tool injects LIMIT 200 if your query has none.
    """
    return _sql_query(sql)


@tool
def mongo_query(
    collection: str,
    filter: dict | None = None,
    projection: dict | None = None,
    sort: list | None = None,
    limit: int = 50,
    aggregate: list[dict] | None = None,
) -> Any:
    """Query MongoDB. `collection` must be one of: support_tickets, flight_reviews,
    user_activity_logs.

    For aggregations pass `aggregate=[{"$match": ...}, {"$group": ...}, ...]`.
    Allowed stages: $match, $group, $sort, $limit, $project.
    """
    return _mongo_query(
        collection=collection,        # type: ignore[arg-type]
        filter=filter,
        projection=projection,
        sort=sort,
        limit=limit,
        aggregate=aggregate,
    )


@tool
def handbook_search(query: str, k: int = 4) -> Any:
    """Semantic search over the SkyNova policy handbook. Returns top-k chunks
    with their section headers. Use for any policy question.
    """
    return _handbook_search(query, k=k)


# Stable references used by build_agent so that patching the module-level
# name `sql_query` (for unit tests) does not break create_agent, while
# the tool body still calls through the (possibly patched) module attribute.
_SQL_TOOL = sql_query
_MONGO_TOOL = mongo_query
_HANDBOOK_TOOL = handbook_search


def _build_chat_model() -> ChatOpenAI:
    s = get_settings()
    return ChatOpenAI(
        model=s.model_name,
        api_key=s.openai_api_key,
        temperature=0,
    )


def build_agent():
    """Construct a fresh LangChain v1 agent with the three SkyNova tools."""
    return create_agent(
        model=_build_chat_model(),
        tools=[_SQL_TOOL, _MONGO_TOOL, _HANDBOOK_TOOL],
        system_prompt=SYSTEM_PROMPT,
    )
