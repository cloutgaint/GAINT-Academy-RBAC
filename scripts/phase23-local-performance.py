"""Disposable local API/database baseline and content-verified restore.

This measures in-process test traffic, not production capacity. PostgreSQL mode
requires an empty, dedicated loopback test database; no deployed server is used.
Run with the pinned backend dependencies installed under Python 3.12.
"""
from concurrent.futures import ThreadPoolExecutor
import argparse
import importlib.util
import json
import os
from pathlib import Path
import secrets
import sys
import tempfile
from time import perf_counter


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--postgres", action="store_true", help="Use an empty dedicated local ACADEMY_TEST_POSTGRES database")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root / "backend"))
    with tempfile.TemporaryDirectory(prefix="gaint-performance-") as directory:
        source = Path(directory) / "baseline.db"
        database_url = "sqlite:///" + source.as_posix()
        if args.postgres:
            from sqlalchemy import create_engine, text
            from sqlalchemy.engine import make_url
            database_url = os.environ["ACADEMY_TEST_POSTGRES"]
            url = make_url(database_url)
            if url.get_backend_name() != "postgresql" or url.host not in {"127.0.0.1", "localhost"} or not (url.database or "").startswith("gaint_test_"):
                raise RuntimeError("Only dedicated local gaint_test_ PostgreSQL databases are allowed")
            probe = create_engine(database_url)
            try:
                with probe.connect() as connection:
                    if connection.execute(text("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public'")).scalar():
                        raise RuntimeError("PostgreSQL performance baseline requires an empty public schema")
            finally:
                probe.dispose()
        os.environ.update(DATABASE_URL=database_url,
                          SECRET_KEY=secrets.token_hex(32), ENABLE_DEMO_SEED="true",
                          AUTH_TEST_MODE="true")
        from fastapi.testclient import TestClient
        from sqlalchemy import text
        from app.main import app
        from app.database import SessionLocal, engine
        from app.models import Record
        from app.seed import DEMO_USERS, DEMO_PASSWORD

        try:
            with SessionLocal() as db:
                db.add_all(Record(tenant_id=1 + i % (100 if args.postgres else 3), campus_id=1, module="Baseline",
                                  name=f"Synthetic record {i}", code=str(i)) for i in range(10000))
                db.commit()
            with engine.connect() as connection:
                sql = "SELECT id FROM records WHERE tenant_id=:tenant AND module=:module LIMIT 100"
                if args.postgres:
                    connection.execute(text("ANALYZE records"))
                    plans = connection.execute(text("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + sql),
                                               {"tenant": 2, "module": "Baseline"}).scalar()
                else:
                    plans = [list(row) for row in connection.execute(text("EXPLAIN QUERY PLAN " + sql),
                                                                     {"tenant": 2, "module": "Baseline"})]
                query_times = []
                for _ in range(100):
                    started = perf_counter()
                    rows = connection.execute(text(sql), {"tenant": 2, "module": "Baseline"}).all()
                    query_times.append((perf_counter() - started) * 1000)
                    assert len(rows) == 100
                assert any("INDEX" in str(row).upper() for row in plans), plans
            with TestClient(app) as client:
                tokens = []
                for email, _, role in DEMO_USERS:
                    response = client.post("/api/v1/auth/login", json={"email": email, "password": DEMO_PASSWORD})
                    assert response.status_code == 200, response.text
                    tokens.append((role, {"Authorization": "Bearer " + response.json()["access_token"]}))

                def request(index):
                    role, headers = tokens[index % len(tokens)]
                    started = perf_counter()
                    response = client.get("/api/v1/auth/me", headers=headers)
                    elapsed = (perf_counter() - started) * 1000
                    assert response.status_code == 200, response.text
                    assert response.json()["role"] == role
                    assert response.json()["tenant_id"] == 1
                    return elapsed

                started = perf_counter()
                with ThreadPoolExecutor(max_workers=8) as pool:
                    latencies = list(pool.map(request, range(400)))
                elapsed = perf_counter() - started
        finally:
            engine.dispose()

        spec = importlib.util.spec_from_file_location("backup", root / "scripts/phase00-database-backup.py")
        backup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backup)
        destination = Path(directory) / "restore-evidence"
        destination.mkdir()
        restored = (backup.backup_postgres(database_url, destination) if args.postgres
                    else backup.backup_sqlite(database_url, destination, root))

        def metrics(values):
            values = sorted(values)
            return {"p50_ms": round(values[len(values) // 2], 3),
                    "p95_ms": round(values[int(len(values) * .95) - 1], 3),
                    "max_ms": round(max(values), 3)}

        report = {"scope": "local in-process TestClient and disposable " + ("PostgreSQL" if args.postgres else "SQLite") + "; synthetic data",
                  "production_acceptance": "pending representative workload and agreed SLOs",
                  "api": {"requests": len(latencies), "concurrency": 8, "roles": 8,
                          "assertion_failures": 0, "requests_per_second": round(len(latencies) / elapsed, 2),
                          **metrics(latencies)},
                  "database": {"synthetic_records": 10000, "queries": len(query_times),
                               "query_plan": plans, **metrics(query_times)},
                  "restore": {key: restored[key] for key in
                              ("engine", "restore_test", "integrity", "table_count", "row_counts", "content_sha256", "schema_verified") if key in restored}}
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"api": report["api"], "database": report["database"],
                          "restore": restored["restore_test"]}))


if __name__ == "__main__":
    main()
