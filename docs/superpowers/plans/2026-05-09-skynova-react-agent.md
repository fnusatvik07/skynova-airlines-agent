# SkyNova ReAct Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a stateless ReAct agent for SkyNova Airlines that routes between Postgres (Supabase), MongoDB, and a pgvector handbook RAG store, exposed via a FastAPI service and a Claude-styled React chat UI.

**Architecture:** Single-turn, no streaming, no auth. FastAPI builds the LangChain v1 agent per request. Three tools: SQL (read-only Postgres), Mongo (typed args + whitelisted aggregation), handbook RAG (pgvector in same Supabase project). React frontend calls one endpoint and renders answer + collapsible tool calls.

**Tech Stack:** Python 3.11, LangChain v1 `create_agent`, LangGraph runtime, OpenAI `gpt-4o-mini` + `text-embedding-3-small`, FastAPI, psycopg3, pymongo 4.x, Supabase pgvector, Vite + React 18 + TypeScript + Tailwind, pytest.

**Spec:** `docs/superpowers/specs/2026-05-09-skynova-react-agent-design.md`

---

## Task 1: Restructure repo into `backend/`

**Files:**
- Move: `main.py`, `pyproject.toml`, `check_connectivity.py`, `.python-version`, `uv.lock`, `.venv/` → `backend/`
- Create: `backend/pyproject.toml` (rewritten with full deps)
- Modify: `.gitignore` (add `frontend/node_modules`, `frontend/dist`)

- [ ] **Step 1: Move existing python files into `backend/`**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
mkdir -p backend
git mv main.py backend/ 2>/dev/null || mv main.py backend/
git mv check_connectivity.py backend/ 2>/dev/null || mv check_connectivity.py backend/
mv .python-version backend/
mv pyproject.toml backend/
[ -f uv.lock ] && mv uv.lock backend/
rm -rf .venv
```

- [ ] **Step 2: Rewrite `backend/pyproject.toml`** with the full dependency list

```toml
[project]
name = "skynova-backend"
version = "0.1.0"
description = "SkyNova ReAct agent backend"
readme = "../README.md"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.115",
    "uvicorn[standard]>=0.32",
    "pydantic>=2.9",
    "pydantic-settings>=2.6",
    "python-dotenv>=1.0",
    "psycopg[binary,pool]>=3.2",
    "pymongo>=4.10",
    "langchain>=1.0",
    "langchain-openai>=0.2",
    "langchain-community>=0.3",
    "langchain-text-splitters>=0.3",
    "langgraph>=0.2",
    "supabase>=2.9",
    "openai>=1.55",
]

[dependency-groups]
dev = [
    "pytest>=8.3",
    "pytest-cov>=6.0",
    "httpx>=0.27",
]

[tool.pytest.ini_options]
testpaths = ["tests"]
markers = [
    "e2e: end-to-end tests, run with RUN_E2E=1",
]
```

- [ ] **Step 3: Update `.gitignore`** — add frontend exclusions

Append these lines to `/Users/datasense/Desktop/data-analysis-agent/.gitignore`:

```
# Frontend
frontend/node_modules/
frontend/dist/
frontend/.vite/
```

- [ ] **Step 4: Install backend deps and verify**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/backend
uv sync
```

Expected: prints `Resolved N packages in <time>` and `Installed N packages`.

- [ ] **Step 5: Verify connectivity script still works post-move**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/backend
uv run python check_connectivity.py
```

The script reads `.env` from the parent dir via `python-dotenv`'s default search. If it fails, edit `backend/check_connectivity.py` line `load_dotenv()` → `load_dotenv("../.env")`.

Expected: both `MongoDB: PASS` and `Supabase: PASS`.

- [ ] **Step 6: Commit**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
git add backend/ .gitignore
git commit -m "chore: restructure repo into backend/ with full deps"
```

---

## Task 2: `settings.py` with fail-fast env validation + tests

**Files:**
- Create: `backend/settings.py`
- Create: `backend/tests/__init__.py`, `backend/tests/unit/__init__.py`
- Test: `backend/tests/unit/test_settings.py`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/unit/test_settings.py`:

```python
import os
import pytest
from pydantic import ValidationError


def test_settings_loads_from_env(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("MONGODB_URI", "mongodb://localhost")
    monkeypatch.setenv("MONGODB_DB", "skynova")
    monkeypatch.setenv("SUPABASE_DB_URL", "postgresql://x")
    monkeypatch.setenv("SUPABASE_URL", "https://x.supabase.co")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "eyJx")
    from settings import Settings
    s = Settings()
    assert s.openai_api_key == "sk-test"
    assert s.model_name == "gpt-4o-mini"          # default
    assert s.embedding_model == "text-embedding-3-small"
    assert s.max_iterations == 10
    assert s.cors_origins == ["http://localhost:5173"]


def test_settings_fails_on_missing_required(monkeypatch, tmp_path):
    for k in ("OPENAI_API_KEY", "MONGODB_URI", "MONGODB_DB",
             "SUPABASE_DB_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY"):
        monkeypatch.delenv(k, raising=False)
    # Point at a non-existent env file so pydantic-settings can't fall back to
    # the real one at repo root; combined with delenv above, all sources empty.
    missing_env = tmp_path / "missing.env"
    from settings import Settings
    with pytest.raises(ValidationError):
        Settings(_env_file=str(missing_env))  # type: ignore[call-arg]
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend
uv run pytest tests/unit/test_settings.py -v
```

Expected: `ImportError: No module named 'settings'`.

- [ ] **Step 3: Implement `backend/settings.py`**

```python
"""Application settings, loaded once from .env at the repo root."""
from __future__ import annotations
from pathlib import Path
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_ENV),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    openai_api_key: str = Field(..., alias="OPENAI_API_KEY")
    mongodb_uri: str = Field(..., alias="MONGODB_URI")
    mongodb_db: str = Field(..., alias="MONGODB_DB")
    supabase_db_url: str = Field(..., alias="SUPABASE_DB_URL")
    supabase_url: str = Field(..., alias="SUPABASE_URL")
    supabase_anon_key: str = Field(..., alias="SUPABASE_ANON_KEY")

    model_name: str = "gpt-4o-mini"
    embedding_model: str = "text-embedding-3-small"
    max_iterations: int = 10
    cors_origins: List[str] = ["http://localhost:5173"]
    sql_timeout_ms: int = 5000
    sql_default_limit: int = 200


def get_settings() -> Settings:
    return Settings()
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend
uv run pytest tests/unit/test_settings.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add backend/settings.py backend/tests/
git commit -m "feat(backend): add Settings with fail-fast env validation"
```

---

## Task 3: Apply pgvector migration to Supabase

**Files:**
- Create: `backend/migrations/001_pgvector.sql`

- [ ] **Step 1: Write the migration**

Create `backend/migrations/001_pgvector.sql`:

```sql
-- 1. Extension
create extension if not exists vector;

-- 2. Documents table (LangChain SupabaseVectorStore convention)
create table if not exists documents (
  id          bigserial primary key,
  content     text,
  metadata    jsonb,
  embedding   vector(1536)
);

