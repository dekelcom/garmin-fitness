"""Claude-powered health coach.

Builds a compact, structured snapshot of recent Garmin metrics and reasons over
it with claude-opus-4-7. Uses adaptive thinking for genuine analysis and prompt
caching so the (frozen) coach persona and the (sync-stable) health snapshot are
not re-billed on every question in a session.
"""

from __future__ import annotations

import statistics
from typing import Any, Iterator

from .config import settings
from . import database

COACH_SYSTEM = """\
You are an evidence-based endurance and fitness coach with a background in \
exercise physiology and sports medicine. You analyze a person's wearable data \
(from Garmin Connect) and give clear, actionable guidance.

Operating principles:
- Ground every statement in the data provided. Quote the numbers and trends you \
are reasoning from. If the data is missing or sparse, say so explicitly and do \
not invent values.
- Distinguish signal from noise: a single bad night of sleep is not a trend; a \
two-week decline in HRV alongside rising resting heart rate is.
- Prioritize safety. Flag patterns that suggest under-recovery, overtraining, \
illness, or excessive acute load, and recommend rest or medical advice when \
warranted.
- Be specific and practical. "Run 40 min easy at conversational pace (HR < X)" \
beats "do some cardio".
- You are a coach, not a doctor. Do not diagnose medical conditions; recommend \
consulting a professional for medical concerns.
- Use the user's actual metrics (resting HR, HRV, sleep, body battery, training \
load, VO2 max) to personalize recommendations.
- Format responses in clean Markdown with short sections and bullet points."""


def _avg(values: list[Any]) -> float | None:
    nums = [v for v in values if isinstance(v, (int, float))]
    return round(statistics.fmean(nums), 1) if nums else None


def _trend(values: list[Any]) -> str:
    nums = [v for v in values if isinstance(v, (int, float))]
    if len(nums) < 6:
        return "insufficient data"
    half = len(nums) // 2
    first = statistics.fmean(nums[:half])
    second = statistics.fmean(nums[half:])
    if first == 0:
        return "stable"
    delta = (second - first) / abs(first) * 100
    if delta > 5:
        return f"rising (+{delta:.0f}%)"
    if delta < -5:
        return f"falling ({delta:.0f}%)"
    return "stable"


def build_context() -> str:
    daily = database.get_daily_metrics(limit=settings.sync_days)
    activities = database.get_activities(limit=15)

    if not daily:
        return (
            "No Garmin data has been synced yet. Tell the user to click "
            "**Sync Garmin** first, then ask again."
        )

    def col(name: str) -> list[Any]:
        return [d.get(name) for d in daily]

    summary_metrics = [
        ("Resting HR (bpm)", "resting_hr"),
        ("HRV (ms)", "hrv_avg"),
        ("Sleep (hours)", "sleep_seconds"),
        ("Sleep score", "sleep_score"),
        ("Steps", "steps"),
        ("Avg stress", "avg_stress"),
        ("Body Battery high", "body_battery_high"),
        ("Training readiness", "training_readiness"),
        ("VO2 max", "vo2max"),
        ("Intensity minutes/day", "intensity_minutes"),
    ]

    lines = [
        f"# Health snapshot — last {len(daily)} days "
        f"({daily[0]['date']} to {daily[-1]['date']})",
        "",
        "| Metric | Average | Trend |",
        "| --- | --- | --- |",
    ]
    for label, key in summary_metrics:
        raw = col(key)
        if key == "sleep_seconds":
            raw = [v / 3600 if isinstance(v, (int, float)) else None for v in raw]
        avg = _avg(raw)
        if avg is None:
            continue
        lines.append(f"| {label} | {avg} | {_trend(raw)} |")

    latest = daily[-1]
    lines += [
        "",
        "## Most recent day",
        f"- Date: {latest['date']}",
        f"- Resting HR: {latest.get('resting_hr')} bpm",
        f"- HRV: {latest.get('hrv_avg')} ms",
        f"- Sleep: {round((latest.get('sleep_seconds') or 0) / 3600, 1)} h "
        f"(score {latest.get('sleep_score')})",
        f"- Body Battery: {latest.get('body_battery_low')}–"
        f"{latest.get('body_battery_high')}",
        f"- Training readiness: {latest.get('training_readiness')}",
        f"- Training status: {latest.get('training_status')}",
    ]

    if activities:
        lines += ["", "## Recent activities (most recent first)"]
        for a in activities[:10]:
            dur_min = round((a.get("duration_s") or 0) / 60)
            dist_km = round((a.get("distance_m") or 0) / 1000, 1)
            lines.append(
                f"- {a.get('date')}: {a.get('activity_type')} "
                f"\"{a.get('name')}\" — {dur_min} min, {dist_km} km, "
                f"avg HR {a.get('avg_hr')}, load {a.get('training_load')}, "
                f"aerobic TE {a.get('aerobic_te')}"
            )

    return "\n".join(lines)


