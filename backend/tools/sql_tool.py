"""Read-only SQL tool against the Supabase Postgres."""
from __future__ import annotations
import re
import logging
from functools import lru_cache
from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from settings import get_settings

logger = logging.getLogger(__name__)

_SELECT_RE = re.compile(r"^\s*(?:WITH\s+.+?\s+)?SELECT\b", re.IGNORECASE | re.DOTALL)
_HAS_LIMIT_RE = re.compile(r"\blimit\s+\d+", re.IGNORECASE)
_FORBIDDEN_RE = re.compile(
    r"\b(?:DELETE|INSERT|UPDATE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE)\b",
    re.IGNORECASE,
)


def _validate_select_only(sql: str) -> None:
    """Raise ValueError unless `sql` is a single SELECT (or WITH … SELECT)."""
    if ";" in sql.rstrip(";"):
        raise ValueError("multiple statements not allowed")
    if _FORBIDDEN_RE.search(sql):
        raise ValueError("only SELECT queries allowed")
    if not _SELECT_RE.match(sql):
        raise ValueError("only SELECT queries allowed")


def _add_limit_if_missing(sql: str, default: int) -> str:
    if _HAS_LIMIT_RE.search(sql):
        return sql
    return f"{sql.rstrip().rstrip(';')} LIMIT {default}"


@lru_cache(maxsize=1)
def _pool() -> ConnectionPool:
    s = get_settings()
    return ConnectionPool(s.supabase_db_url, min_size=1, max_size=4, open=True)


def sql_query(sql: str) -> list[dict[str, Any]] | str:
    """Run a read-only SELECT against Supabase Postgres.

    Returns a list of row dicts on success, or an error string starting with
    "Error: …" on failure (so the agent can self-correct without a crash).
    """
    s = get_settings()
    try:
        _validate_select_only(sql)
        sql_with_limit = _add_limit_if_missing(sql, s.sql_default_limit)
        with _pool().connection() as conn:
            # Use session-level SET (not SET LOCAL) so the timeout persists across
            # the cursor.execute boundary, then explicitly reset before returning
            # the connection to the pool. Parameterise the value (it's already an
            # int from pydantic, but explicit > implicit).
            conn.execute(f"SET statement_timeout = {int(s.sql_timeout_ms)}")
            try:
                with conn.cursor(row_factory=dict_row) as cur:
                    cur.execute(sql_with_limit)
                    rows = cur.fetchall()
                return rows
            finally:
                # If the query was cancelled the connection may be in a failed
                # transaction; roll back first so the reset execute can succeed.
                try:
                    conn.rollback()
                except Exception:
                    pass
                conn.execute("SET statement_timeout = 0")
    except ValueError as exc:
        return f"Error: {exc}"
    except psycopg.Error as exc:
        logger.exception("sql_query failed")
        return f"Error: {exc.__class__.__name__}: {exc}"