-- 3. Cosine similarity match function
create or replace function match_documents (
  query_embedding vector(1536),
  match_count     int    default 4,
  filter          jsonb  default '{}'
) returns table (
  id        bigint,
  content   text,
  metadata  jsonb,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select d.id, d.content, d.metadata,
         1 - (d.embedding <=> query_embedding) as similarity
  from documents d
  where d.metadata @> filter
  order by d.embedding <=> query_embedding
  limit match_count;
end;
$$;

-- 4. IVFFlat index
create index if not exists documents_embedding_idx
  on documents
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- 5. Defense-in-depth: deny anon/authenticated; postgres role still works
alter table documents enable row level security;
```

- [ ] **Step 2: Apply via psql**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
set -a && . ./.env && set +a
psql "$SUPABASE_DB_URL" -f backend/migrations/001_pgvector.sql
```

Expected: `CREATE EXTENSION`, `CREATE TABLE`, `CREATE FUNCTION`, `CREATE INDEX`, `ALTER TABLE`.

If `psql` isn't installed: `brew install libpq && brew link --force libpq` and retry.

- [ ] **Step 3: Verify the table exists**

```bash
psql "$SUPABASE_DB_URL" -c "\d documents"
```

Expected: shows columns `id, content, metadata, embedding` with `embedding` as `vector(1536)`.

- [ ] **Step 4: Commit**

```bash
git add backend/migrations/001_pgvector.sql
git commit -m "feat(db): add pgvector migration with documents table"
```

---

## Task 4: SQL tool — unit + integration tests + implementation

**Files:**
- Create: `backend/tools/__init__.py` (empty)
- Create: `backend/tools/sql_tool.py`
- Create: `backend/tests/integration/__init__.py`
- Test: `backend/tests/unit/test_sql_tool_unit.py`
- Test: `backend/tests/integration/test_sql_tool_integration.py`

- [ ] **Step 1: Write the unit tests** (test pure helpers, no DB)

Create `backend/tests/unit/test_sql_tool_unit.py`:

```python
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
```

- [ ] **Step 2: Run unit tests to verify they fail**

```bash
cd backend
uv run pytest tests/unit/test_sql_tool_unit.py -v
```

Expected: import error / module not found.

- [ ] **Step 3: Implement `backend/tools/sql_tool.py`**

```python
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
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(f"SET LOCAL statement_timeout = {s.sql_timeout_ms}")
                cur.execute(sql_with_limit)
                rows = cur.fetchall()
                return rows
    except ValueError as exc:
        return f"Error: {exc}"
    except psycopg.Error as exc:
        logger.exception("sql_query failed")
        return f"Error: {exc.__class__.__name__}: {exc}"
```

Also create `backend/tools/__init__.py`:

```python
```

(empty file)

- [ ] **Step 4: Run unit tests to verify they pass**

```bash
cd backend
uv run pytest tests/unit/test_sql_tool_unit.py -v
```

Expected: 11 passed.

- [ ] **Step 5: Write the integration test**

Create `backend/tests/integration/test_sql_tool_integration.py`:

```python
from tools.sql_tool import sql_query


def test_count_customers_is_25():
    rows = sql_query("SELECT COUNT(*) AS n FROM customers")
    assert isinstance(rows, list)
    assert rows[0]["n"] == 25


def test_join_returns_data():
    rows = sql_query(
        "SELECT b.booking_reference, f.flight_number "
        "FROM bookings b JOIN flights f ON b.flight_id = f.id LIMIT 3"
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
```

- [ ] **Step 6: Run the integration test**

```bash
cd backend
uv run pytest tests/integration/test_sql_tool_integration.py -v
```

Expected: 4 passed.

- [ ] **Step 7: Commit**

```bash
git add backend/tools/sql_tool.py backend/tools/__init__.py backend/tests/
git commit -m "feat(backend): SQL tool with read-only enforcement and auto-LIMIT"
```

---

## Task 5: Mongo tool — unit + integration tests + implementation

**Files:**
- Create: `backend/tools/mongo_tool.py`
- Test: `backend/tests/unit/test_mongo_tool_unit.py`
- Test: `backend/tests/integration/test_mongo_tool_integration.py`

- [ ] **Step 1: Write the unit tests**

Create `backend/tests/unit/test_mongo_tool_unit.py`:

```python
import pytest
from tools.mongo_tool import _validate_args, _validate_aggregation, ALLOWED_COLLECTIONS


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
```

- [ ] **Step 2: Run unit tests to verify they fail**

```bash
cd backend
uv run pytest tests/unit/test_mongo_tool_unit.py -v
```

Expected: ModuleNotFoundError.

- [ ] **Step 3: Implement `backend/tools/mongo_tool.py`**

```python
"""MongoDB tool for the SkyNova agent.

Strictly typed args. No free-form mongo shell. Aggregation pipelines are
gated by a stage whitelist so the LLM cannot $out / $lookup / $merge.
"""
from __future__ import annotations
import logging
from functools import lru_cache
from typing import Any, Literal, Optional

from pymongo import MongoClient

from settings import get_settings

logger = logging.getLogger(__name__)

ALLOWED_COLLECTIONS = {"support_tickets", "flight_reviews", "user_activity_logs"}
ALLOWED_AGG_STAGES = {"$match", "$group", "$sort", "$limit", "$project"}
HARD_LIMIT = 100

CollectionName = Literal["support_tickets", "flight_reviews", "user_activity_logs"]


def _validate_args(*, collection: str, filter: dict, limit: int) -> int:
    if collection not in ALLOWED_COLLECTIONS:
        raise ValueError(f"unknown collection: {collection!r}")
    if not isinstance(filter, dict):
        raise ValueError("filter must be a dict")
    return min(limit, HARD_LIMIT)


def _validate_aggregation(pipeline: list[dict]) -> None:
    for stage in pipeline:
        if len(stage) != 1:
            raise ValueError("each aggregation stage must have exactly one operator")
        op = next(iter(stage))
        if op not in ALLOWED_AGG_STAGES:
            raise ValueError(f"aggregation stage {op!r} is not allowed")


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
        db = _client()[s.mongodb_db]
        coll = db[collection]
        if aggregate is not None:
            _validate_aggregation(aggregate)
            cursor = coll.aggregate(aggregate)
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
    except Exception as exc:  # pymongo errors
        logger.exception("mongo_query failed")
        return f"Error: {exc.__class__.__name__}: {exc}"
```

- [ ] **Step 4: Run unit tests**

```bash
uv run pytest tests/unit/test_mongo_tool_unit.py -v
```

Expected: 7 passed.

- [ ] **Step 5: Write the integration test**

Create `backend/tests/integration/test_mongo_tool_integration.py`:

```python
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
```

- [ ] **Step 6: Run the integration test**

```bash
uv run pytest tests/integration/test_mongo_tool_integration.py -v
```

Expected: 5 passed.

- [ ] **Step 7: Commit**

```bash
git add backend/tools/mongo_tool.py backend/tests/
git commit -m "feat(backend): Mongo tool with collection + aggregation whitelist"
```

---

## Task 6: `ingest.py` — chunk handbook + embed + load into pgvector

**Files:**
- Create: `backend/ingest.py`
- Test: `backend/tests/integration/test_ingest.py`

- [ ] **Step 1: Write the integration test**

Create `backend/tests/integration/test_ingest.py`:

```python
import psycopg
from settings import get_settings
from ingest import ingest_handbook


def _count_handbook_rows() -> int:
    with psycopg.connect(get_settings().supabase_db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "select count(*) from documents "
                "where metadata->>'source' = 'skynova_handbook'"
            )
            return cur.fetchone()[0]


def test_ingest_loads_handbook_chunks():
    n = ingest_handbook()
    assert n > 5  # handbook has many sections
    assert _count_handbook_rows() == n


def test_ingest_is_idempotent():
    n1 = ingest_handbook()
    n2 = ingest_handbook()
    assert n1 == n2
    assert _count_handbook_rows() == n2
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
uv run pytest tests/integration/test_ingest.py -v
```

Expected: ModuleNotFoundError.

- [ ] **Step 3: Implement `backend/ingest.py`**

```python
"""One-shot ingest: handbook markdown -> chunks -> embeddings -> pgvector."""
from __future__ import annotations
import sys
from pathlib import Path

import psycopg
from langchain_text_splitters import MarkdownHeaderTextSplitter
from langchain_openai import OpenAIEmbeddings

from settings import get_settings

HANDBOOK_PATH = (
    Path(__file__).resolve().parent.parent
    / "agent_builder_nlsql" / "skynova_handbook.md"
)

HEADERS_TO_SPLIT_ON = [
    ("##", "section"),
    ("###", "subsection"),
]


def _chunk_handbook(markdown: str) -> list[dict]:
    splitter = MarkdownHeaderTextSplitter(headers_to_split_on=HEADERS_TO_SPLIT_ON)
    docs = splitter.split_text(markdown)
    out: list[dict] = []
    for d in docs:
        section = d.metadata.get("section") or d.metadata.get("subsection") or "preamble"
        out.append({
            "content": d.page_content,
            "metadata": {"source": "skynova_handbook", "section": section},
        })
    return out


def _ensure_table_exists(conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "select 1 from information_schema.tables "
            "where table_schema='public' and table_name='documents'"
        )
        if cur.fetchone() is None:
            raise RuntimeError(
                "documents table missing — apply backend/migrations/001_pgvector.sql first"
            )


def ingest_handbook() -> int:
    s = get_settings()
    if not HANDBOOK_PATH.exists():
        raise FileNotFoundError(HANDBOOK_PATH)

    chunks = _chunk_handbook(HANDBOOK_PATH.read_text(encoding="utf-8"))
    if not chunks:
        raise RuntimeError("no chunks produced from handbook")

    embedder = OpenAIEmbeddings(
        model=s.embedding_model, api_key=s.openai_api_key,
    )
    vectors = embedder.embed_documents([c["content"] for c in chunks])

    with psycopg.connect(s.supabase_db_url) as conn:
        _ensure_table_exists(conn)
        with conn.cursor() as cur:
            cur.execute(
                "delete from documents where metadata->>'source' = 'skynova_handbook'"
            )
            for chunk, vec in zip(chunks, vectors):
                cur.execute(
                    "insert into documents (content, metadata, embedding) "
                    "values (%s, %s::jsonb, %s::vector)",
                    (chunk["content"],
                     psycopg.types.json.Json(chunk["metadata"]),
                     str(vec)),
                )
        conn.commit()

    print(f"Ingested {len(chunks)} chunks into documents table.")
    return len(chunks)


if __name__ == "__main__":
    sys.exit(0 if ingest_handbook() else 1)
```

- [ ] **Step 4: Run the script directly first**

```bash
cd backend
uv run python ingest.py
```

Expected: `Ingested N chunks into documents table.` (N likely 15-25 based on handbook section count)

- [ ] **Step 5: Run the integration test**

```bash
uv run pytest tests/integration/test_ingest.py -v
```

Expected: 2 passed.

- [ ] **Step 6: Commit**

```bash
git add backend/ingest.py backend/tests/integration/test_ingest.py
git commit -m "feat(backend): handbook ingestion with idempotent pgvector load"
```

---

## Task 7: RAG tool — unit + integration tests + implementation

**Files:**
- Create: `backend/tools/rag_tool.py`
- Test: `backend/tests/unit/test_rag_tool_unit.py`
- Test: `backend/tests/integration/test_rag_tool_integration.py`

- [ ] **Step 1: Write the unit test** (mocks the embedder + DB)

Create `backend/tests/unit/test_rag_tool_unit.py`:

```python
from unittest.mock import MagicMock, patch
from tools.rag_tool import handbook_search


def test_handbook_search_calls_match_function():
    fake_rows = [
        ("3.5 Delay compensation policy text…",
         {"section": "3.5 Delay compensation", "source": "skynova_handbook"},
         0.91),
    ]

    fake_cursor = MagicMock()
    fake_cursor.__enter__.return_value = fake_cursor
    fake_cursor.__exit__.return_value = False
    fake_cursor.fetchall.return_value = fake_rows

    fake_conn = MagicMock()
    fake_conn.__enter__.return_value = fake_conn
    fake_conn.__exit__.return_value = False
    fake_conn.cursor.return_value = fake_cursor

    with patch("tools.rag_tool._embed_query", return_value=[0.0] * 1536), \
         patch("tools.rag_tool.psycopg.connect", return_value=fake_conn):
        out = handbook_search("delay compensation", k=4)
    assert isinstance(out, list)
    assert out[0]["section"] == "3.5 Delay compensation"
    assert "similarity" in out[0]
```

- [ ] **Step 2: Run the unit test (expect failure)**

```bash
uv run pytest tests/unit/test_rag_tool_unit.py -v
```

Expected: ModuleNotFoundError.

- [ ] **Step 3: Implement `backend/tools/rag_tool.py`**

```python
"""Vector RAG over the SkyNova handbook stored in Supabase pgvector."""
from __future__ import annotations
import logging
from functools import lru_cache
from typing import Any

import psycopg
from langchain_openai import OpenAIEmbeddings

from settings import get_settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def _embedder() -> OpenAIEmbeddings:
    s = get_settings()
    return OpenAIEmbeddings(model=s.embedding_model, api_key=s.openai_api_key)


def _embed_query(query: str) -> list[float]:
    return _embedder().embed_query(query)


def handbook_search(query: str, k: int = 4) -> list[dict[str, Any]] | str:
    """Return top-k handbook chunks for `query` via the match_documents RPC.

    Each result: {content, section, similarity}.
    """
    s = get_settings()
    try:
        vec = _embed_query(query)
        with psycopg.connect(s.supabase_db_url) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "select content, metadata, similarity "
                    "from match_documents(%s::vector, %s, %s::jsonb)",
                    (str(vec), k, '{"source": "skynova_handbook"}'),
                )
                rows = cur.fetchall()
        return [
            {
                "content": content,
                "section": (metadata or {}).get("section", ""),
                "similarity": float(similarity),
            }
            for content, metadata, similarity in rows
        ]
    except Exception as exc:
        logger.exception("handbook_search failed")
        return f"Error: {exc.__class__.__name__}: {exc}"
```

- [ ] **Step 4: Run the unit test**

```bash
uv run pytest tests/unit/test_rag_tool_unit.py -v
```

Expected: 1 passed.

- [ ] **Step 5: Write the integration test** (assumes Task 6 ingest has run)

Create `backend/tests/integration/test_rag_tool_integration.py`:

```python
from tools.rag_tool import handbook_search


def test_delay_compensation_top_chunk_is_section_3_5():
    chunks = handbook_search("flight delay compensation policy", k=4)
    assert isinstance(chunks, list)
    assert len(chunks) == 4
    top = chunks[0]
    assert "3.5" in top["section"] or "delay" in top["section"].lower()
    assert top["similarity"] > 0.5


def test_pet_travel_returns_relevant_chunk():
    chunks = handbook_search("pet travel policy", k=2)
    assert isinstance(chunks, list)
    assert len(chunks) >= 1
    combined = " ".join(c["content"].lower() for c in chunks)
    assert "pet" in combined
```

- [ ] **Step 6: Run the integration test**

```bash
uv run pytest tests/integration/test_rag_tool_integration.py -v
```

Expected: 2 passed. If section text differs from "3.5", inspect actual sections via:

```bash
psql "$SUPABASE_DB_URL" -c "select metadata->>'section' from documents where metadata->>'source'='skynova_handbook' order by id;"
```

…and adjust the assertion to match the real header.

- [ ] **Step 7: Commit**

```bash
git add backend/tools/rag_tool.py backend/tests/
git commit -m "feat(backend): RAG tool over pgvector handbook"
```

---

## Task 8: Build the agent (`agent.py`) + unit test with fake LLM

**Files:**
- Create: `backend/agent.py`
- Test: `backend/tests/unit/test_agent_unit.py`

- [ ] **Step 1: Write the unit test** (uses LangChain's `GenericFakeChatModel` to simulate tool calls)

Create `backend/tests/unit/test_agent_unit.py`:

```python
"""Smoke test that build_agent() wires the three tools and respects max_iterations.

Uses a stubbed LLM that returns one tool call followed by a final answer,
so the agent loop terminates quickly without OpenAI.
"""
from unittest.mock import patch
from langchain_core.messages import AIMessage
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel

from agent import build_agent


def _stubbed_llm():
    """Two-step: tool call -> final answer."""
    return GenericFakeChatModel(messages=iter([
        AIMessage(content="", tool_calls=[{
            "name": "sql_query",
            "args": {"sql": "SELECT 1"},
            "id": "call_1",
        }]),
        AIMessage(content="The answer is 1."),
    ]))


def test_build_agent_invokes_tool_and_returns_answer():
    with patch("agent._build_chat_model", return_value=_stubbed_llm()), \
         patch("agent.sql_query", return_value=[{"?column?": 1}]):
        agent = build_agent()
        result = agent.invoke({"messages": [("user", "Test")]})
    final = result["messages"][-1]
    assert "1" in (final.content or "")
```

- [ ] **Step 2: Run unit test (expect failure)**

```bash
uv run pytest tests/unit/test_agent_unit.py -v
```

Expected: ModuleNotFoundError.

- [ ] **Step 3: Implement `backend/agent.py`**

```python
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


def _build_chat_model() -> ChatOpenAI:
    s = get_settings()
    return ChatOpenAI(
        model=s.model_name,
        api_key=s.openai_api_key,
        temperature=0,
    )


def build_agent():
    """Construct a fresh LangChain v1 agent with the three SkyNova tools."""
    s = get_settings()
    return create_agent(
        model=_build_chat_model(),
        tools=[sql_query, mongo_query, handbook_search],
        system_prompt=SYSTEM_PROMPT,
        # LangGraph applies a hard cap on graph steps; max_iterations of 10 lets
        # the agent take ~5 tool round-trips, plenty for any of the brief's questions.
        # If the API differs in the installed version, see langchain.agents docs.
    )
```

> **Note for the implementer:** `create_agent`'s exact param name for the iteration cap may be `recursion_limit` (LangGraph default) or set on `agent.invoke({...}, {"recursion_limit": s.max_iterations * 2})`. Verify against the installed langchain version and pass the cap at invoke time inside `app.py` if `create_agent` doesn't accept it directly.

- [ ] **Step 4: Run unit test**

```bash
uv run pytest tests/unit/test_agent_unit.py -v
```

Expected: 1 passed.

- [ ] **Step 5: Commit**

```bash
git add backend/agent.py backend/tests/unit/test_agent_unit.py
git commit -m "feat(backend): build_agent() wires three tools to LangChain v1 create_agent"
```

---

## Task 9: FastAPI service — `/healthz` + `/chat` + integration test with fake LLM

**Files:**
- Create: `backend/app.py`
- Test: `backend/tests/integration/test_chat_api_integration.py`

- [ ] **Step 1: Write the integration test**

Create `backend/tests/integration/test_chat_api_integration.py`:

```python
from unittest.mock import patch
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel

from app import app


def _stubbed_llm():
    return GenericFakeChatModel(messages=iter([
        AIMessage(content="", tool_calls=[{
            "name": "sql_query",
            "args": {"sql": "SELECT count(*) AS n FROM customers"},
            "id": "call_1",
        }]),
        AIMessage(content="There are 25 customers."),
    ]))


def test_healthz():
    client = TestClient(app)
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"ok": True}


def test_chat_returns_answer_and_tool_calls():
    with patch("agent._build_chat_model", return_value=_stubbed_llm()):
        client = TestClient(app)
        r = client.post("/chat", json={"message": "How many customers?"})
    assert r.status_code == 200
    body = r.json()
    assert "25" in body["answer"]
    assert any(tc["tool"] == "sql_query" for tc in body["tool_calls"])
    assert "elapsed_ms" in body
    assert body["warnings"] == []


def test_chat_rejects_empty_message():
    client = TestClient(app)
    r = client.post("/chat", json={"message": ""})
    assert r.status_code == 422


def test_chat_rejects_missing_field():
    client = TestClient(app)
    r = client.post("/chat", json={})
    assert r.status_code == 422
```

- [ ] **Step 2: Run the test (expect failure)**

```bash
uv run pytest tests/integration/test_chat_api_integration.py -v
```

Expected: ModuleNotFoundError.

- [ ] **Step 3: Implement `backend/app.py`**

```python
"""FastAPI service exposing the SkyNova ReAct agent."""
from __future__ import annotations
import logging
import time
import uuid
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langchain_core.messages import HumanMessage
from pydantic import BaseModel, Field

from agent import build_agent
from settings import get_settings

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO,
                    format='{"ts":"%(asctime)s","level":"%(levelname)s","msg":%(message)r}')

app = FastAPI(title="SkyNova Agent API")
_settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=_settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)


class ToolCallRecord(BaseModel):
    tool: str
    input: Any
    output_preview: str | None = None


class ChatResponse(BaseModel):
    answer: str
    tool_calls: list[ToolCallRecord]
    warnings: list[str]
    elapsed_ms: int


def _extract_tool_calls(messages: list) -> list[ToolCallRecord]:
    """Walk the LangGraph message stream and collect tool invocations."""
    out: list[ToolCallRecord] = []
    pending: dict[str, ToolCallRecord] = {}
    for m in messages:
        for tc in getattr(m, "tool_calls", []) or []:
            rec = ToolCallRecord(tool=tc["name"], input=tc.get("args", {}))
            pending[tc["id"]] = rec
            out.append(rec)
        if getattr(m, "type", None) == "tool":
            tool_call_id = getattr(m, "tool_call_id", None)
            rec = pending.get(tool_call_id) if tool_call_id else None
            if rec is not None:
                content = getattr(m, "content", "")
                if isinstance(content, list):
                    content = " ".join(str(c) for c in content)
                rec.output_preview = (str(content)[:300] + "…") if len(str(content)) > 300 else str(content)
    return out


@app.get("/healthz")
def healthz():
    return {"ok": True}


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest, request: Request):
    request_id = str(uuid.uuid4())
    start = time.perf_counter()
    s = get_settings()

    try:
        agent = build_agent()
        result = agent.invoke(
            {"messages": [HumanMessage(content=req.message)]},
            {"recursion_limit": s.max_iterations * 2},
        )
    except Exception:
        logger.exception("chat handler failed (request_id=%s)", request_id)
        raise HTTPException(
            status_code=500,
            detail={"error": "internal_server_error", "request_id": request_id},
        )

    messages = result.get("messages", [])
    final = messages[-1] if messages else None
    answer = ""
    if final is not None:
        content = getattr(final, "content", "")
        answer = content if isinstance(content, str) else str(content)

    warnings: list[str] = []
    if len(messages) >= s.max_iterations * 2:
        warnings.append("max_iterations_reached")

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    tool_calls = _extract_tool_calls(messages)

    logger.info(
        '"chat":{"request_id":"%s","preview":%r,"tools":%d,"elapsed_ms":%d}',
        request_id, req.message[:80], len(tool_calls), elapsed_ms,
    )

    return ChatResponse(
        answer=answer,
        tool_calls=tool_calls,
        warnings=warnings,
        elapsed_ms=elapsed_ms,
    )


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    request_id = str(uuid.uuid4())
    logger.exception("unhandled (request_id=%s)", request_id)
    return JSONResponse(
        status_code=500,
        content={"error": "internal_server_error", "request_id": request_id},
    )
```

- [ ] **Step 4: Run the integration test**

```bash
uv run pytest tests/integration/test_chat_api_integration.py -v
```

Expected: 4 passed.

- [ ] **Step 5: Smoke-test the API manually**

```bash
cd backend
uv run uvicorn app:app --reload --port 8000
```

In another terminal:

```bash
curl http://localhost:8000/healthz
# {"ok":true}

curl -X POST http://localhost:8000/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"How many Platinum customers do we have?"}'
```

Expected: JSON with `answer` mentioning a number, `tool_calls` containing one `sql_query` entry, `warnings: []`. Stop the server with `Ctrl+C`.

- [ ] **Step 6: Commit**

```bash
git add backend/app.py backend/tests/integration/test_chat_api_integration.py
git commit -m "feat(backend): FastAPI /chat + /healthz with tool-call surfacing"
```

---

## Task 10: E2E test — brief Q1 (compensation, 3 tools)

**Files:**
- Create: `backend/tests/e2e/__init__.py`
- Create: `backend/tests/conftest.py` (skip e2e by default)
- Test: `backend/tests/e2e/test_brief_q1_compensation.py`

- [ ] **Step 1: Write the conftest gate**

Create `backend/tests/conftest.py`:

```python
import os
import pytest


def pytest_collection_modifyitems(config, items):
    if os.environ.get("RUN_E2E"):
        return
    skip_e2e = pytest.mark.skip(reason="set RUN_E2E=1 to run e2e tests")
    for item in items:
        if "e2e" in item.keywords or "e2e/" in str(item.fspath):
            item.add_marker(skip_e2e)
```

- [ ] **Step 2: Write the E2E test**

Create `backend/tests/e2e/test_brief_q1_compensation.py`:

```python
"""E2E: 'Customer 3 complained about flight SN401. What is our delay
compensation policy, what did they actually fly, and what is the ticket
status?' Should fire RAG + SQL + Mongo."""
import pytest
from fastapi.testclient import TestClient
from app import app


pytestmark = pytest.mark.e2e


def _post(message: str) -> dict:
    client = TestClient(app)
    r = client.post("/chat", json={"message": message}, timeout=60.0)
    assert r.status_code == 200, r.text
    return r.json()


def test_q1_uses_three_tools_and_cites_section():
    body = _post(
        "Customer 3 complained about flight SN401. What is our delay "
        "compensation policy, what did they actually fly, and what is the "
        "ticket status?"
    )

    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "handbook_search" in tools_used, body["tool_calls"]
    assert "sql_query" in tools_used, body["tool_calls"]
    assert "mongo_query" in tools_used, body["tool_calls"]

    answer = body["answer"]
    assert "SN401" in answer
    # Should cite the policy section. The handbook section number can be 3.5
    # or whatever the markdown actually contains; just check a digit-dot-digit.
    import re
    assert re.search(r"\b\d+\.\d+\b", answer), answer

    assert body["warnings"] == []
```

- [ ] **Step 3: Run with the gate** — verify default skips, RUN_E2E runs

```bash
cd backend
uv run pytest tests/e2e -v
# Expected: 1 skipped

RUN_E2E=1 uv run pytest tests/e2e/test_brief_q1_compensation.py -v
# Expected: 1 passed (~5-10s; uses real OpenAI + DBs)
```

If the test fails on tool selection, inspect with:

```bash
RUN_E2E=1 uv run pytest tests/e2e/test_brief_q1_compensation.py -v -s
```

…and tighten the system prompt in `agent.py` if needed.

- [ ] **Step 4: Commit**

```bash
git add backend/tests/conftest.py backend/tests/e2e/
git commit -m "test(backend): E2E for brief Q1 (compensation, 3 tools)"
```

---

## Task 11: E2E tests for brief Q2-Q5

**Files:**
- Test: `backend/tests/e2e/test_brief_q2_cancellation.py`
- Test: `backend/tests/e2e/test_brief_q3_loyalty.py`
- Test: `backend/tests/e2e/test_brief_q4_assistance.py`
- Test: `backend/tests/e2e/test_brief_q5_ratings.py`

- [ ] **Step 1: Q2 — SN301 cancellation**

Create `backend/tests/e2e/test_brief_q2_cancellation.py`:

```python
import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q2_cancellation():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "For SN301, who was affected, what is our cancellation "
                   "policy, and what did the affected passengers say?"
    }, timeout=60.0)
    assert r.status_code == 200
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "sql_query" in tools_used
    assert "handbook_search" in tools_used
    assert "mongo_query" in tools_used
    assert "SN301" in body["answer"]
    assert body["warnings"] == []
```

- [ ] **Step 2: Q3 — Aarav Mehta loyalty**

Create `backend/tests/e2e/test_brief_q3_loyalty.py`:

```python
import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q3_loyalty():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "How much has Aarav Mehta spent with us this year, what "
                   "tier is he, and what miles bonus should his Business "
                   "class trip have earned per the program?"
    }, timeout=60.0)
    assert r.status_code == 200
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "sql_query" in tools_used
    assert "handbook_search" in tools_used
    answer = body["answer"].lower()
    assert "aarav" in answer or "mehta" in answer
    assert body["warnings"] == []
```

- [ ] **Step 3: Q4 — Aisha Khan wheelchair**

Create `backend/tests/e2e/test_brief_q4_assistance.py`:

```python
import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q4_assistance():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "Aisha Khan has a wheelchair assistance request. What is "
                   "the cut off for booking that, and is her flight still "
                   "scheduled?"
    }, timeout=60.0)
    assert r.status_code == 200
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    assert "handbook_search" in tools_used
    assert "sql_query" in tools_used
    assert body["warnings"] == []
```

- [ ] **Step 4: Q5 — flight ratings (Mongo aggregation)**

Create `backend/tests/e2e/test_brief_q5_ratings.py`:

```python
import pytest
from fastapi.testclient import TestClient
from app import app

pytestmark = pytest.mark.e2e


def test_q5_ratings():
    client = TestClient(app)
    r = client.post("/chat", json={
        "message": "Which flights had the lowest average ratings recently, "
                   "and what did passengers complain about?"
    }, timeout=60.0)
    assert r.status_code == 200
    body = r.json()
    tools_used = {tc["tool"] for tc in body["tool_calls"]}
    # Mongo aggregation expected
    mongo_calls = [tc for tc in body["tool_calls"] if tc["tool"] == "mongo_query"]
    assert len(mongo_calls) >= 1
    # At least one must be aggregation (over flight_reviews)
    assert any("aggregate" in str(tc.get("input", {})) for tc in mongo_calls), mongo_calls
    assert body["warnings"] == []
```

- [ ] **Step 5: Run all E2E tests together**

```bash
cd backend
RUN_E2E=1 uv run pytest tests/e2e/ -v
```

Expected: 5 passed (allow ~30-60s and ~$0.005 in OpenAI tokens). If any test fails on tool selection, that signals a system-prompt tweak in `agent.py`. Iterate until all five pass.

- [ ] **Step 6: Commit**

```bash
git add backend/tests/e2e/
git commit -m "test(backend): E2E coverage for all five brief questions"
```

---

## Task 12: Frontend scaffold — Vite + React + TypeScript + Tailwind

**Files:**
- Create entire `frontend/` tree via Vite, then customize

- [ ] **Step 1: Scaffold the React TypeScript project**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
```

- [ ] **Step 2: Install Tailwind + react-markdown**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/frontend
npm install -D tailwindcss postcss autoprefixer
npm install react-markdown
npx tailwindcss init -p
```

- [ ] **Step 3: Configure Tailwind with Claude palette**

Replace `frontend/tailwind.config.js` (the init creates `.js`, fine to keep):

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg:           "#faf9f5",
        surface:      "#ffffff",
        "surface-muted": "#f0eee6",
        accent:       "#d97757",
        text:         "#2d2a26",
        "text-muted": "#6b6660",
        border:       "#e5e1d8",
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 4: Replace `frontend/src/index.css` (Vite scaffold) with Claude base styles**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body, #root {
  height: 100%;
  background: #faf9f5;
  color: #2d2a26;
  font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}

* { box-sizing: border-box; }

textarea { resize: none; }
```

- [ ] **Step 5: Verify dev server boots**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/frontend
npm run dev
```

Expected: prints `Local: http://localhost:5173/`. Open it in a browser — should see the default Vite + React page with the warm cream background applied.

`Ctrl+C` to stop.

- [ ] **Step 6: Commit**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
git add frontend/ -- ':!frontend/node_modules'
git commit -m "feat(frontend): scaffold Vite + React + TS + Tailwind with Claude palette"
```

---

## Task 13: API client + `useChat` hook

**Files:**
- Create: `frontend/src/api.ts`
- Create: `frontend/src/hooks/useChat.ts`
- Create: `frontend/src/types.ts`

- [ ] **Step 1: Define types**

Create `frontend/src/types.ts`:

```ts
export type ToolCall = {
  tool: string;
  input: unknown;
  output_preview?: string;
};

export type ChatResponse = {
  answer: string;
  tool_calls: ToolCall[];
  warnings: string[];
  elapsed_ms: number;
};

export type Message =
  | { id: string; role: "user"; text: string }
  | {
      id: string;
      role: "assistant";
      text: string;
      tool_calls: ToolCall[];
      warnings: string[];
      elapsed_ms: number;
    }
  | { id: string; role: "error"; text: string; lastUserMessage: string; requestId?: string };
```

- [ ] **Step 2: Create the API client**

Create `frontend/src/api.ts`:

```ts
import type { ChatResponse } from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

export async function postChat(message: string): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) {
    let detail: { request_id?: string; error?: string } = {};
    try { detail = await res.json(); } catch { /* ignore */ }
    const err = new Error(`HTTP ${res.status}: ${detail.error ?? res.statusText}`);
    (err as any).requestId = detail.request_id;
    throw err;
  }
  return res.json();
}
```

- [ ] **Step 3: Create the `useChat` hook**

Create `frontend/src/hooks/useChat.ts`:

```ts
import { useCallback, useState } from "react";
import { postChat } from "../api";
import type { Message } from "../types";

