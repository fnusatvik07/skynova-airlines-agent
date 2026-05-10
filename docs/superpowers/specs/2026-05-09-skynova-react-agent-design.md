# SkyNova ReAct Agent — Design Spec

**Date:** 2026-05-09
**Status:** Approved (brainstorming complete)
**Owner:** datasense

---

## 1. Goal

Build a stateless ReAct agent that answers passenger-service and operations questions for SkyNova Airlines by routing to the right backing store: a SQL store (Supabase Postgres), a NoSQL store (MongoDB Atlas), or the airline handbook (RAG over pgvector). Wrap the agent in a FastAPI service and expose it through a Claude-styled React chat UI.

The full functional brief — example questions, dataset description, fictional "today" of 2026-05-08 — lives in `agent_builder_nlsql/README.md` and is the canonical source for agent behavior.

## 2. Non-goals (current scope)

- **No authentication.** API keys for OpenAI / Mongo / Supabase live server-side in `.env`. The chat endpoint is open in this MVP.
- **No multi-turn memory.** Each `POST /chat` is independent; the UI keeps history visually but does not replay it to the agent.
- **No streaming.** Responses are plain JSON, returned after the agent finishes its loop.
- **No web search.** Tavily is intentionally not wired up; the three tools below are sufficient.
- **No frontend tests.** Manual smoke test in the browser.
- **No deployment / Dockerfiles** in this spec — local dev only.

## 3. Architecture

```
┌─────────────────────────────┐
│ React UI (Vite + Tailwind)  │  Single chat page, Claude palette
│  POST /chat {message}       │
└──────────────┬──────────────┘
               │ JSON over HTTP
┌──────────────▼──────────────┐
│ FastAPI (uvicorn)           │
│  /chat  /healthz            │
│  CORS: localhost:5173       │
└──────────────┬──────────────┘
               │ build agent per request
┌──────────────▼──────────────────────────────────┐
│ LangChain v1 create_agent (LangGraph runtime)   │
│ Model: gpt-4o-mini                              │
│ Max iterations: 10                              │
│ Tools:                                          │
│   ├── sql_query   → Postgres (Supabase)         │
│   ├── mongo_query → MongoDB Atlas (skynova db)  │
│   └── handbook_search → pgvector RAG            │
└──────────────┬──────────────────────────────────┘
        SQL ──┤        Mongo ──┤        Vector ──┘
              ▼                ▼                 ▼
   ┌────────────────┐  ┌────────────────┐  ┌──────────────────┐
   │ Supabase       │  │ MongoDB Atlas  │  │ Supabase pgvector│
   │ 5 tables, 103  │  │ 3 collections, │  │ documents table  │
   │ rows seeded    │  │ 87 docs seeded │  │ (created here)   │
   └────────────────┘  └────────────────┘  └──────────────────┘
```

## 4. Tech stack

| Layer | Choice |
|---|---|
| Agent framework | LangChain v1 — `create_agent` from the `langchain` package (the post-Oct-2025 prebuilt; runs on LangGraph) |
| LLM | OpenAI `gpt-4o-mini` |
| Embedding model | OpenAI `text-embedding-3-small` (1536-dim) |
| API service | FastAPI + uvicorn, Pydantic v2 for request/response models |
| Postgres driver | `psycopg[binary]` 3.x |
| Mongo driver | `pymongo` 4.x |
| Vector store | `langchain-community` `SupabaseVectorStore` against pgvector in the same Supabase project |
| Frontend | Vite + React 18 + TypeScript + Tailwind CSS |
| Testing | `pytest` + `pytest-cov` for backend (unit / integration / e2e). No frontend tests. |
| Package management | `uv` (Python), `npm` (frontend) |

## 5. Data flow (one request)

