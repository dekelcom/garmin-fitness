import { NextResponse } from "next/server";
import { getActivities } from "@/lib/garmin/client";
import { loadStore } from "@/lib/garmin/store";

export async function GET() {
  const store = await loadStore();
  const token = store.user?.accessToken || "";
  const secret = store.user?.accessTokenSecret || "";
  const end = Math.floor(Date.now() / 1000);
  const start = end - 30 * 86400;
  const activities = await getActivities(token, secret, start, end);
  return NextResponse.json({ activities });
}
