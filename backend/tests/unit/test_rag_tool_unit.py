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