1. **UI** sends `POST /chat { "message": "..." }`.
2. **FastAPI** validates with Pydantic, builds the agent (cheap wiring), invokes `agent.invoke({"messages": [HumanMessage(text)]})`.
3. **Agent loop** (LangGraph runtime):
   - LLM picks tool(s), tools execute, results feed back, repeat.
   - Loop ends when LLM emits no more tool calls — or hits the `max_iterations=10` cap.
4. **FastAPI response:**
   ```json
   {
     "answer": "Per policy 3.5 you're due ₹2,000…",
     "tool_calls": [
       {"tool": "handbook_search", "input": "delay compensation"},
       {"tool": "sql_query", "input": "SELECT …"},
       {"tool": "mongo_query", "input": {"customer_id": 3}}
     ],
     "warnings": [],
     "elapsed_ms": 4321
   }
   ```
5. **UI** renders `answer` as the assistant bubble; renders `tool_calls` under a "Show reasoning" disclosure controlled by a header toggle.

## 6. Project layout

```
data-analysis-agent/
├── .env                              (gitignored)
├── .gitignore
├── agent_builder_nlsql/              source data, untouched
├── docs/superpowers/specs/           this spec lives here
├── backend/
│   ├── pyproject.toml
│   ├── app.py                        FastAPI: /chat, /healthz, CORS
│   ├── agent.py                      build_agent() → LangChain v1 agent
│   ├── settings.py                   pydantic-settings, fail-fast env validation
│   ├── tools/
│   │   ├── __init__.py
│   │   ├── sql_tool.py               sql_query(sql: str) -> rows
│   │   ├── mongo_tool.py             mongo_query(collection, filter, ...) -> docs
│   │   └── rag_tool.py               handbook_search(query, k=4) -> chunks
│   ├── ingest.py                     handbook → chunks → embeddings → pgvector
│   ├── migrations/
│   │   └── 001_pgvector.sql          schema for documents table + match function
│   ├── check_connectivity.py         (moved from root)
│   └── tests/
│       ├── conftest.py
│       ├── unit/
│       ├── integration/
│       └── e2e/
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── api.ts
        ├── components/
        │   ├── ChatInput.tsx
        │   ├── MessageList.tsx
        │   ├── MessageBubble.tsx
        │   ├── ToolCallsPanel.tsx
        │   └── HeaderBar.tsx
        ├── hooks/
        │   └── useChat.ts
        └── styles/
            └── index.css
```

The existing root-level `main.py` and `check_connectivity.py` move into `backend/`. Root `pyproject.toml` and `.venv/` are replaced by `backend/pyproject.toml` and `backend/.venv/`.

## 7. Backend components

