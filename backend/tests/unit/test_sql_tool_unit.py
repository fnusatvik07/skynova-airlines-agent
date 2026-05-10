import pytest
from tools.sql_tool import _validate_select_only, _add_limit_if_missing


@pytest.mark.parametrize("sql", [
    "SELECT 1",
    "select * from customers",
    "  SELECT  *  FROM  t  ",
    "WITH t AS (SELECT 1) SELECT * FROM t",
    "with t as (select 1) select * from t",
])
def test_validate_select_only_accepts(sql):
    _validate_select_only(sql)  # no raise


@pytest.mark.parametrize("sql", [
    "DELETE FROM customers",
    "INSERT INTO customers VALUES (1)",
    "UPDATE customers SET name='x'",
    "DROP TABLE customers",
    "ALTER TABLE customers ADD COLUMN x int",
    "TRUNCATE customers",
    "SELECT 1; DELETE FROM customers",
])
def test_validate_select_only_rejects(sql):
    with pytest.raises(ValueError):
        _validate_select_only(sql)


def test_add_limit_when_missing():
    assert _add_limit_if_missing("SELECT * FROM t", 200).rstrip().endswith("LIMIT 200")


def test_no_double_limit_when_present():
    assert _add_limit_if_missing("SELECT * FROM t LIMIT 5", 200) == "SELECT * FROM t LIMIT 5"


def test_no_double_limit_case_insensitive():
    assert _add_limit_if_missing("SELECT * FROM t limit 5", 200) == "SELECT * FROM t limit 5"
