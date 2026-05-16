"""FastAPI app: Garmin sync, metrics API, and the Claude health coach."""

from __future__ import annotations

import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ai_coach, database, garmin_client
from .config import settings

STATIC_DIR = Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    database.init_db()
    yield


app = FastAPI(title="Garmin AI Health Coach", lifespan=lifespan)


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/status")
def status() -> dict:
    daily = database.get_daily_metrics(limit=1)
    return {
        "garmin_configured": settings.garmin_configured,
        "coach_configured": settings.coach_configured,
        "has_data": bool(daily),
        "last_sync": database.last_sync(),
        "model": settings.claude_model,
    }


@app.post("/api/sync")
def sync() -> dict:
    if not settings.garmin_configured:
        raise HTTPException(
            status_code=400,
            detail="Garmin is not configured. Set credentials or run "
            "`python -m app.garmin_login` for MFA accounts.",
        )
    try:
        return garmin_client.sync()
    except garmin_client.GarminError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Sync failed: {exc}")


@app.get("/api/metrics")
def metrics() -> dict:
    return {
        "daily": database.get_daily_metrics(limit=settings.sync_days),
        "activities": database.get_activities(limit=25),
    }


@app.post("/api/coach/analyze")
def coach_analyze() -> dict:
    try:
        return {"markdown": ai_coach.analyze_health()}
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Coach error: {exc}")


@app.post("/api/coach/plan")
def coach_plan() -> dict:
    try:
        return {"markdown": ai_coach.suggest_training_plan()}
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Coach error: {exc}")


class ChatRequest(BaseModel):
    message: str


@app.get("/api/coach/history")
def coach_history() -> dict:
    return {"messages": database.get_chat_history(limit=50)}


@app.delete("/api/coach/history")
def coach_clear() -> dict:
    database.clear_chat_history()
    return {"ok": True}


@app.post("/api/coach/chat")
def coach_chat(req: ChatRequest) -> StreamingResponse:
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Empty message.")
    if not settings.coach_configured:
        raise HTTPException(
            status_code=400,
            detail="ANTHROPIC_API_KEY is not set. Add it to your .env.",
        )

    def event_stream():
        try:
            for chunk in ai_coach.chat_stream(req.message):
                yield f"data: {json.dumps({'text': chunk})}\n\n"
        except Exception as exc:  # noqa: BLE001
            yield f"data: {json.dumps({'error': str(exc)})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
