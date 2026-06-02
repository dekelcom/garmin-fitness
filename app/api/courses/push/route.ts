import { NextResponse, type NextRequest } from "next/server";
import { pushCourse } from "@/lib/garmin/client";
import { bridgeOrMock } from "@/lib/garmin/mode";
import { loadStore, updateStore } from "@/lib/garmin/store";
import type { Course } from "@/lib/garmin/types";

export async function POST(req: NextRequest) {
  const store = await loadStore();
  if (!store.user && !bridgeOrMock()) {
    return NextResponse.json({ error: "Not connected to Garmin." }, { status: 401 });
  }
  const course = (await req.json()) as Course;
  const token = store.user?.accessToken ?? "";
  const secret = store.user?.accessTokenSecret ?? "";
  const result = await pushCourse(token, secret, course);
  await updateStore((s) => {
    s.pushed.courses = [
      { courseName: course.courseName, pushedAt: Date.now() },
      ...s.pushed.courses,
    ].slice(0, 50);
  });
  return NextResponse.json(result);
}
