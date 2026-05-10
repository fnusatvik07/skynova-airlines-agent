"""Shared pytest fixtures for the SkyNova backend test suite."""
from __future__ import annotations
import pytest


@pytest.fixture(scope="session", autouse=True)
def _close_sql_pool():
    """Close the cached SQL connection pool at the end of the test session.

    Without this, psycopg_pool emits an UnclosedPool warning at GC time.
    Yields nothing during setup; runs cleanup on teardown.
    """
    yield
    try:
        from tools.sql_tool import _pool
        _pool().close()
    except Exception:
        # Pool may not have been initialised in unit-only runs.
        pass
