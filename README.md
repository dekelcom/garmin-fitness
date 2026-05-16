# Garmin AI Health Coach

Import your Garmin Connect data, visualize your health trends, and get
evidence-based analysis and training plans from a Claude-powered coach.

- **Sync** activities, sleep, HRV, resting HR, stress, Body Battery, VO2 max,
  training readiness/status, steps and intensity minutes from Garmin Connect.
- **Dashboard** with trend charts and a recent-activities table.
- **AI coach** (`claude-opus-4-7`, adaptive thinking) that analyzes your
  recovery, builds 7-day training plans, and answers follow-up questions in a
  streaming chat — grounded only in your actual data.

## Stack

FastAPI + SQLite · [`garminconnect`](https://github.com/cyberjunky/python-garminconnect)
for sync · Anthropic Claude API for coaching · Chart.js front-end.

## Setup

```bash
pip install -r requirements.txt
cp .env.example .env      # then fill in ANTHROPIC_API_KEY (and Garmin creds)
```

### Garmin auth

- **No MFA:** put `GARMIN_EMAIL` / `GARMIN_PASSWORD` in `.env` and click
  *Sync Garmin* in the UI.
- **MFA enabled:** run the one-time interactive login to create a reusable
  token store, then sync from the UI:

  ```bash
  python -m app.garmin_login
  ```

## Run

```bash
python run.py
# open http://localhost:8000
```

Click **Sync Garmin** to pull the last 28 days (configurable via `SYNC_DAYS`),
then use **Analyze my health**, **Suggest training plan**, or the chat box.

## How it works

| Layer | File |
| --- | --- |
| Garmin sync (auth, per-metric isolation) | `app/garmin_client.py` |
| SQLite storage | `app/database.py` |
| Claude coach (context builder, prompt caching, streaming) | `app/ai_coach.py` |
| API + SSE chat | `app/main.py` |
| Dashboard UI | `app/static/index.html` |

The coach receives a compact, trend-aware snapshot of your synced metrics. The
frozen coach persona and the (sync-stable) snapshot are sent with prompt
caching so repeated questions in a session are cheap. The model is instructed
to ground every claim in your data, flag under-recovery/overtraining, and defer
medical questions to a professional.

## Notes & limitations

- `garminconnect` is an **unofficial** library using Garmin's private API; it
  can rate-limit or change shape. Each metric is fetched independently so one
  failing endpoint never aborts a sync.
- This is not medical advice. The coach is a training aid, not a clinician.
- Credentials, tokens, and the local database are git-ignored. Keep them
  private — the token store grants access to your Garmin account.
- The browser loads Chart.js and Marked from a CDN; an offline machine can
  vendor them locally.