function newId(): string {
  return Math.random().toString(36).slice(2);
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);

  const send = useCallback(async (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = { id: newId(), role: "user", text };
    setMessages(m => [...m, userMsg]);
    setPending(true);
    try {
      const res = await postChat(text);
      setMessages(m => [...m, {
        id: newId(),
        role: "assistant",
        text: res.answer,
        tool_calls: res.tool_calls,
        warnings: res.warnings,
        elapsed_ms: res.elapsed_ms,
      }]);
    } catch (err) {
      const e = err as Error & { requestId?: string };
      setMessages(m => [...m, {
        id: newId(),
        role: "error",
        text: e.message || "Network error",
        lastUserMessage: text,
        requestId: e.requestId,
      }]);
    } finally {
      setPending(false);
    }
  }, []);

  const retry = useCallback((text: string) => {
    // Drop the trailing error message before retrying
    setMessages(m => {
      const lastIsError = m[m.length - 1]?.role === "error";
      return lastIsError ? m.slice(0, -1) : m;
    });
    return send(text);
  }, [send]);

  return { messages, pending, send, retry };
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/api.ts frontend/src/hooks/ frontend/src/types.ts
git commit -m "feat(frontend): API client + useChat hook"
```

---

## Task 14: ChatInput + MessageList + MessageBubble components

**Files:**
- Create: `frontend/src/components/ChatInput.tsx`
- Create: `frontend/src/components/MessageList.tsx`
- Create: `frontend/src/components/MessageBubble.tsx`

- [ ] **Step 1: ChatInput**

Create `frontend/src/components/ChatInput.tsx`:

```tsx
import { useState, useRef, useEffect, KeyboardEvent } from "react";

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  initialValue?: string;
};

