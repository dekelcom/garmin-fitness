"""Garmin Connect sync.

Uses the unofficial `garminconnect` library (built on `garth`). Authentication
order:

1. Reuse a saved token store if it exists (created by `python -m app.garmin_login`,
   the recommended path for MFA-enabled accounts).
2. Otherwise log in with GARMIN_EMAIL / GARMIN_PASSWORD and persist the tokens.

Every metric call is isolated so a single failing endpoint never aborts the
whole sync — Garmin's private API changes shape over time.
"""

from __future__ import annotations

import logging
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Callable

from .config import settings
from . import database

logger = logging.getLogger(__name__)


class GarminError(RuntimeError):
    pass


def _connect():
    try:
        from garminconnect import Garmin
    except ImportError as exc:  # pragma: no cover
        raise GarminError(
            "garminconnect is not installed. Run: pip install -r requirements.txt"
        ) from exc

    token_dir = Path(settings.garmin_token_store).expanduser()
    token_file = token_dir / "garmin_tokens.json"
    email, password = settings.garmin_email, settings.garmin_password

    # Prefer a saved token store (no re-auth, works for MFA accounts).
    if token_file.exists():
        client = Garmin()
        try:
            client.login(str(token_dir))
            return client
        except Exception as exc:  # noqa: BLE001
            if not (email and password):
                raise GarminError(
                    "Saved Garmin tokens are invalid or expired and no "
                    "credentials are set. Re-run `python -m app.garmin_login`."
                ) from exc
            # else fall through to a credential login below

    if not (email and password):
        raise GarminError(
            "No Garmin token store found and GARMIN_EMAIL/GARMIN_PASSWORD are "
            "not set. For MFA accounts run `python -m app.garmin_login` once."
        )

    client = Garmin(email=email, password=password, return_on_mfa=True)
    result1, _ = client.login()
    if result1 == "needs_mfa":
        raise GarminError(
            "This account requires MFA. Run `python -m app.garmin_login` "
            "once to create a reusable token store, then sync again."
        )
    # return_on_mfa returns early without persisting — save tokens ourselves
    # so subsequent syncs reuse them.
    client.client.dump(str(token_dir))
    return client


def _safe(fn: Callable[[], Any], label: str) -> Any:
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001 - private API, keep syncing
        logger.warning("Garmin call failed (%s): %s", label, exc)
        return None


def _num(value: Any) -> Any:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return value
    return None


def _collect_day(client, day: date) -> dict[str, Any]:
    iso = day.isoformat()
    row: dict[str, Any] = {"date": iso}

    stats = _safe(lambda: client.get_stats(iso), "get_stats") or {}
    row["steps"] = _num(stats.get("totalSteps"))
    row["calories"] = _num(stats.get("totalKilocalories"))
    row["resting_hr"] = _num(stats.get("restingHeartRate"))
    row["min_hr"] = _num(stats.get("minHeartRate"))
    row["max_hr"] = _num(stats.get("maxHeartRate"))
    row["avg_stress"] = _num(stats.get("averageStressLevel"))
    row["max_stress"] = _num(stats.get("maxStressLevel"))
    row["body_battery_high"] = _num(stats.get("bodyBatteryHighestValue"))
    row["body_battery_low"] = _num(stats.get("bodyBatteryLowestValue"))
    moderate = _num(stats.get("moderateIntensityMinutes")) or 0
    vigorous = _num(stats.get("vigorousIntensityMinutes")) or 0
    row["intensity_minutes"] = moderate + vigorous * 2

    sleep = _safe(lambda: client.get_sleep_data(iso), "get_sleep_data") or {}
    dto = sleep.get("dailySleepDTO") or {}
    row["sleep_seconds"] = _num(dto.get("sleepTimeSeconds"))
    scores = dto.get("sleepScores") or {}
    overall = scores.get("overall") or {}
    row["sleep_score"] = _num(overall.get("value"))

    hrv = _safe(lambda: client.get_hrv_data(iso), "get_hrv_data") or {}
    hrv_summary = hrv.get("hrvSummary") or {}
    row["hrv_avg"] = _num(hrv_summary.get("weeklyAvg")) or _num(
        hrv_summary.get("lastNightAvg")
    )

    max_metrics = _safe(lambda: client.get_max_metrics(iso), "get_max_metrics")
    if isinstance(max_metrics, list) and max_metrics:
        generic = (max_metrics[0] or {}).get("generic") or {}
        row["vo2max"] = _num(generic.get("vo2MaxPreciseValue")) or _num(
            generic.get("vo2MaxValue")
        )

    readiness = _safe(
        lambda: client.get_training_readiness(iso), "get_training_readiness"
    )
    if isinstance(readiness, list) and readiness:
        row["training_readiness"] = _num((readiness[0] or {}).get("score"))

    status = _safe(lambda: client.get_training_status(iso), "get_training_status")
    if isinstance(status, dict):
        most_recent = status.get("mostRecentTrainingStatus") or {}
        feedback = most_recent.get("latestTrainingStatusData") or {}
        for entry in feedback.values():
            phrase = (entry or {}).get("trainingStatusFeedbackPhrase")
            if phrase:
                row["training_status"] = phrase
                break

    return row


def _collect_activities(client, start: date, end: date) -> list[dict[str, Any]]:
    activities = _safe(
        lambda: client.get_activities_by_date(start.isoformat(), end.isoformat()),
        "get_activities_by_date",
    )
    out: list[dict[str, Any]] = []
    if not isinstance(activities, list):
        return out
    for act in activities:
        if not isinstance(act, dict):
            continue
        start_time = (act.get("startTimeLocal") or "")[:10]
        out.append(
            {
                "activity_id": str(act.get("activityId")),
                "date": start_time,
                "activity_type": ((act.get("activityType") or {}).get("typeKey")),
                "name": act.get("activityName"),
                "duration_s": _num(act.get("duration")),
                "distance_m": _num(act.get("distance")),
                "avg_hr": _num(act.get("averageHR")),
                "max_hr": _num(act.get("maxHR")),
                "calories": _num(act.get("calories")),
                "training_load": _num(act.get("activityTrainingLoad")),
                "aerobic_te": _num(act.get("aerobicTrainingEffect")),
                "anaerobic_te": _num(act.get("anaerobicTrainingEffect")),
            }
        )
    return out


def sync(days: int | None = None) -> dict[str, Any]:
    """Sync the last `days` of data into the local database."""
    days = days or settings.sync_days
    try:
        client = _connect()
    except GarminError as exc:
        database.log_sync("error", str(exc))
        raise

    today = date.today()
    start = today - timedelta(days=days - 1)

    days_written = 0
    for offset in range(days):
        day = start + timedelta(days=offset)
        row = _collect_day(client, day)
        if any(v is not None for k, v in row.items() if k != "date"):
            database.upsert_daily(row)
            days_written += 1

    activities = _collect_activities(client, start, today)
    for act in activities:
        if act.get("activity_id"):
            database.upsert_activity(act)

    detail = f"{days_written} days, {len(activities)} activities"
    database.log_sync("ok", detail)
    return {
        "days_written": days_written,
        "activities_written": len(activities),
        "range": [start.isoformat(), today.isoformat()],
    }
