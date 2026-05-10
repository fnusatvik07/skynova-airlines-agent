"""FastAPI service exposing the SkyNova ReAct agent."""
from __future__ import annotations
import json
import logging
import time
import uuid
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langchain_core.messages import HumanMessage
from langgraph.errors import GraphRecursionError
from pydantic import BaseModel, Field

from agent import build_agent
from settings import get_settings


class _JsonLogFormatter(logging.Formatter):
    """Emits one valid JSON object per log record, NDJSON-friendly."""
    _RESERVED = {
        "args", "asctime", "created", "exc_info", "exc_text", "filename",
        "funcName", "levelname", "levelno", "lineno", "message", "module",
        "msecs", "msg", "name", "pathname", "process", "processName",
        "relativeCreated", "stack_info", "thread", "threadName", "taskName",
    }

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": self.formatTime(record, datefmt="%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        # Pick up anything passed via `extra={...}` on the log call.
        for k, v in record.__dict__.items():
            if k not in self._RESERVED and not k.startswith("_"):
                payload[k] = v
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


_handler = logging.StreamHandler()
_handler.setFormatter(_JsonLogFormatter())
logging.basicConfig(level=logging.INFO, handlers=[_handler], force=True)
logger = logging.getLogger(__name__)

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

    warnings: list[str] = []
    try:
        agent = build_agent()
        result = agent.invoke(
            {"messages": [HumanMessage(content=req.message)]},
            {"recursion_limit": s.max_iterations * 2},
        )
    except GraphRecursionError:
        logger.warning("agent hit recursion_limit", extra={"request_id": request_id})
        return ChatResponse(
            answer=(
                "I couldn't reach a final answer within the allowed reasoning "
                "steps. Try a simpler question or break it into parts."
            ),
            tool_calls=[],
            warnings=["max_iterations_reached"],
            elapsed_ms=int((time.perf_counter() - start) * 1000),
        )
    except Exception:
        logger.exception("chat handler failed", extra={"request_id": request_id})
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

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    tool_calls = _extract_tool_calls(messages)

    logger.info(
        "chat handled",
        extra={
            "request_id": request_id,
            "message_preview": req.message[:80],
            "tool_count": len(tool_calls),
            "elapsed_ms": elapsed_ms,
        },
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