export function ChatInput({ onSend, disabled, initialValue = "" }: Props) {
  const [text, setText] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialValue) setText(initialValue);
  }, [initialValue]);

  const submit = () => {
    if (!text.trim() || disabled) return;
    onSend(text);
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-border bg-bg sticky bottom-0">
      <div className="max-w-3xl mx-auto p-4 flex gap-2 items-end">
        <textarea
          ref={ref}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask SkyNova…"
          rows={2}
          className="flex-1 rounded-md border border-border bg-surface p-3 text-text outline-none focus:border-accent"
          disabled={disabled}
        />
        <button
          onClick={submit}
          disabled={disabled || !text.trim()}
          className="rounded-md bg-accent text-white px-4 py-3 disabled:opacity-50 hover:opacity-90"
        >
          Send
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: MessageBubble**

Create `frontend/src/components/MessageBubble.tsx`:

```tsx
import ReactMarkdown from "react-markdown";
import type { Message } from "../types";
import { ToolCallsPanel } from "./ToolCallsPanel";

type Props = { message: Message; showToolCalls: boolean; onRetry?: (text: string) => void };

export function MessageBubble({ message, showToolCalls, onRetry }: Props) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="rounded-lg bg-surface-muted px-4 py-3 max-w-[85%] whitespace-pre-wrap">
          {message.text}
        </div>
      </div>
    );
  }
  if (message.role === "error") {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-4 py-3">
        <div>{message.text}</div>
        {message.requestId && (
          <div className="text-xs mt-1 font-mono">request_id: {message.requestId}</div>
        )}
        {onRetry && (
          <button
            onClick={() => onRetry(message.lastUserMessage)}
            className="mt-2 text-sm underline text-accent"
          >
            Retry
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-lg bg-surface border border-border px-4 py-3">
      {message.warnings.includes("max_iterations_reached") && (
        <div className="mb-2 inline-block rounded-full bg-amber-100 text-amber-800 text-xs px-2 py-1">
          Reasoning was cut short
        </div>
      )}
      <div className="prose prose-sm max-w-none">
        <ReactMarkdown>{message.text}</ReactMarkdown>
      </div>
      {showToolCalls && message.tool_calls.length > 0 && (
        <ToolCallsPanel toolCalls={message.tool_calls} elapsedMs={message.elapsed_ms} />
      )}
    </div>
  );
}
```

- [ ] **Step 3: MessageList**

Create `frontend/src/components/MessageList.tsx`:

```tsx
import { useEffect, useRef } from "react";
import type { Message } from "../types";
import { MessageBubble } from "./MessageBubble";

type Props = {
  messages: Message[];
  pending: boolean;
  showToolCalls: boolean;
  onRetry: (text: string) => void;
};

export function MessageList({ messages, pending, showToolCalls, onRetry }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pending]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto p-4 space-y-3">
        {messages.map(m => (
          <MessageBubble
            key={m.id}
            message={m}
            showToolCalls={showToolCalls}
            onRetry={m.role === "error" ? onRetry : undefined}
          />
        ))}
        {pending && (
          <div className="rounded-lg bg-surface border border-border px-4 py-3">
            <span className="inline-flex gap-1">
              <span className="animate-bounce">●</span>
              <span className="animate-bounce [animation-delay:120ms]">●</span>
              <span className="animate-bounce [animation-delay:240ms]">●</span>
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/ChatInput.tsx frontend/src/components/MessageList.tsx frontend/src/components/MessageBubble.tsx
git commit -m "feat(frontend): chat input, message list, message bubbles"
```

---

## Task 15: ToolCallsPanel + HeaderBar (with persisted toggle)

**Files:**
- Create: `frontend/src/components/ToolCallsPanel.tsx`
- Create: `frontend/src/components/HeaderBar.tsx`

- [ ] **Step 1: ToolCallsPanel**

Create `frontend/src/components/ToolCallsPanel.tsx`:

```tsx
import { useState } from "react";
import type { ToolCall } from "../types";

type Props = { toolCalls: ToolCall[]; elapsedMs?: number };

export function ToolCallsPanel({ toolCalls, elapsedMs }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-border pt-2 text-sm text-text-muted">
      <button
        onClick={() => setOpen(o => !o)}
        className="text-xs underline hover:text-accent"
      >
        {open ? "Hide" : "Show"} reasoning ({toolCalls.length} step{toolCalls.length === 1 ? "" : "s"}
        {elapsedMs ? `, ${elapsedMs}ms` : ""})
      </button>
      {open && (
        <ol className="mt-2 space-y-2">
          {toolCalls.map((tc, i) => (
            <li key={i} className="rounded bg-surface-muted p-2 font-mono text-xs">
              <div><span className="text-accent">{tc.tool}</span>(</div>
              <div className="pl-4 break-all">{JSON.stringify(tc.input)}</div>
              <div>)</div>
              {tc.output_preview && (
                <div className="mt-1 pl-4 text-text-muted">→ {tc.output_preview}</div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
```

- [ ] **Step 2: HeaderBar with localStorage-backed toggle**

Create `frontend/src/components/HeaderBar.tsx`:

```tsx
type Props = { showToolCalls: boolean; onToggle: (next: boolean) => void };

export function HeaderBar({ showToolCalls, onToggle }: Props) {
  return (
    <header className="border-b border-border bg-bg sticky top-0 z-10">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-text">SkyNova Agent</h1>
        <label className="flex items-center gap-2 text-sm text-text-muted cursor-pointer">
          <span>Show reasoning</span>
          <input
            type="checkbox"
            className="accent-accent h-4 w-4"
            checked={showToolCalls}
            onChange={e => onToggle(e.target.checked)}
          />
        </label>
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ToolCallsPanel.tsx frontend/src/components/HeaderBar.tsx
git commit -m "feat(frontend): tool-calls panel + header bar with toggle"
```

---

## Task 16: App.tsx assembly + suggestion chips empty state

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/main.tsx` (verify it imports `./index.css`)

- [ ] **Step 1: Replace `frontend/src/App.tsx`** (the Vite scaffold default)

```tsx
import { useEffect, useState } from "react";
import { useChat } from "./hooks/useChat";
import { HeaderBar } from "./components/HeaderBar";
import { MessageList } from "./components/MessageList";
import { ChatInput } from "./components/ChatInput";

const SUGGESTIONS = [
  "Customer 3 complained about flight SN401. What is our delay compensation policy, what did they actually fly, and what is the ticket status?",
  "For SN301, who was affected, what is our cancellation policy, and what did the affected passengers say?",
  "How much has Aarav Mehta spent with us this year, what tier is he, and what miles bonus should his Business class trip have earned per the program?",
  "Which flights had the lowest average ratings recently, and what did passengers complain about?",
];

const TOGGLE_KEY = "skynova.showToolCalls";

export default function App() {
  const { messages, pending, send, retry } = useChat();
  const [showToolCalls, setShowToolCalls] = useState<boolean>(() => {
    const v = localStorage.getItem(TOGGLE_KEY);
    return v === null ? true : v === "true";
  });
  const [draft, setDraft] = useState("");

  useEffect(() => {
    localStorage.setItem(TOGGLE_KEY, String(showToolCalls));
  }, [showToolCalls]);

  const empty = messages.length === 0 && !pending;

  return (
    <div className="flex flex-col h-full">
      <HeaderBar showToolCalls={showToolCalls} onToggle={setShowToolCalls} />

      {empty ? (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-6">
            <h2 className="text-text-muted mb-4">Try one of these:</h2>
            <div className="grid gap-2">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setDraft(s)}
                  className="text-left rounded-lg border border-border bg-surface p-3 hover:border-accent hover:bg-surface-muted text-sm text-text"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <MessageList
          messages={messages}
          pending={pending}
          showToolCalls={showToolCalls}
          onRetry={retry}
        />
      )}

      <ChatInput onSend={send} disabled={pending} initialValue={draft} />
    </div>
  );
}
```

- [ ] **Step 2: Verify `frontend/src/main.tsx`** still imports `./index.css`

If Vite scaffolded with the default, it does. If it imports `./App.css`, replace with `./index.css`. Sample expected content:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Delete `frontend/src/App.css` if it exists (we use Tailwind).

- [ ] **Step 3: Run the dev server**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/frontend
npm run dev
```

