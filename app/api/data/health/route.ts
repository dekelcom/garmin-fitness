import { NextResponse } from "next/server";
import { getDailies, getSleeps } from "@/lib/garmin/client";
import { loadStore } from "@/lib/garmin/store";

export async function GET() {
  const store = await loadStore();
  const token = store.user?.accessToken || "";
  const secret = store.user?.accessTokenSecret || "";
  const end = Math.floor(Date.now() / 1000);
  const start = end - 14 * 86400;
  const [dailies, sleeps] = await Promise.all([
    getDailies(token, secret, start, end),
    getSleeps(token, secret, start, end),
  ]);
  return NextResponse.json({ dailies, sleeps });
}
