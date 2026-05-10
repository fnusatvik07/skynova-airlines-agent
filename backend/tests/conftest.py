"""Shared pytest fixtures for the SkyNova backend test suite."""
from __future__ import annotations
import os
import pytest


def pytest_collection_modifyitems(config, items):
    """Skip e2e tests unless RUN_E2E=1 is set."""
    if os.environ.get("RUN_E2E"):
        return
    skip_e2e = pytest.mark.skip(reason="set RUN_E2E=1 to run e2e tests")
    for item in items:
        if "e2e" in item.keywords or "e2e/" in str(item.fspath):
            item.add_marker(skip_e2e)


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