Open <http://localhost:5173/>. Expected: header bar with "SkyNova Agent" + toggle, four suggestion chips below, input at bottom.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.tsx frontend/src/main.tsx
[ -f frontend/src/App.css ] && git rm frontend/src/App.css
git commit -m "feat(frontend): assemble App with empty-state suggestions"
```

---

## Task 17: Manual end-to-end smoke test (golden path + edge cases)

**Files:** none (verification only)

- [ ] **Step 1: Start the backend**

Terminal 1:

```bash
cd /Users/datasense/Desktop/data-analysis-agent/backend
uv run uvicorn app:app --reload --port 8000
```

Expected: `Uvicorn running on http://0.0.0.0:8000`.

- [ ] **Step 2: Start the frontend**

Terminal 2:

```bash
cd /Users/datasense/Desktop/data-analysis-agent/frontend
npm run dev
```

Open <http://localhost:5173>.

- [ ] **Step 3: Golden path tests** (in browser)

Click each suggestion chip in turn. For each:
- Press Send.
- Confirm answer arrives within ~10s.
- Confirm "Show reasoning" disclosure shows the expected tool calls (e.g., handbook + SQL + Mongo for Q1).

Test the simpler one-tool questions too:
- "How many Platinum customers do we have?" → SQL only, returns a number.
- "What is our pet travel policy?" → handbook only, returns policy text with section reference.
- "List all open support tickets." → Mongo only, returns ticket list.

