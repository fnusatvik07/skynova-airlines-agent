import pytest
from tools.mongo_tool import _validate_args, _validate_aggregation, _walk_for_forbidden_keys, ALLOWED_COLLECTIONS


def test_collection_whitelist_rejects_unknown():
    with pytest.raises(ValueError):
        _validate_args(collection="users", filter={}, limit=10)


def test_collection_whitelist_accepts_known():
    for c in ALLOWED_COLLECTIONS:
        _validate_args(collection=c, filter={}, limit=10)


def test_limit_capped_at_100():
    assert _validate_args(collection="support_tickets", filter={}, limit=10_000) == 100


def test_limit_below_cap_passes_through():
    assert _validate_args(collection="support_tickets", filter={}, limit=5) == 5


def test_aggregate_whitelist_accepts_match_group():
    _validate_aggregation([
        {"$match": {"flight_number": "SN401"}},
        {"$group": {"_id": "$flight_number", "avg": {"$avg": "$rating"}}},
    ])


def test_aggregate_rejects_lookup():
    with pytest.raises(ValueError):
        _validate_aggregation([{"$lookup": {"from": "x", "localField": "y",
                                            "foreignField": "z", "as": "w"}}])


def test_aggregate_rejects_out():
    with pytest.raises(ValueError):
        _validate_aggregation([{"$out": "evil_collection"}])


def test_aggregate_rejects_accumulator_inside_group():
    with pytest.raises(ValueError):
        _validate_aggregation([
            {"$group": {"_id": "$x", "r": {"$accumulator": {"init": "function(){}"}}}},
        ])


def test_aggregate_rejects_function_inside_project():
    with pytest.raises(ValueError):
        _validate_aggregation([
            {"$project": {"x": {"$function": {"body": "function(){}", "args": [], "lang": "js"}}}},
        ])


def test_filter_with_where_is_rejected():
    with pytest.raises(ValueError):
        _walk_for_forbidden_keys({"$where": "this.x === 1"})