### 7.1 `settings.py`
- Pydantic-settings; loads `../.env` from repo root.
- Required keys: `OPENAI_API_KEY`, `MONGODB_URI`, `MONGODB_DB`, `SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- Tunables: `MODEL_NAME` (default `gpt-4o-mini`), `EMBEDDING_MODEL` (default `text-embedding-3-small`), `MAX_ITERATIONS` (default `10`), `CORS_ORIGINS` (default `["http://localhost:5173"]`).
- Fails app startup if any required key is missing — prints the missing list.

### 7.2 `tools/sql_tool.py`
- **Signature:** `sql_query(sql: str) -> list[dict]`
- **Read-only enforcement:** regex check rejects anything that isn't `SELECT` or `WITH … SELECT`. Returns the string `"Error: only SELECT queries allowed"` so the agent can self-correct.
- **Auto-LIMIT:** if no `LIMIT` clause is present, append `LIMIT 200`.
- **Statement timeout:** 5 seconds (`SET statement_timeout = 5000`).
- **Connection pooling:** psycopg `ConnectionPool` constructed once at module load.
- **Errors:** caught and returned as `"Error: <message>"` strings (not raised), so the agent loop continues.

### 7.3 `tools/mongo_tool.py`
- **Signature:** `mongo_query(collection: Literal[...], filter: dict, projection: dict | None = None, sort: list[tuple] | None = None, limit: int = 50, aggregate: list[dict] | None = None) -> list[dict]`
- **Whitelist:** `collection` is restricted to the three seeded names — `support_tickets`, `flight_reviews`, `user_activity_logs`.
- **Aggregation mode:** if `aggregate` is provided, runs `db[coll].aggregate(pipeline)` instead of `find`. Pipeline stages restricted to a whitelist: `$match`, `$group`, `$sort`, `$limit`, `$project`. Needed for example question 5 (lowest avg ratings).
- **Limit cap:** hard ceiling of 100 regardless of what the LLM asks for.
- **No `eval` / no free-form mongo shell** — strictly typed args. JSON only.
- **Errors:** returned as `"Error: <message>"` strings.

### 7.4 `tools/rag_tool.py`
- **Signature:** `handbook_search(query: str, k: int = 4) -> list[dict]`
- Wraps `langchain_community.vectorstores.SupabaseVectorStore` against the `documents` table.
- Embeds query with `text-embedding-3-small`.
- Returns each result as `{content, section, similarity}` where `section` comes from `metadata.section`.
- The LLM's system prompt instructs it to cite section numbers in answers.

### 7.5 `agent.py`
- `build_agent()` returns a fresh agent every call (cheap — just wiring).
- Uses LangChain v1 `create_agent` with model `gpt-4o-mini`, the three tools above, and a system prompt covering:
  - Today's date is **2026-05-08** (so the LLM correctly classifies past/future flights).
  - Tool selection rules: SQL for relational/aggregate questions; Mongo for tickets/reviews/activity; handbook for policy text.
  - Always cite handbook section numbers when quoting policy.
- `max_iterations=10`. On hit, returns the last assistant message + emits `max_iterations_reached` warning.

### 7.6 `app.py`
- Routes:
  - `GET /healthz` → `{ok: true}`.
  - `POST /chat` body `{message: str}`, returns `{answer, tool_calls, warnings, elapsed_ms}`.
- CORS middleware allowing `http://localhost:5173`.
- Request ID injected per request (UUID), logged with the JSON formatter.
- Unhandled exceptions → 500 `{error: "internal_server_error", request_id}` with full traceback in server logs (never client).

### 7.7 `ingest.py`
- Standalone script: `uv run python ingest.py`.
- Reads `agent_builder_nlsql/skynova_handbook.md` (resolved relative to the repo root, i.e. `../agent_builder_nlsql/skynova_handbook.md` from inside `backend/`).
- Splits using `MarkdownHeaderTextSplitter` on `##` and `###` (so each chunk is one policy section like "3.5 Delay compensation").
- Each chunk's `metadata` carries `{source: "skynova_handbook", section: "<header text>"}`.
- Embeds with `text-embedding-3-small`.
- **Idempotent:** before insert, runs `DELETE FROM documents WHERE metadata->>'source' = 'skynova_handbook'`.
- Refuses to run if the `documents` table doesn't exist; tells the user to apply the migration.

## 8. Database schema additions

`backend/migrations/001_pgvector.sql`:

```sql
create extension if not exists vector;

create table if not exists documents (
  id          bigserial primary key,
  content     text,
  metadata    jsonb,
  embedding   vector(1536)
);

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

create index if not exists documents_embedding_idx
  on documents
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

alter table documents enable row level security;
-- no policies = deny-by-default for anon/authenticated; postgres role unaffected
```

Applied once via Supabase SQL editor or `psql "$SUPABASE_DB_URL" -f backend/migrations/001_pgvector.sql`.

## 9. Frontend components

### 9.1 Color palette (Claude.ai light mode)

| Token | Hex |
|---|---|
| `bg` (page) | `#faf9f5` |
| `surface` (assistant bubble) | `#ffffff` |
| `surface-muted` (user bubble) | `#f0eee6` |
| `accent` (send, links) | `#d97757` |
| `text` | `#2d2a26` |
| `text-muted` | `#6b6660` |
| `border` | `#e5e1d8` |