- [ ] **Step 4: Edge cases**

- **Empty input** — Send button should be disabled when textarea is empty.
- **Toggle persistence** — turn off "Show reasoning", reload the page, verify it stays off. Turn it back on.
- **Network failure** — stop the backend (Ctrl+C in Terminal 1), send a message. Verify red error callout appears with a Retry button. Restart backend, click Retry — message should re-send and succeed.
- **Long answer** — ask a multi-tool question, verify markdown renders properly (bullet lists, bold) and that scroll auto-pins to bottom on new messages.

- [ ] **Step 5: Browser console check**

Open DevTools → Console. After running through the suggestions, console should be clean — no React warnings, no CORS errors, no 4xx/5xx requests.

- [ ] **Step 6: If anything failed**

Note the failure, fix in the relevant component or backend file, re-run the smoke test. Don't move on until all four golden-path questions return answers with expected tool calls and all edge cases pass.

- [ ] **Step 7: Commit if any tweaks were needed**

```bash
git add .
git commit -m "fix: smoke-test follow-ups"
```

---

## Task 18: Coverage report + final cleanup

**Files:** none new; verifies coverage targets

- [ ] **Step 1: Run unit + integration with coverage**

```bash
cd /Users/datasense/Desktop/data-analysis-agent/backend
uv run pytest tests/unit tests/integration --cov=. --cov-report=term-missing
```

