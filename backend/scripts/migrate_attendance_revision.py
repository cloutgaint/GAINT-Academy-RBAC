"""Explicit, idempotent migration for existing SQLite/PostgreSQL databases.
Run against a backed-up local database before starting the updated API.
"""
from sqlalchemy import inspect, text
from app.database import engine

def migrate(connection):
    columns = {column["name"] for column in inspect(connection).get_columns("attendance_entries")}
    if "revision" not in columns:
        connection.execute(text("ALTER TABLE attendance_entries ADD COLUMN revision INTEGER NOT NULL DEFAULT 1"))

if __name__ == "__main__":
    with engine.begin() as connection:
        migrate(connection)
