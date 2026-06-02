# garmin-fitness

A Next.js app for viewing your Garmin Connect data — daily activity, sleep,
workouts — plus push-back forms for structured workouts and GPS courses.

You can run it three ways:

| Mode | Needs Garmin program approval? | Real data? | How to enable |
| --- | --- | --- | --- |
| **Mock** | no | no — fixture | `MOCK_MODE=1` |
| **Bridge** | no | **yes** — your real account, today | `GARMIN_BRIDGE_URL=…` + Python sidecar |
| **Official OAuth** | yes | yes — third-party users | `GARMIN_CONSUMER_KEY` + `GARMIN_CONSUMER_SECRET` |

For personal use, **Bridge mode** is the recommended path. It uses the
unofficial [`python-garminconnect`](https://github.com/cyberjunky/python-garminconnect)
library to talk to Garmin Connect with your normal email + password — no
program application required.

---

## Quick start (bridge mode — your real Garmin data)

```bash
# 1. Install JS + Python deps
npm install
npm run bridge:install                          # builds garmin-bridge/.venv

# 2. Configure
cp .env.example .env.local
echo 'GARMIN_BRIDGE_URL=http://127.0.0.1:8765' >> .env.local
# (and unset MOCK_MODE in .env.local)

cp garmin-bridge/.env.example garmin-bridge/.env
$EDITOR garmin-bridge/.env                      # fill in GARMIN_EMAIL + GARMIN_PASSWORD

# 3. Run both processes
npm run dev:bridge                              # terminal 1: Python on :8765
npm run dev                                     # terminal 2: Next.js on :3000

# Open http://localhost:3000
```

The first request triggers a real Garmin Connect login; the OAuth tokens are
cached in `garmin-bridge/.tokens/` so subsequent starts are fast.

> ⚠️ `python-garminconnect` is unofficial. Garmin can break it. It's fine for
> personal dashboards; do **not** ship a multi-user product on it — that's
> what the official program is for.

## Quick start (mock mode — no Garmin needed)

```bash
npm install
cp .env.example .env.local        # MOCK_MODE=1 is the default
npm run dev
```

## Quick start (official program)

1. Apply at <https://developer.garmin.com/gc-developer-program/overview/>.
2. Wait for approval, then put `GARMIN_CONSUMER_KEY` + `GARMIN_CONSUMER_SECRET`
   in `.env.local` and remove `MOCK_MODE`.
3. Register your webhook URLs with Garmin:
   `/api/webhooks/health`, `/api/webhooks/activity`, plus the OAuth callback
   at `/api/auth/callback`.
4. For local dev, expose `http://localhost:3000` via an HTTPS tunnel (ngrok,
   Cloudflare Tunnel) — Garmin won't call plain localhost.

---

## What each surface does

| Surface | API | Path |
| --- | --- | --- |
| Landing page | — | `/` |
| Daily / sleep summaries | Health (inbound) | `/dashboard` |
| Activity feed | Activity (inbound) | `/dashboard/activities` |
| Push structured workout | Training (outbound) | `/dashboard/workouts` |
| Push GPS course | Courses (outbound) | `/dashboard/courses` |

Courses push works only in mock mode and official mode — the unofficial bridge
doesn't expose a course upload endpoint, so it returns 501.

## Project layout

```
app/                       Next.js App Router
  page.tsx                 landing page
  dashboard/*              Health, Activity, Training, Courses screens
  api/
    auth/{start,callback,logout}  OAuth 1.0a dance (official mode only)
    webhooks/{health,activity}    ping receivers for Garmin push notifications
    data/{health,activities}      read-side endpoints for the dashboard
    training/push, courses/push   outbound API
components/                shared UI
lib/garmin/
  oauth.ts                 RFC 5849 OAuth 1.0a signing (HMAC-SHA1)
  client.ts                router: bridge | mock | official
  mode.ts                  detects which mode is active
  types.ts, store.ts, mock.ts
garmin-bridge/             Python FastAPI sidecar for bridge mode
  main.py                  wraps python-garminconnect, exposes the shapes
                           the Next.js client expects
```

## How bridge mode works

```
browser ──> Next.js dashboard ──> /api/data/* ──> getDailies()
                                                 │
                                                 │ (GARMIN_BRIDGE_URL is set)
                                                 ▼
                                       FastAPI sidecar on :8765
                                                 │
                                                 ▼
                                  python-garminconnect (login + fetch)
                                                 │
                                                 ▼
                                       connect.garmin.com (private API)
```

The bridge normalises Garmin Connect's private responses into the same shapes
the official program returns (`DailySummary`, `SleepSummary`,
`ActivitySummary`), so the Next.js code doesn't have to care which source it's
talking to.

## Production notes (not done)

- Replace the JSON-file token store with a real DB.
- Verify webhook authenticity (OAuth 1.0a signature on the ping payload).
- Multi-user support — today the store assumes a single connected user.
- Add rate limiting and retry/backoff around outbound API calls.

## License

MIT (this scaffold). Garmin trademarks, logos and API responses are subject to
the Garmin Brand Guidelines.
