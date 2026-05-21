import { NextResponse, type NextRequest } from "next/server";
import { getActivities } from "@/lib/garmin/client";
import { loadStore, updateStore } from "@/lib/garmin/store";
import type { PingNotification } from "@/lib/garmin/types";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as
    | { activities?: PingNotification[]; activityDetails?: PingNotification[] }
    | PingNotification[];

  const notifications = Array.isArray(body)
    ? body
    : [...(body.activities ?? []), ...(body.activityDetails ?? [])];

  const store = await loadStore();
  if (!store.user) return NextResponse.json({ ok: true, skipped: "no user connected" });

  const token = store.user.accessToken;
  const secret = store.user.accessTokenSecret;

  for (const n of notifications) {
    const activities = await getActivities(token, secret, n.uploadStartTimeInSeconds, n.uploadEndTimeInSeconds);
    await updateStore((s) => {
      s.activities = [...activities, ...s.activities].slice(0, 200);
    });
  }

  return NextResponse.json({ ok: true });
}
