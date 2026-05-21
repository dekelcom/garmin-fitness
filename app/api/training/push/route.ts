import { NextResponse, type NextRequest } from "next/server";
import { pushWorkout } from "@/lib/garmin/client";
import { loadStore, updateStore } from "@/lib/garmin/store";
import type { Workout } from "@/lib/garmin/types";

export async function POST(req: NextRequest) {
  const store = await loadStore();
  if (!store.user) {
    return NextResponse.json({ error: "Not connected to Garmin." }, { status: 401 });
  }
  const workout = (await req.json()) as Workout;
  const result = await pushWorkout(store.user.accessToken, store.user.accessTokenSecret, workout);
  await updateStore((s) => {
    s.pushed.workouts = [
      { workoutName: workout.workoutName, pushedAt: Date.now() },
      ...s.pushed.workouts,
    ].slice(0, 50);
  });
  return NextResponse.json(result);
}
