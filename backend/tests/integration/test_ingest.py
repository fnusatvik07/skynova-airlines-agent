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
