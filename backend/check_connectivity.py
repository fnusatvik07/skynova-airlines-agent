"""Smoke test for Mongo + Supabase connectivity.

Reads credentials from .env, attempts a basic ping + listing on each
store, and prints a per-store PASS/FAIL summary.
"""
from __future__ import annotations
import os
import sys
import traceback

from dotenv import load_dotenv

load_dotenv()


def check_mongodb() -> bool:
    print("\n[MongoDB]")
    uri = os.environ.get("MONGODB_URI")
    db_name = os.environ.get("MONGODB_DB", "skynova")
    if not uri:
        print("  FAIL: MONGODB_URI not set")
        return False

    try:
        from pymongo import MongoClient
        client = MongoClient(uri, serverSelectionTimeoutMS=8000)
        info = client.server_info()
        print(f"  connected: server v{info.get('version')}")

        dbs = client.list_database_names()
        print(f"  databases: {dbs}")

        db = client[db_name]
        collections = db.list_collection_names()
        print(f"  db '{db_name}' collections: {collections or '(empty / not loaded yet)'}")
        for coll in ("support_tickets", "flight_reviews", "user_activity_logs"):
            if coll in collections:
                print(f"    - {coll}: {db[coll].count_documents({})} docs")
        return True
    except Exception:
        print("  FAIL:")
        traceback.print_exc()
        return False


def check_supabase() -> bool:
    print("\n[Supabase / Postgres]")
    url = os.environ.get("SUPABASE_DB_URL")
    if not url:
        print("  FAIL: SUPABASE_DB_URL not set")
        return False

    try:
        import psycopg
        with psycopg.connect(url, connect_timeout=10) as conn:
            with conn.cursor() as cur:
                cur.execute("select version();")
                version = cur.fetchone()[0]
                print(f"  connected: {version.split(',')[0]}")

                cur.execute(
                    "select table_name from information_schema.tables "
                    "where table_schema = 'public' order by table_name;"
                )
                tables = [row[0] for row in cur.fetchall()]
                print(f"  public tables: {tables or '(empty / not loaded yet)'}")
                for t in ("customers", "airports", "aircraft", "flights", "bookings"):
                    if t in tables:
                        cur.execute(f"select count(*) from {t};")
                        print(f"    - {t}: {cur.fetchone()[0]} rows")
        return True
    except Exception:
        print("  FAIL:")
        traceback.print_exc()
        print(
            "\n  HINT: if this was a network/IPv6 error, switch SUPABASE_DB_URL to the"
            " Session Pooler form:\n"
            "    postgresql://postgres.<project-ref>:<password>"
            "@aws-0-<region>.pooler.supabase.com:5432/postgres"
        )
        return False


def main() -> int:
    mongo_ok = check_mongodb()
    pg_ok = check_supabase()

    print("\n=== Summary ===")
    print(f"  MongoDB : {'PASS' if mongo_ok else 'FAIL'}")
    print(f"  Supabase: {'PASS' if pg_ok else 'FAIL'}")
    return 0 if (mongo_ok and pg_ok) else 1


if __name__ == "__main__":
    sys.exit(main())