These are added as CSS custom properties on `:root` in `styles/index.css` and exposed to Tailwind via `theme.extend.colors` in `tailwind.config.ts`.

### 9.2 Layout
- Full-height single page. Centered column `max-w-3xl mx-auto`.
- Header (sticky top): "SkyNova Agent" + tool-calls toggle switch.
- Message list: scroll-sticky, auto-scrolls to bottom on new message.
- Input: pinned bottom; textarea + send button; `Enter` sends, `Shift+Enter` newline.

### 9.3 Components
- `ChatInput.tsx` — controlled textarea, disables send while a request is in flight.
- `MessageList.tsx` — renders messages from `useChat`'s state.
- `MessageBubble.tsx` — distinguishes `user` vs `assistant`; assistant text rendered as Markdown via `react-markdown` so policy blockquotes look correct.
- `ToolCallsPanel.tsx` — collapsed disclosure under each assistant message; shows tool calls as `{tool, input → result-snippet}` rows in monospace.
- `HeaderBar.tsx` — title + toggle. Toggle state persists to `localStorage` (`skynova.showToolCalls`).

### 9.4 Behavior
- Empty state: four suggestion chips (the four example questions from the brief). Clicking a chip pre-fills the input but does not auto-send.
- Loading state: animated three-dot indicator in an assistant-shaped placeholder bubble.
- Error inline callout (red, with Retry button) for network/4xx/5xx failures.
- `max_iterations_reached` warning renders as an amber pill above the answer ("Reasoning was cut short").

### 9.5 State
- Plain `useState` inside `useChat`. No Redux / Zustand.
- App state = `{messages: Message[], showToolCalls: boolean, pending: boolean, error: string | null}`.
- Page refresh wipes chat — single-turn / no-memory by design.

## 10. Error handling

### 10.1 Backend

| Where | Failure | Response |
|---|---|---|
| `/chat` request body | Missing/empty `message` | 422 (FastAPI/Pydantic) |
| Agent loop | LLM emits malformed tool call | LangChain retries once internally; if still bad, loop ends, returns partial answer with warning |
| Agent loop | Hits `max_iterations=10` | 200 with `warnings: ["max_iterations_reached"]`, partial answer |
| `sql_query` | Non-SELECT statement | Tool returns error string; agent self-corrects |
| `sql_query` | Postgres timeout / connection error | Tool returns error string; tracebacks logged server-side |
| `mongo_query` | Invalid collection / disallowed pipeline stage | Tool returns error string |
| `rag_tool` | OpenAI embedding API down | 503 to client |
| `app.py` | Unhandled exception | 500 with `{error, request_id}`; full traceback in logs only |
| App startup | Required env var missing | App refuses to start, lists missing keys |

### 10.2 Frontend

| Trigger | Behavior |
|---|---|
| `fetch` rejects (network) | Inline red callout + Retry |
| 4xx | Inline error using server's `error` field |
| 5xx | Inline error: "Something went wrong on our side" + `request_id` for support + Retry |
| `warnings` non-empty | Render answer + amber pill above ("Reasoning was cut short") |

### 10.3 Logging
- Backend uses Python `logging` with a JSON formatter.
- Per `/chat`: log `{request_id, message_preview, tool_calls, elapsed_ms, status}`.
- Never log API keys or full PII from DB results.

## 11. Testing strategy

Three layers, all backend. No frontend tests.

