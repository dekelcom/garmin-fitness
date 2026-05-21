import { NextResponse, type NextRequest } from "next/server";
import { pushCourse } from "@/lib/garmin/client";
import { loadStore, updateStore } from "@/lib/garmin/store";
import type { Course } from "@/lib/garmin/types";

export async function POST(req: NextRequest) {
  const store = await loadStore();
  if (!store.user) {
    return NextResponse.json({ error: "Not connected to Garmin." }, { status: 401 });
  }
  const course = (await req.json()) as Course;
  const result = await pushCourse(store.user.accessToken, store.user.accessTokenSecret, course);
  await updateStore((s) => {
    s.pushed.courses = [
      { courseName: course.courseName, pushedAt: Date.now() },
      ...s.pushed.courses,
    ].slice(0, 50);
  });
  return NextResponse.json(result);
}
