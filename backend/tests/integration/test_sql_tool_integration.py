from tools.sql_tool import sql_query


def test_count_customers_is_25():
    rows = sql_query("SELECT COUNT(*) AS n FROM customers")
    assert isinstance(rows, list)
    assert rows[0]["n"] == 25


def test_join_returns_data():
    rows = sql_query(
        "SELECT b.booking_reference, f.flight_number "
        "FROM bookings b JOIN flights f ON b.flight_id = f.flight_id LIMIT 3"
    )
    assert isinstance(rows, list)
    assert len(rows) == 3
    assert "flight_number" in rows[0]


def test_delete_is_rejected():
    result = sql_query("DELETE FROM customers")
    assert isinstance(result, str)
    assert result.startswith("Error:")


def test_auto_limit_caps_results():
    rows = sql_query("SELECT * FROM bookings")  # 50 rows seeded
    # Default limit is 200 but the table has only 50, so 50 expected
    assert isinstance(rows, list)
    assert len(rows) == 50
