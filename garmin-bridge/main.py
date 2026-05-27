"""
Garmin bridge — a small FastAPI service that wraps `python-garminconnect`
(an unofficial Garmin Connect client) and exposes the shapes that the
Next.js app expects.

This lets the app work with a real Garmin account *today* without going
through the Garmin Connect Developer Program approval.

Auth: set GARMIN_EMAIL / GARMIN_PASSWORD in the environment. OAuth tokens
are cached to GARMIN_TOKENSTORE (default ~/.garminconnect) so re-logins
are rare.
"""
from __future__ import annotations

import logging
import os
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import garminconnect
from dotenv import load_dotenv
from fastapi import Body, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).parent / ".env")
logging.basicConfig(level=logging.INFO)
log = logging.getLogger("garmin-bridge")

EMAIL = os.environ.get("GARMIN_EMAIL", "")
PASSWORD = os.environ.get("GARMIN_PASSWORD", "")
TOKENSTORE = os.environ.get("GARMIN_TOKENSTORE", os.path.expanduser("~/.garminconnect"))

app = FastAPI(title="Garmin bridge")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_client: garminconnect.Garmin | None = None


def client() -> garminconnect.Garmin:
    """Return a logged-in Garmin client, reusing cached OAuth tokens."""
    global _client
    if _client is not None:
        return _client
    if not EMAIL or not PASSWORD:
        raise HTTPException(
            status_code=401,
            detail="GARMIN_EMAIL / GARMIN_PASSWORD not set in environment.",
        )
    try:
        g = garminconnect.Garmin(email=EMAIL, password=PASSWORD, return_on_mfa=False)
        try:
            g.login(tokenstore=TOKENSTORE)
        except (FileNotFoundError, garminconnect.GarminConnectAuthenticationError):
            g.login()
            g.garth.dump(TOKENSTORE)
        _client = g
        return g
    except garminconnect.GarminConnectAuthenticationError as e:
        raise HTTPException(status_code=401, detail=f"Garmin auth failed: {e}") from e


def _to_epoch(d: date) -> int:
    return int(datetime(d.year, d.month, d.day).timestamp())


def _daterange(days: int) -> list[date]:
    today = date.today()
    return [today - timedelta(days=i) for i in range(days)]


@app.get("/healthz")
def healthz() -> dict[str, Any]:
    return {"ok": True, "configured": bool(EMAIL and PASSWORD)}


@app.get("/whoami")
def whoami() -> dict[str, Any]:
    g = client()
    return {"display_name": g.get_full_name(), "user_id": g.get_unit_system()}


@app.get("/health/dailies")
def dailies(days: int = 14) -> list[dict[str, Any]]:
    g = client()
    out: list[dict[str, Any]] = []
    for d in _daterange(days):
        try:
            s = g.get_stats(d.isoformat())
        except Exception as exc:  # noqa: BLE001
            log.warning("get_stats(%s) failed: %s", d, exc)
            continue
        if not s:
            continue
        out.append(
            {
                "summaryId": f"dly-{d.isoformat()}",
                "calendarDate": d.isoformat(),
                "steps": int(s.get("totalSteps") or 0),
                "distanceInMeters": int(s.get("totalDistanceMeters") or 0),
                "activeKilocalories": int(s.get("activeKilocalories") or 0),
                "restingHeartRateInBeatsPerMinute": int(s.get("restingHeartRate") or 0),
                "averageStressLevel": int(s.get("averageStressLevel") or 0),
                "durationInSeconds": 86400,
            }
        )
    return out


@app.get("/health/sleeps")
def sleeps(days: int = 14) -> list[dict[str, Any]]:
    g = client()
    out: list[dict[str, Any]] = []
    for d in _daterange(days):
        try:
            s = g.get_sleep_data(d.isoformat())
        except Exception as exc:  # noqa: BLE001
            log.warning("get_sleep_data(%s) failed: %s", d, exc)
            continue
        if not s:
            continue
        dto = s.get("dailySleepDTO") or {}
        if not dto.get("sleepTimeSeconds"):
            continue
        out.append(
            {
                "summaryId": f"slp-{d.isoformat()}",
                "calendarDate": d.isoformat(),
                "durationInSeconds": int(dto.get("sleepTimeSeconds") or 0),
                "deepSleepDurationInSeconds": int(dto.get("deepSleepSeconds") or 0),
                "lightSleepDurationInSeconds": int(dto.get("lightSleepSeconds") or 0),
                "remSleepInSeconds": int(dto.get("remSleepSeconds") or 0),
                "awakeDurationInSeconds": int(dto.get("awakeSleepSeconds") or 0),
                "sleepScore": (dto.get("sleepScores") or {}).get("overall", {}).get("value"),
            }
        )
    return out


@app.get("/activities")
def activities(days: int = 30, limit: int = 25) -> list[dict[str, Any]]:
    g = client()
    try:
        items = g.get_activities(0, limit) or []
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Garmin error: {exc}") from exc

    cutoff = datetime.now() - timedelta(days=days)
    out: list[dict[str, Any]] = []
    for a in items:
        start_iso = a.get("startTimeLocal") or a.get("startTimeGMT")
        if not start_iso:
            continue
        try:
            start_dt = datetime.fromisoformat(start_iso.replace("Z", ""))
        except ValueError:
            continue
        if start_dt < cutoff:
            continue
        out.append(
            {
                "summaryId": str(a.get("activityId")),
                "activityId": str(a.get("activityId")),
                "activityType": (a.get("activityType") or {}).get("typeKey", "GENERIC").upper(),
                "startTimeInSeconds": int(start_dt.timestamp()),
                "durationInSeconds": int(a.get("duration") or 0),
                "distanceInMeters": int(a.get("distance") or 0),
                "averageHeartRateInBeatsPerMinute": int(a["averageHR"]) if a.get("averageHR") else None,
                "averageSpeedInMetersPerSecond": a.get("averageSpeed"),
                "activeKilocalories": int(a["calories"]) if a.get("calories") else None,
                "deviceName": a.get("deviceName"),
            }
        )
    return out


@app.post("/workouts")
def push_workout(workout: dict[str, Any] = Body(...)) -> dict[str, Any]:
    g = client()
    try:
        result = g.upload_workout(workout)
    except AttributeError:
        raise HTTPException(
            status_code=501,
            detail="This garminconnect version does not expose upload_workout.",
        ) from None
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Garmin error: {exc}") from exc
    workout_id = str(result.get("workoutId") if isinstance(result, dict) else result)
    return {"workoutId": workout_id}


@app.post("/courses")
def push_course(course: dict[str, Any] = Body(...)) -> dict[str, Any]:
    raise HTTPException(
        status_code=501,
        detail=(
            "Pushing courses isn't supported via the unofficial API. "
            "Use the official Garmin Courses API (program approval required), "
            "or upload a GPX file directly in Garmin Connect."
        ),
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8765, reload=False)