```
backend/tests/
├── conftest.py                    fixtures: env, db pools, fake_llm, FastAPI client
├── unit/                          fast, no network, no DB
│   ├── test_settings.py
│   ├── test_sql_tool_unit.py
│   ├── test_mongo_tool_unit.py
│   ├── test_rag_tool_unit.py
│   └── test_agent_unit.py
├── integration/                   real DBs, mocked or no LLM
│   ├── test_sql_tool_integration.py
│   ├── test_mongo_tool_integration.py
│   ├── test_rag_tool_integration.py
│   ├── test_ingest.py             idempotency: run twice, assert no duplicate rows
│   └── test_chat_api_integration.py
└── e2e/                           full stack, real LLM, real DBs
    ├── test_brief_q1_compensation.py
    ├── test_brief_q2_cancellation.py
    ├── test_brief_q3_loyalty.py
    ├── test_brief_q4_assistance.py
    └── test_brief_q5_ratings.py
```

| Layer | Speed | DB | LLM | Trigger |
|---|---|---|---|---|
| unit | <1s total | mocked | LangChain fake chat model (concrete class chosen at implementation time — `FakeListChatModel` / `GenericFakeChatModel`) | every `pytest` invocation |
| integration | ~5s | **real** | mocked or none | every `pytest` invocation |
| e2e | ~30-60s | **real** | **real** (`gpt-4o-mini`) | only when `RUN_E2E=1` |

Each E2E test asserts three things, not just "did we get an answer":
1. The expected tools fired in `tool_calls`.
2. The answer contains expected substrings (policy section number, flight number, ticket id).
3. `warnings` is empty.

Coverage target: ≥85% line coverage on `tools/` and `app.py` from unit + integration combined; reported via `pytest-cov`.

Run commands:
```bash
cd backend
uv run pytest tests/unit                           # ~1s
uv run pytest tests/unit tests/integration         # ~6s, default fast loop
RUN_E2E=1 uv run pytest                            # full suite, ~1min
RUN_E2E=1 uv run pytest --cov=. --cov-report=term  # with coverage
```

## 12. Security notes (from Supabase skill checklist)

- `documents` table has RLS enabled, no policies — anon/authenticated roles cannot read it. The agent connects as `postgres` (full access via `SUPABASE_DB_URL`).
- The `service_role` key is **not** stored in `.env`; we use only the legacy anon JWT and the new publishable key, neither of which can bypass RLS. Backend operations go through the `postgres` Postgres role directly via `SUPABASE_DB_URL`, not through PostgREST.
- `.env` is gitignored. Live credentials (Mongo password, Supabase DB password) currently sit in a tracked-eligible-but-now-ignored file. Rotation is recommended once the demo wraps; not blocking for this build.
- SQL tool is read-only by regex (`SELECT` / `WITH … SELECT` only). Mongo tool args are strictly typed; aggregation stages are whitelisted.

## 13. Out of scope for this spec

The following are deliberately deferred and would each be their own follow-up spec:

- Authentication (Supabase Auth, JWT, etc.).
- Multi-turn conversation memory + LangGraph checkpointer.
- Token streaming + SSE/WebSocket transport + tool-event surfacing in the UI.
- Adding a Tavily web-search 4th tool.
- Frontend component tests.
- Production deployment (Docker, hosting, observability).
- Rate limiting / per-user quotas (would be needed if auth were added).

## 14. Open assumptions / risks

- **Mongo direct connection from local machine.** Atlas IP allowlist must include the dev machine. If the connectivity test passes, this is already true.
- **Supabase direct Postgres connection.** Currently using `db.<ref>.supabase.co:5432`. If IPv6-only constraints surface in future environments (e.g., CI), switch `SUPABASE_DB_URL` to the Session Pooler form.
- **Handbook quality.** RAG quality depends on the Markdown header structure of `skynova_handbook.md`. Ingest may need a fallback `RecursiveCharacterTextSplitter` if any section ends up larger than the embedding context window — unlikely at 15 KB total, but covered as a fallback in `ingest.py`.
- **Tool-selection accuracy with `gpt-4o-mini`.** If the E2E tests show wrong tool selection on the brief's five questions, swap to `gpt-4o` via the `MODEL_NAME` env var — single-line change, no code edits.