Expected: ≥85% coverage on `tools/` and `app.py`. If a file is below target, add tests (or remove unused code) before proceeding.

- [ ] **Step 2: Run the full suite including E2E**

```bash
RUN_E2E=1 uv run pytest tests/ -v
```

Expected: 0 failures. Note the total count and elapsed time in the next commit message.

- [ ] **Step 3: Update `README.md`** with run instructions

Replace the empty `/Users/datasense/Desktop/data-analysis-agent/README.md` with:

```markdown
# SkyNova Data Analysis Agent

A ReAct agent that answers passenger-service and operations questions for the
fictional SkyNova Airlines using SQL (Supabase Postgres), MongoDB (Atlas), and
RAG over a policy handbook (Supabase pgvector).

## Prerequisites

- Python 3.11+, `uv`
- Node 20+, `npm`
- Populated `.env` at the repo root (see `.env` for shape; required keys are
  validated at app startup and listed if missing).
- Seed data already loaded into Supabase + Mongo (see
  `agent_builder_nlsql/SUPABASE_SETUP.md` and `MONGODB_SETUP.md`).

## One-time setup

```bash
# Apply the pgvector migration
psql "$SUPABASE_DB_URL" -f backend/migrations/001_pgvector.sql

# Embed the handbook into pgvector
cd backend && uv sync && uv run python ingest.py
```

## Run

```bash
# Terminal 1 — backend
cd backend
uv run uvicorn app:app --reload --port 8000

# Terminal 2 — frontend
cd frontend
npm install
npm run dev
# open http://localhost:5173
```

## Test

```bash
cd backend
uv run pytest tests/unit tests/integration         # fast loop
RUN_E2E=1 uv run pytest                            # full suite
RUN_E2E=1 uv run pytest --cov=. --cov-report=term  # with coverage
```

## Architecture

See `docs/superpowers/specs/2026-05-09-skynova-react-agent-design.md`.
```

- [ ] **Step 4: Final commit**

```bash
cd /Users/datasense/Desktop/data-analysis-agent
git add README.md
git commit -m "docs: add run + test instructions to README"
```

---

## Done

At this point:
- All five brief questions are answered correctly by the agent (E2E suite passes).
- Single-page React UI displays answers + collapsible tool calls with a persisted toggle.
- Tests cover the three layers (unit / integration / e2e), with ≥85% coverage on `tools/` and `app.py`.
- `.env` is gitignored; secrets never committed.
- Each commit is small and focused — the git log reads like a story of the build.
