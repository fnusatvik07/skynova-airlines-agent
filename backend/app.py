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
