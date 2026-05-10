# SkyNova Airlines Agent

> A ReAct AI agent for passenger-service operations — built on **LangChain v1**, **FastAPI**, and **React**. Pulls from SQL, NoSQL, and a vector handbook to answer questions across the airline, with the receipts to back up every reply.

---

## Demo

### Landing

![SkyNova landing page](docs/images/landing.png)

### Conversation

![SkyNova chat in progress](docs/images/chat.png)

---

## Architecture

![SkyNova architecture diagram](docs/architecture.svg)

The diagram source is editable in [draw.io](https://app.diagrams.net/) — open `docs/architecture.drawio` directly in the desktop or web app.

**Request flow.** Browser → React UI → FastAPI → a freshly-built LangChain v1 ReAct agent (gpt-4o-mini) → one or more of three tools → live data store. The agent never connects to the data stores directly; every read goes through a typed, validated tool.

**Three tools.**
- **`sql_query`** — read-only SELECT against Supabase Postgres. Regex-gated (rejects DELETE/INSERT/UPDATE/DROP/etc. and multi-statements), auto-injects `LIMIT 200`, runs with a 5-second `statement_timeout`. Errors come back as `"Error: …"` strings so the agent can self-correct without the request crashing.
- **`mongo_query`** — typed args against MongoDB Atlas. Collection whitelist, hard `limit` cap of 100, aggregation pipelines limited to `$match / $group / $sort / $limit / $project`, with a recursive walker that rejects server-side-JS keys (`$accumulator`, `$function`, `$where`) anywhere in the tree.
- **`handbook_search`** — vector RAG over Supabase pgvector. Embeds the query with `text-embedding-3-small` and calls a `match_documents` cosine-similarity RPC. Returns top-k chunks with their section labels.

**No streaming, no multi-turn memory, no auth.** Single-turn `POST /chat` returns `{answer, tool_calls, warnings, elapsed_ms}` once the agent loop terminates (or hits the 10-iteration cap, in which case the answer comes back with a `max_iterations_reached` warning instead of a 500).

---

## Tech stack

| | |
|---|---|
| **Backend** | Python 3.11 · FastAPI · LangChain v1 (`create_agent`) · LangGraph runtime · psycopg3 · pymongo · pydantic-settings |
| **Frontend** | Vite · React 19 · TypeScript · Tailwind v4 · react-markdown · lucide-react |
| **Models** | OpenAI `gpt-4o-mini` (chat) · `text-embedding-3-small` (RAG) |
| **Data** | Supabase Postgres (5 seed tables, ~103 rows) · MongoDB Atlas (3 seed collections, 87 docs) · pgvector `documents` table (31 handbook chunks) |
| **Tests** | pytest · pytest-cov · LangChain `GenericFakeChatModel` for unit-level mocking |

---

## Quickstart

### 1. Clone

```bash
git clone https://github.com/fnusatvik07/skynova-airlines-agent.git
cd skynova-airlines-agent
```

### 2. Configure `.env`

Create a `.env` file at the repo root:

```bash
OPENAI_API_KEY=sk-...

# MongoDB Atlas (or local mongo)
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?appName=skynova
MONGODB_DB=skynova

# Supabase
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_DB_URL=postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres
```

`.env` is gitignored — never commit it. The backend validates required keys at startup and prints the missing list if anything is absent.

### 3. Set up the databases (one-time)

```bash
# Postgres — seed the 5 operational tables and apply the pgvector migration
psql "$SUPABASE_DB_URL" -f data/supabase_seed.sql
psql "$SUPABASE_DB_URL" -f backend/migrations/001_pgvector.sql

# MongoDB — load the support_tickets / flight_reviews / user_activity_logs collections
cd backend && uv sync && uv run python ../data/load_mongodb.py
```

### 4. Embed the handbook

```bash
cd backend && uv run python ingest.py
# → "Ingested 31 chunks into documents table."
```

This is idempotent — re-runnable after handbook edits.

### 5. Smoke-test connectivity

```bash
cd backend && uv run python check_connectivity.py
# → MongoDB: PASS · Supabase: PASS
```

---

## Run

Two terminals.

### Backend

```bash
cd backend
uv run uvicorn app:app --reload --port 8000
```

- `GET /healthz` → `{"ok": true}`
- `POST /chat` body `{"message": "..."}` → `{answer, tool_calls, warnings, elapsed_ms}`

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

The Vite dev server runs on `:5173` (already in the FastAPI CORS allowlist). The frontend reads `VITE_API_BASE` if set; default is `http://localhost:8000`.

### Try it

Open [http://localhost:5173](http://localhost:5173). Click any suggestion chip on the landing page — the chat opens with the question pre-filled. Hit Send. Expand the **Trace** panel under the answer to see exactly which tools fired and what they returned.

The four built-in suggestions exercise different tool combinations (RAG-only, SQL-only, Mongo-aggregation, all three together).

---

## Tests

Three layers — pick the depth you want.

```bash
cd backend
uv run pytest tests/unit                           # ~1s, no DB, no LLM
uv run pytest tests/unit tests/integration         # ~6s, live DB, mocked LLM
RUN_E2E=1 uv run pytest                            # ~45s, live DB + live OpenAI
RUN_E2E=1 uv run pytest --cov=. --cov-report=term  # with coverage report
```

| Layer | Speed | DB | LLM | When |
|---|---|---|---|---|
| **unit** | <1 s | mocked | LangChain fake chat | every run |
| **integration** | ~6 s | live | mocked / none | every run |
| **e2e** | ~25-45 s | live | live `gpt-4o-mini` | only with `RUN_E2E=1` |

E2E tests cover the **five worked questions** from the design brief — compensation, cancellation, loyalty, special-assistance, and ratings-aggregation. Each asserts the *expected* tools fired (not just that an answer came back) so a regression in tool routing fails the test.

### Last reported coverage (unit + integration)

| File | Statements | Missed | Cover |
|---|---|---|---|
| `tools/sql_tool.py` | 50 | 6 | **88 %** |
| `tools/mongo_tool.py` | 65 | 6 | **91 %** |
| `tools/rag_tool.py` | 26 | 3 | **88 %** |
| `app.py` | 92 | 8 | **91 %** |

---

## Project structure

```
skynova-airlines-agent/
├── README.md
├── .env                          (gitignored — your local secrets)
├── data/                         seed data + loaders, vendored
│   ├── skynova_handbook.md       handbook (RAG source)
│   ├── supabase_seed.sql         5 ops tables + 103 rows
│   ├── mongodb_seed.json         3 support collections + 87 docs
│   └── load_mongodb.py           one-shot mongo loader
├── docs/
│   ├── architecture.svg          rendered diagram (embedded in README)
│   ├── architecture.drawio       editable source — open in draw.io
│   ├── dataset-schema.md         table-by-table column reference
│   └── superpowers/              spec + implementation plan
├── backend/
│   ├── app.py                    FastAPI service
│   ├── agent.py                  LangChain v1 build_agent()
│   ├── settings.py               pydantic-settings, fail-fast env validation
│   ├── ingest.py                 handbook → chunks → embeddings → pgvector
│   ├── check_connectivity.py     CLI smoke test
│   ├── tools/
│   │   ├── sql_tool.py
│   │   ├── mongo_tool.py
│   │   └── rag_tool.py
│   ├── migrations/
│   │   └── 001_pgvector.sql
│   └── tests/
│       ├── unit/
│       ├── integration/
│       └── e2e/
└── frontend/
    ├── src/
    │   ├── App.tsx               landing ↔ chat router
    │   ├── api.ts                postChat()
    │   ├── hooks/useChat.ts      send + retry
    │   ├── pages/
    │   │   ├── Landing.tsx
    │   │   └── Chat.tsx
    │   └── components/           Hero, BoardingPass, Sidebar, ChatTopBar,
    │                             ChatComposer, ChatMessage, ToolTrace, …
    ├── tailwind.config.js
    └── package.json
```

---

## API

### `GET /healthz`

```json
{ "ok": true }
```

### `POST /chat`

**Request**

```json
{ "message": "How many Platinum customers do we have?" }
```

**Response**

```json
{
  "answer": "There are 4 Platinum customers.",
  "tool_calls": [
    {
      "tool": "sql_query",
      "input": { "sql": "SELECT COUNT(*) AS n FROM customers WHERE loyalty_tier = 'Platinum'" },
      "output_preview": "[{\"n\": 4}]"
    }
  ],
  "warnings": [],
  "elapsed_ms": 1842
}
```

**Failure modes**

- `422` — empty / missing `message`
- `500` — unhandled exception. Body includes a `request_id` for log correlation; full traceback stays server-side.
- `200` with `warnings: ["max_iterations_reached"]` — the agent ran out of reasoning steps. The `answer` field carries a graceful fallback message rather than a partial transcript.

---

## Security notes

- **SQL is read-only at the regex layer.** Even if the LLM tries to `DELETE`, the tool refuses before reaching Postgres. Defense in depth: the `documents` table also has RLS enabled with no policies, and the agent connects via the `postgres` role over a server-side connection — never through PostgREST as `anon`.
- **Mongo aggregation is whitelisted.** `$lookup`, `$out`, `$merge`, `$accumulator`, `$function`, and `$where` are all blocked recursively.
- **Service-role keys are intentionally absent.** Only the legacy `anon` JWT and the modern publishable key are referenced by `.env`. Backend writes go directly through the Postgres role for the migration step; runtime only reads.
- **`.env` is gitignored**, along with `node_modules/`, `.venv/`, `.coverage`, and the `agent_builder_nlsql/` reference checkout.

---

## Roadmap

Out of scope for this build, deliberately:

- Multi-turn memory + LangGraph checkpointer
- Token streaming + SSE/WebSocket transport + live tool-event surfacing
- Authentication (Supabase Auth, JWT, …)
- Tavily / web-search 4th tool
- Frontend component tests
- Docker / hosted deployment

Each of these is a tractable add-on on top of the current architecture.

---

## License

MIT
