# garmin-fitness

A reference Next.js app that integrates with the [Garmin Connect Developer
Program](https://developer.garmin.com/gc-developer-program/overview/) APIs:

| API | Direction | What this app does |
| --- | --- | --- |
| Health | inbound | Receives ping notifications, fetches dailies + sleeps, displays them on `/dashboard` |
| Activity | inbound | Same flow for workouts, listed on `/dashboard/activities` |
| Training | outbound | Form on `/dashboard/workouts` pushes structured workouts to a connected user |
| Courses | outbound | Form on `/dashboard/courses` pushes GPS courses |

> The Connect Developer Program APIs use **OAuth 1.0a (HMAC-SHA1)**. Credentials
> are only issued after you apply and get approved. While you're waiting, run
> with `MOCK_MODE=1` to render fixture data.

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

`MOCK_MODE=1` is the default in `.env.example` — the landing page and dashboard
work immediately. Toggle it off once you have real credentials.

### Real Garmin credentials

1. Apply to the Connect Developer Program at
   <https://developer.garmin.com/gc-developer-program/overview/>.
2. Once approved, get your **Consumer Key** and **Consumer Secret** from the
   developer portal.
3. Register your webhook URLs with Garmin:
   - `https://<your-domain>/api/webhooks/health`
   - `https://<your-domain>/api/webhooks/activity`
4. Register your OAuth callback: `https://<your-domain>/api/auth/callback`.
5. Put the credentials in `.env.local`, set `MOCK_MODE=0`, restart.

For local dev with real Garmin you'll need an HTTPS tunnel (ngrok, Cloudflare
Tunnel) — Garmin will not call `http://localhost`.

## Architecture

```
app/
  page.tsx                     landing page
  dashboard/
    page.tsx                   Health API view
    activities/page.tsx        Activity API view
    workouts/page.tsx          Training API push form
    courses/page.tsx           Courses API push form
  api/
    auth/start                 begin OAuth 1.0a request-token dance
    auth/callback              exchange verifier for access token
    auth/logout                drop saved tokens
    webhooks/health            receives Garmin ping for Health API
    webhooks/activity          receives Garmin ping for Activity API
    data/health, data/activities   read-side endpoints for the dashboard
    training/push              POST to Garmin Training API
    courses/push               POST to Garmin Courses API
lib/garmin/
  oauth.ts                     RFC 5849 OAuth 1.0a signing (HMAC-SHA1)
  client.ts                    typed API client (mock-aware)
  types.ts                     Garmin response/request shapes
  store.ts                     JSON-file persistence under .data/
  mock.ts                      fixture data used when MOCK_MODE=1
```

### Data flow for inbound APIs

Garmin uses a **ping** notification model:

1. User authorises this app via the OAuth flow.
2. New data lands in Garmin's backend (a watch syncs, etc.).
3. Garmin POSTs a small notification to our webhook endpoint with a time window
   and `userId`.
4. The webhook handler turns around and calls Garmin's REST API with an OAuth
   1.0a-signed request to fetch the actual data, then caches it in the local
   store so the dashboard can render it.

### Why OAuth 1.0a?

The Connect Developer Program APIs (Health, Activity, Training, Courses) still
use OAuth 1.0a with HMAC-SHA1 signing. Garmin separately offers an OAuth 2.0
PKCE migration for newer endpoints; if/when you migrate, replace
`lib/garmin/oauth.ts` with a PKCE flow.

## Production notes (not done in this scaffold)

- Replace the JSON-file store with a real database. Tokens are sensitive.
- Verify webhook authenticity — the request must carry a valid OAuth 1.0a
  signature with your consumer key. `lib/garmin/oauth.ts` has the primitives;
  wire up `verifySignature` and reject unsigned pings.
- Multi-user: today the store assumes a single connected user. Key off
  `userId` from the OAuth response in production.
- Add proper rate limiting and retry/backoff around Garmin API calls.

## License

MIT (this scaffold). Garmin trademarks, logos and API responses are subject to
the Garmin Brand Guidelines.
