import { NextResponse, type NextRequest } from "next/server";
import { getDailies, getSleeps } from "@/lib/garmin/client";
import { loadStore, updateStore } from "@/lib/garmin/store";
import type { PingNotification } from "@/lib/garmin/types";

/**
 * Garmin pings this endpoint when new health data is available.
 * Spec: respond 200 quickly, then fetch the actual payload via the API.
 * Body shape varies by API — for ping notifications, we read the time window
 * and pull dailies/sleeps for that range.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as
    | { dailies?: PingNotification[]; sleeps?: PingNotification[] }
    | PingNotification[];

  const notifications = Array.isArray(body)
    ? body
    : [...(body.dailies ?? []), ...(body.sleeps ?? [])];

  const store = await loadStore();
  if (!store.user) return NextResponse.json({ ok: true, skipped: "no user connected" });

  const token = store.user.accessToken;
  const secret = store.user.accessTokenSecret;

  for (const n of notifications) {
    const [dailies, sleeps] = await Promise.all([
      getDailies(token, secret, n.uploadStartTimeInSeconds, n.uploadEndTimeInSeconds),
      getSleeps(token, secret, n.uploadStartTimeInSeconds, n.uploadEndTimeInSeconds),
    ]);
    await updateStore((s) => {
      s.health.dailies = [...dailies, ...s.health.dailies].slice(0, 200);
      s.health.sleeps = [...sleeps, ...s.health.sleeps].slice(0, 200);
    });
  }

  return NextResponse.json({ ok: true });
}
