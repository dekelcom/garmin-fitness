import { NextResponse } from "next/server";
import { updateStore } from "@/lib/garmin/store";

export async function POST() {
  await updateStore((s) => {
    delete s.user;
  });
  const base = process.env.APP_BASE_URL || "http://localhost:3000";
  return NextResponse.redirect(base, { status: 303 });
}
