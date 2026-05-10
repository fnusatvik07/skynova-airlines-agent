"""MongoDB tool for the SkyNova agent.

Strictly typed args. No free-form mongo shell. Aggregation pipelines are
gated by a stage whitelist so the LLM cannot $out / $lookup / $merge.
"""
from __future__ import annotations
import logging
from functools import lru_cache
from typing import Any, Literal, Optional

from pymongo import MongoClient
from pymongo.errors import PyMongoError

from settings import get_settings

logger = logging.getLogger(__name__)

ALLOWED_COLLECTIONS = {"support_tickets", "flight_reviews", "user_activity_logs"}
ALLOWED_AGG_STAGES = {"$match", "$group", "$sort", "$limit", "$project"}
HARD_LIMIT = 100
FORBIDDEN_KEYS = {"$accumulator", "$function", "$where"}

CollectionName = Literal["support_tickets", "flight_reviews", "user_activity_logs"]


def _validate_args(*, collection: str, filter: dict, limit: int) -> int:
    if collection not in ALLOWED_COLLECTIONS:
        raise ValueError(f"unknown collection: {collection!r}")
    if not isinstance(filter, dict):
        raise ValueError("filter must be a dict")
    return min(limit, HARD_LIMIT)


def _walk_for_forbidden_keys(obj: Any) -> None:
    """Raise ValueError if any nested dict key is in FORBIDDEN_KEYS.

    Catches server-side JS hooks ($accumulator, $function, $where) hidden
    inside otherwise-allowed top-level stages like $group or $project.
    """
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN_KEYS:
                raise ValueError(f"forbidden operator: {k}")
            _walk_for_forbidden_keys(v)
    elif isinstance(obj, list):
        for item in obj:
            _walk_for_forbidden_keys(item)


def _validate_aggregation(pipeline: list[dict]) -> None:
    for stage in pipeline:
        if len(stage) != 1:
            raise ValueError("each aggregation stage must have exactly one operator")
        op = next(iter(stage))
        if op not in ALLOWED_AGG_STAGES:
            raise ValueError(f"aggregation stage {op!r} is not allowed")
    _walk_for_forbidden_keys(pipeline)


@lru_cache(maxsize=1)
def _client() -> MongoClient:
    s = get_settings()
    return MongoClient(s.mongodb_uri, serverSelectionTimeoutMS=5000)


def mongo_query(
    collection: CollectionName,
    filter: Optional[dict] = None,
    projection: Optional[dict] = None,
    sort: Optional[list[list[Any]]] = None,
    limit: int = 50,
    aggregate: Optional[list[dict]] = None,
) -> list[dict] | str:
    """Query one of the SkyNova Mongo collections.

    Provide `aggregate` for aggregation pipelines (whitelisted stages) or
    `filter`/`projection`/`sort`/`limit` for find queries.
    Returns docs on success, or an error string the agent can self-correct on.
    """
    s = get_settings()
    try:
        capped_limit = _validate_args(
            collection=collection, filter=filter or {}, limit=limit
        )
        _walk_for_forbidden_keys(filter or {})
        db = _client()[s.mongodb_db]
        coll = db[collection]
        if aggregate is not None:
            _validate_aggregation(aggregate)
            # If the pipeline doesn't already cap results, append our cap
            # so an LLM-built pipeline can't accidentally fan out.
            has_limit = any("$limit" in stage for stage in aggregate)
            effective_pipeline = aggregate if has_limit else [*aggregate, {"$limit": capped_limit}]
            cursor = coll.aggregate(effective_pipeline)
        else:
            cursor = coll.find(filter or {}, projection or None)
            if sort:
                cursor = cursor.sort([(k, int(d)) for k, d in sort])
            cursor = cursor.limit(capped_limit)
        docs = list(cursor)
        for d in docs:
            d.pop("_id", None)  # ObjectId is not JSON-serializable
        return docs
    except ValueError as exc:
        return f"Error: {exc}"
    except PyMongoError as exc:
        logger.exception("mongo_query failed")
        return f"Error: {exc.__class__.__name__}: {exc}"
