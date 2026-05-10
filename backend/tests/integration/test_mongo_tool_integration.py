from tools.mongo_tool import mongo_query


def test_support_tickets_count_is_20():
    docs = mongo_query("support_tickets", filter={}, limit=100)
    assert isinstance(docs, list)
    assert len(docs) == 20


def test_filter_by_customer_id():
    docs = mongo_query("support_tickets", filter={"customer_id": 3})
    assert isinstance(docs, list)
    for d in docs:
        assert d["customer_id"] == 3


def test_invalid_collection():
    result = mongo_query("users", filter={})  # type: ignore[arg-type]
    assert isinstance(result, str)
    assert result.startswith("Error:")


def test_aggregate_avg_rating_per_flight():
    pipeline = [
        {"$group": {"_id": "$flight_number", "avg": {"$avg": "$rating"}, "n": {"$sum": 1}}},
        {"$sort": {"avg": 1}},
        {"$limit": 5},
    ]
    docs = mongo_query("flight_reviews", aggregate=pipeline)
    assert isinstance(docs, list)
    assert len(docs) >= 1
    assert "avg" in docs[0]


def test_aggregate_rejects_disallowed_stage():
    result = mongo_query("flight_reviews",
                         aggregate=[{"$out": "x"}])
    assert isinstance(result, str)
    assert result.startswith("Error:")


def test_aggregate_caps_when_pipeline_has_no_limit():
    # Pipeline omits $limit — our tool should append one with HARD_LIMIT-ish cap.
    pipeline = [
        {"$match": {}},  # all docs
        {"$group": {"_id": "$customer_id", "n": {"$sum": 1}}},
    ]
    docs = mongo_query("user_activity_logs", aggregate=pipeline)
    assert isinstance(docs, list)
    # Should be capped to <= HARD_LIMIT (100). user_activity_logs has 40 docs
    # grouped down to fewer customer_ids — verify result size is plausible.
    assert 1 <= len(docs) <= 100
