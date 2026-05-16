"""SQLite storage for synced Garmin metrics and coach chat history."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator

from .config import settings

_SCHEMA = """
CREATE TABLE IF NOT EXISTS daily_metrics (
    date TEXT PRIMARY KEY,
    steps INTEGER,
    calories INTEGER,
    resting_hr INTEGER,
    min_hr INTEGER,
    max_hr INTEGER,
    avg_stress INTEGER,
    max_stress INTEGER,
    body_battery_high INTEGER,
    body_battery_low INTEGER,
    sleep_seconds INTEGER,
    sleep_score INTEGER,
    hrv_avg INTEGER,
    vo2max REAL,
    training_readiness INTEGER,
    training_status TEXT,
    intensity_minutes INTEGER,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS activities (
    activity_id TEXT PRIMARY KEY,
    date TEXT,
    activity_type TEXT,
    name TEXT,
    duration_s REAL,
    distance_m REAL,
    avg_hr INTEGER,
    max_hr INTEGER,
    calories INTEGER,
    training_load REAL,
    aerobic_te REAL,
    anaerobic_te REAL
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    synced_at TEXT NOT NULL,
    status TEXT NOT NULL,
    detail TEXT
);
"""

_DAILY_COLUMNS = [
    "date",
    "steps",
    "calories",
    "resting_hr",
    "min_hr",
    "max_hr",
    "avg_stress",
    "max_stress",
    "body_battery_high",
    "body_battery_low",
    "sleep_seconds",
    "sleep_score",
    "hrv_avg",
    "vo2max",
    "training_readiness",
    "training_status",
    "intensity_minutes",
]

_ACTIVITY_COLUMNS = [
    "activity_id",
    "date",
    "activity_type",
    "name",
    "duration_s",
    "distance_m",
    "avg_hr",
    "max_hr",
    "calories",
    "training_load",
    "aerobic_te",
    "anaerobic_te",
]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(settings.database_path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(_SCHEMA)


def upsert_daily(row: dict[str, Any]) -> None:
    data = {k: row.get(k) for k in _DAILY_COLUMNS}
    data["updated_at"] = _now()
    cols = list(data.keys())
    placeholders = ", ".join(f":{c}" for c in cols)
    updates = ", ".join(f"{c}=excluded.{c}" for c in cols if c != "date")
    with get_conn() as conn:
        conn.execute(
            f"INSERT INTO daily_metrics ({', '.join(cols)}) VALUES ({placeholders}) "
            f"ON CONFLICT(date) DO UPDATE SET {updates}",
            data,
        )


def upsert_activity(row: dict[str, Any]) -> None:
    data = {k: row.get(k) for k in _ACTIVITY_COLUMNS}
    cols = list(data.keys())
    placeholders = ", ".join(f":{c}" for c in cols)
    updates = ", ".join(f"{c}=excluded.{c}" for c in cols if c != "activity_id")
    with get_conn() as conn:
        conn.execute(
            f"INSERT INTO activities ({', '.join(cols)}) VALUES ({placeholders}) "
            f"ON CONFLICT(activity_id) DO UPDATE SET {updates}",
            data,
        )


def get_daily_metrics(limit: int = 60) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM daily_metrics ORDER BY date DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in reversed(rows)]


def get_activities(limit: int = 25) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM activities ORDER BY date DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


def add_chat_message(role: str, content: str) -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO chat_messages (role, content, created_at) VALUES (?, ?, ?)",
            (role, content, _now()),
        )


def get_chat_history(limit: int = 50) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT role, content, created_at FROM chat_messages "
            "ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in reversed(rows)]


def clear_chat_history() -> None:
    with get_conn() as conn:
        conn.execute("DELETE FROM chat_messages")


def log_sync(status: str, detail: str = "") -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO sync_log (synced_at, status, detail) VALUES (?, ?, ?)",
            (_now(), status, detail),
        )


def last_sync() -> dict[str, Any] | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT synced_at, status, detail FROM sync_log ORDER BY id DESC LIMIT 1"
        ).fetchone()
    return dict(row) if row else None
