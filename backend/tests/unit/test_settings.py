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
