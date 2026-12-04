#!/usr/bin/env python3
"""Create and restore-test a SQLite or PostgreSQL database backup."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import sqlite3
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def sqlite_snapshot(connection: sqlite3.Connection) -> dict:
    integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
    if integrity != "ok":
        raise RuntimeError(f"SQLite integrity check failed: {integrity}")
    schema = connection.execute(
        "SELECT type, name, COALESCE(sql, '') FROM sqlite_master "
        "WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name"
    ).fetchall()
    tables = [name for kind, name, _ in schema if kind == "table"]
    counts = {}
    for table in tables:
        quoted = table.replace('"', '""')
        counts[table] = connection.execute(
            f'SELECT COUNT(*) FROM "{quoted}"'
        ).fetchone()[0]
    return {"integrity": integrity, "schema": schema, "row_counts": counts}


def sqlite_path(database_url: str, project_root: Path) -> Path:
    raw = database_url.removeprefix("sqlite:///")
    if raw.startswith("/"):
        return Path(raw).resolve()
    return (project_root / "backend" / raw.removeprefix("./")).resolve()


def backup_sqlite(database_url: str, output_dir: Path, project_root: Path) -> dict:
    source_path = sqlite_path(database_url, project_root)
    if not source_path.is_file():
        raise FileNotFoundError(f"SQLite database not found: {source_path}")

    backup_path = output_dir / "database.sqlite3"
    source = sqlite3.connect(f"file:{source_path}?mode=ro", uri=True)
    destination = sqlite3.connect(backup_path)
    try:
        source_snapshot = sqlite_snapshot(source)
        source.backup(destination)
        destination.commit()
        backup_snapshot = sqlite_snapshot(destination)
    finally:
        destination.close()
        source.close()

    with tempfile.TemporaryDirectory(prefix="gaint-restore-") as temp_dir:
        restored_path = Path(temp_dir) / "restored.sqlite3"
        shutil.copy2(backup_path, restored_path)
        restored = sqlite3.connect(restored_path)
        try:
            restored_snapshot = sqlite_snapshot(restored)
        finally:
            restored.close()

    if source_snapshot != backup_snapshot or backup_snapshot != restored_snapshot:
        raise RuntimeError("SQLite restore verification did not match the source snapshot")

    return {
        "engine": "sqlite",
        "source": str(source_path),
        "backup_file": backup_path.name,
        "sha256": sha256(backup_path),
        "restore_test": "passed",
        "integrity": restored_snapshot["integrity"],
        "table_count": len(restored_snapshot["row_counts"]),
        "row_counts": restored_snapshot["row_counts"],
    }


def postgres_url(database_url: str) -> str:
    return database_url.replace("postgresql+psycopg2://", "postgresql://", 1)


def with_database(database_url: str, database: str) -> str:
    parts = urlsplit(postgres_url(database_url))
    return urlunsplit((parts.scheme, parts.netloc, f"/{database}", parts.query, ""))


def require_commands(*commands: str) -> None:
    missing = [command for command in commands if shutil.which(command) is None]
    if missing:
        raise RuntimeError(f"Missing PostgreSQL backup tools: {', '.join(missing)}")


def run(command: list[str], *, capture: bool = False) -> str:
    result = subprocess.run(
        command,
        check=True,
        text=True,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    return result.stdout.strip() if capture else ""


def backup_postgres(database_url: str, output_dir: Path) -> dict:
    require_commands("pg_dump", "pg_restore", "createdb", "dropdb", "psql")
    database_url = postgres_url(database_url)
    parts = urlsplit(database_url)
    source_database = parts.path.lstrip("/")
    if not source_database:
        raise RuntimeError("PostgreSQL DATABASE_URL has no database name")

    backup_path = output_dir / "database.dump"
    run(["pg_dump", "--format=custom", "--file", str(backup_path), database_url])
    run(["pg_restore", "--list", str(backup_path)])

    restore_database = (
        f"gaint_restore_test_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{os.getpid()}"
    )
    maintenance_url = with_database(database_url, "postgres")
    restore_url = with_database(database_url, restore_database)
    created = False
    try:
        run(["createdb", f"--maintenance-db={maintenance_url}", restore_database])
        created = True
        run([
            "pg_restore", "--exit-on-error", "--no-owner", "--no-privileges",
            "--dbname", restore_url, str(backup_path),
        ])
        table_count = int(run([
            "psql", restore_url, "--no-align", "--tuples-only", "--command",
            "SELECT COUNT(*) FROM information_schema.tables "
            "WHERE table_schema='public' AND table_type='BASE TABLE';",
        ], capture=True))
    finally:
        if created:
            run(["dropdb", "--if-exists", f"--maintenance-db={maintenance_url}", restore_database])

    return {
        "engine": "postgresql",
        "source_database": source_database,
        "backup_file": backup_path.name,
        "sha256": sha256(backup_path),
        "restore_test": "passed",
        "table_count": table_count,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--project-root", required=True, type=Path)
    parser.add_argument(
        "--database-url",
        default=os.environ.get("DATABASE_URL", "sqlite:///./gaint_academy.db"),
    )
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    if args.database_url.startswith("sqlite:///"):
        result = backup_sqlite(args.database_url, args.output_dir, args.project_root)
    elif args.database_url.startswith(("postgresql://", "postgresql+psycopg2://")):
        result = backup_postgres(args.database_url, args.output_dir)
    else:
        raise RuntimeError("Only SQLite and PostgreSQL DATABASE_URL values are supported")

    result["created_at"] = datetime.now(timezone.utc).isoformat()
    report_path = args.output_dir / "database-backup.json"
    report_path.write_text(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
