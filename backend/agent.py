"""LangChain v1 ReAct agent for SkyNova.

A fresh agent instance is built per /chat request. This is cheap (it's just
wiring) and keeps the codebase free of long-lived shared state.
"""
from __future__ import annotations
from typing import Any

from langchain.agents import create_agent
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI

from settings import get_settings
from tools.sql_tool import sql_query as _sql_query
from tools.mongo_tool import mongo_query as _mongo_query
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

Postgres schema (use EXACT column names):
  customers:  customer_id, first_name, last_name, email, phone, country,
              date_of_birth, loyalty_tier, loyalty_miles, created_at
  airports:   airport_code, airport_name, city, country
  aircraft:   aircraft_id, registration, model, capacity
  flights:    flight_id, flight_number, origin, destination, departure_time,
              arrival_time, aircraft_id, status, base_price_usd
  bookings:   booking_id, booking_reference, customer_id, flight_id,
              seat_number, cabin_class, fare_paid_usd, booking_status, booked_at

MongoDB collections and key fields:
  support_tickets: ticket_id, customer_id, booking_reference, category, priority,
                   status (Open/In Progress/Resolved), subject, tags, messages[]
  flight_reviews:  review_id, customer_id, flight_number, rating, comment
  user_activity_logs: session_id, customer_id, events[]

Rules:
1. Pick the right tool. SQL for relational/aggregate questions; Mongo for tickets,
   reviews, or activity logs; handbook for any policy text.
2. Questions about "what did they fly" → sql_query (flights + bookings JOIN).
   Questions about "ticket status" or "complaint" → MUST use mongo_query on
   support_tickets. Questions about "policy" → MUST use handbook_search.
3. Multi-part questions require ALL relevant tools. Do not answer until you have
   used every tool needed by the question.
4. When quoting policy, cite the section number (e.g. "Per section 3.5…").
5. If a tool returns "Error: …", do NOT retry the same call. Fix the query or skip.
6. Be concise. The user wants the answer, not a transcript of your reasoning.
"""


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
