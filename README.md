# SkyNova Data Analysis Agent

A ReAct agent that answers passenger-service and operations questions for the
fictional SkyNova Airlines using SQL (Supabase Postgres), MongoDB (Atlas), and
RAG over a policy handbook (Supabase pgvector).

## Prerequisites

- Python 3.11+, [uv](https://docs.astral.sh/uv/)
- Node 20+, npm
- Populated `.env` at the repo root (required keys are validated at app startup
  and listed if missing).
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
uv run pytest tests/unit tests/integration         # fast loop, no LLM calls
RUN_E2E=1 uv run pytest                            # full suite, real OpenAI
RUN_E2E=1 uv run pytest --cov=. --cov-report=term  # with coverage
```

## Architecture

See `docs/superpowers/specs/2026-05-09-skynova-react-agent-design.md` for the
full design. Quick summary:

- **Backend** (`backend/`): FastAPI service exposing `POST /chat`. Single-turn,
  no streaming, no auth. Builds a fresh LangChain v1 `create_agent` per
  request. Three tools:
  - `sql_query` — read-only SELECT against Postgres (regex-gated, auto-LIMIT,
    statement timeout).
  - `mongo_query` — typed args; aggregation stage whitelist; recursive
    forbidden-key block ($accumulator/$function/$where).
  - `handbook_search` — pgvector RAG over the SkyNova policy handbook.
- **Frontend** (`frontend/`): Vite + React + TypeScript + Tailwind v4. Single
  chat page. Claude.ai color palette. Tool-calls disclosure with a header
  toggle persisted to localStorage.

## Tests

Three layers:

| Layer | Speed | DB | LLM | Trigger |
|---|---|---|---|---|
| unit | <1s total | mocked | mocked fake LLM | every pytest invocation |
| integration | ~10s | live | mocked or none | every pytest invocation |
| e2e | ~25s | live | live (gpt-4o-mini) | only when RUN_E2E=1 |

**Last run:** 53 tests passed in 41.06 s (full suite, `RUN_E2E=1`).

### Coverage (unit + integration only)

| File | Statements | Missed | Cover |
|---|---|---|---|
| `tools/sql_tool.py` | 50 | 6 | **88%** |
| `tools/mongo_tool.py` | 65 | 6 | **91%** |
| `tools/rag_tool.py` | 26 | 3 | **88%** |
| `app.py` | 92 | 8 | **91%** |
| **TOTAL** | 717 | 182 | **75%** |

All four key files are at or above 85%. Overall project total is lower (75%)
because e2e test files are counted but not executed in the unit+integration run
— those lines are covered when `RUN_E2E=1` is set.
