import os
import sqlite3
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parent / "lightwatch.db"
DB_PATH = Path(os.environ.get("LIGHTWATCH_DB_PATH", str(DEFAULT_DB)))


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def initialize():
    conn = connect()
    try:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS reports (
                id TEXT PRIMARY KEY,
                asset TEXT NOT NULL,
                zone TEXT NOT NULL,
                fault TEXT NOT NULL,
                details TEXT NOT NULL,
                priority TEXT NOT NULL,
                createdAt TEXT NOT NULL,
                targetDeadline TEXT NOT NULL,
                status TEXT NOT NULL
                    CHECK(status IN ('open', 'resolved')),
                resolvedAt TEXT
            );

            CREATE UNIQUE INDEX IF NOT EXISTS
                unique_open_asset
            ON reports(asset COLLATE NOCASE)
            WHERE status = 'open';
        """)
        conn.commit()
    finally:
        conn.close()


def list_records():
    conn = connect()
    try:
        rows = conn.execute("""
            SELECT id, asset, zone, fault, details, priority,
                   createdAt, targetDeadline, status, resolvedAt
            FROM reports
            ORDER BY createdAt DESC, id ASC
        """).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def create_record(record):
    fields = (
        "id", "asset", "zone", "fault", "details",
        "priority", "createdAt", "targetDeadline",
        "status", "resolvedAt"
    )

    conn = connect()
    try:
        conn.execute("""
            INSERT INTO reports (
                id, asset, zone, fault, details, priority,
                createdAt, targetDeadline, status, resolvedAt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, tuple(record.get(field) for field in fields))
        conn.commit()
        return dict(record)
    finally:
        conn.close()


def resolve_record(record_id, resolved_at):
    conn = connect()
    try:
        cursor = conn.execute("""
            UPDATE reports
            SET status = 'resolved', resolvedAt = ?
            WHERE id = ? AND status = 'open'
        """, (resolved_at, record_id))
        conn.commit()

        if cursor.rowcount == 0:
            return None

        row = conn.execute("""
            SELECT id, asset, zone, fault, details, priority,
                   createdAt, targetDeadline, status, resolvedAt
            FROM reports
            WHERE id = ?
        """, (record_id,)).fetchone()

        return dict(row) if row else None
    finally:
        conn.close()


def import_records(records):
    fields = (
        "id", "asset", "zone", "fault", "details",
        "priority", "createdAt", "targetDeadline",
        "status", "resolvedAt"
    )

    conn = connect()
    try:
        conn.execute("BEGIN IMMEDIATE")

        for record in records:
            conn.execute("""
                INSERT INTO reports (
                    id, asset, zone, fault, details,
                    priority, createdAt, targetDeadline,
                    status, resolvedAt
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, tuple(record.get(field) for field in fields))

        conn.commit()
        return len(records)

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