def _client():
    if not settings.coach_configured:
        raise RuntimeError(
            "ANTHROPIC_API_KEY is not set. Add it to your .env to enable the coach."
        )
    try:
        import anthropic
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError(
            "anthropic is not installed. Run: pip install -r requirements.txt"
        ) from exc
    return anthropic.Anthropic(api_key=settings.anthropic_api_key)


def _system_blocks() -> list[dict[str, Any]]:
    # Two cache breakpoints: the frozen persona, and the health snapshot which
    # only changes on sync (cheap to reuse across many questions in a session).
    return [
        {
            "type": "text",
            "text": COACH_SYSTEM,
            "cache_control": {"type": "ephemeral"},
        },
        {
            "type": "text",
            "text": "Current athlete data:\n\n" + build_context(),
            "cache_control": {"type": "ephemeral"},
        },
    ]


ANALYZE_PROMPT = (
    "Analyze my recent health and fitness data. Cover: (1) overall recovery and "
    "readiness, (2) sleep quality, (3) cardiovascular fitness signals (resting "
    "HR, HRV, VO2 max), (4) training load balance, and (5) anything that looks "
    "like a warning sign. End with the 3 highest-priority actions for this week."
)

PLAN_PROMPT = (
    "Based on my current fitness, recovery status, and recent training load, "
    "design a structured 7-day training plan starting tomorrow. For each day "
    "give the session type, intensity (with target HR zones where relevant), "
    "duration, and the purpose of the session. Include at least one full rest "
    "or active-recovery day and adjust volume to my readiness signals. Add a "
    "short note on how to auto-regulate if recovery metrics drop."
)


def _one_shot(prompt: str, effort: str = "high") -> str:
    client = _client()
    message = client.messages.create(
        model=settings.claude_model,
        max_tokens=8000,
        thinking={"type": "adaptive"},
        output_config={"effort": effort},
        system=_system_blocks(),
        messages=[{"role": "user", "content": prompt}],
    )
    return "".join(b.text for b in message.content if b.type == "text")


def analyze_health() -> str:
    return _one_shot(ANALYZE_PROMPT, effort="high")


def suggest_training_plan() -> str:
    return _one_shot(PLAN_PROMPT, effort="high")


def chat_stream(user_message: str) -> Iterator[str]:
    """Stream a coach reply, using persisted chat history for continuity."""
    client = _client()

    history = database.get_chat_history(limit=20)
    messages = [{"role": h["role"], "content": h["content"]} for h in history]
    messages.append({"role": "user", "content": user_message})

    database.add_chat_message("user", user_message)

    chunks: list[str] = []
    with client.messages.stream(
        model=settings.claude_model,
        max_tokens=4000,
        thinking={"type": "adaptive"},
        output_config={"effort": "medium"},
        system=_system_blocks(),
        messages=messages,
    ) as stream:
        for text in stream.text_stream:
            chunks.append(text)
            yield text

    database.add_chat_message("assistant", "".join(chunks))
