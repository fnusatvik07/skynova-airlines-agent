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
