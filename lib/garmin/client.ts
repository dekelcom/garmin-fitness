import { GARMIN_API_BASE, authHeader, type OAuthCredentials } from "./oauth";
import type { ActivitySummary, Course, DailySummary, SleepSummary, Workout } from "./types";

/**
 * Data source priority:
 *   1. GARMIN_BRIDGE_URL set  → talk to the Python sidecar (unofficial client).
 *   2. MOCK_MODE=1            → return fixture data.
 *   3. otherwise              → talk to the official Garmin Connect Developer
 *                                Program APIs using OAuth 1.0a.
 */
function bridgeUrl(): string | null {
  const u = process.env.GARMIN_BRIDGE_URL;
  return u && u.length > 0 ? u.replace(/\/$/, "") : null;
}

function isMock() {
  return process.env.MOCK_MODE === "1";
}

async function bridgeGet<T>(path: string): Promise<T> {
  const res = await fetch(`${bridgeUrl()}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`bridge GET ${path} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function bridgePost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${bridgeUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`bridge POST ${path} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

function creds(token: string, tokenSecret: string): OAuthCredentials {
  return {
    consumerKey: process.env.GARMIN_CONSUMER_KEY || "",
    consumerSecret: process.env.GARMIN_CONSUMER_SECRET || "",
    token,
    tokenSecret,
  };
}

async function signedGet<T>(url: string, query: Record<string, string>, token: string, tokenSecret: string): Promise<T> {
  const c = creds(token, tokenSecret);
  const header = authHeader({ method: "GET", url, query, creds: c });
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${url}?${qs}`, { headers: { Authorization: header } });
  if (!res.ok) throw new Error(`Garmin GET ${url} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function signedPost<T>(url: string, body: unknown, token: string, tokenSecret: string): Promise<T> {
  const c = creds(token, tokenSecret);
  const header = authHeader({ method: "POST", url, creds: c });
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: header, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Garmin POST ${url} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

const HEALTH = `${GARMIN_API_BASE}/wellness-api/rest`;
const ACTIVITY = `${GARMIN_API_BASE}/wellness-api/rest/activityDetails`;
const TRAINING = `${GARMIN_API_BASE}/training-api/workout`;
const COURSES = `${GARMIN_API_BASE}/training-api/course`;

function rangeDays(startEpoch: number, endEpoch: number): number {
  return Math.max(1, Math.ceil((endEpoch - startEpoch) / 86400));
}

export async function getDailies(
  token: string,
  tokenSecret: string,
  startEpoch: number,
  endEpoch: number,
): Promise<DailySummary[]> {
  if (bridgeUrl()) return bridgeGet<DailySummary[]>(`/health/dailies?days=${rangeDays(startEpoch, endEpoch)}`);
  if (isMock()) return (await import("./mock")).mockDailies;
  return signedGet<DailySummary[]>(
    `${HEALTH}/dailies`,
    { uploadStartTimeInSeconds: String(startEpoch), uploadEndTimeInSeconds: String(endEpoch) },
    token,
    tokenSecret,
  );
}

export async function getSleeps(
  token: string,
  tokenSecret: string,
  startEpoch: number,
  endEpoch: number,
): Promise<SleepSummary[]> {
  if (bridgeUrl()) return bridgeGet<SleepSummary[]>(`/health/sleeps?days=${rangeDays(startEpoch, endEpoch)}`);
  if (isMock()) return (await import("./mock")).mockSleeps;
  return signedGet<SleepSummary[]>(
    `${HEALTH}/sleeps`,
    { uploadStartTimeInSeconds: String(startEpoch), uploadEndTimeInSeconds: String(endEpoch) },
    token,
    tokenSecret,
  );
}

export async function getActivities(
  token: string,
  tokenSecret: string,
  startEpoch: number,
  endEpoch: number,
): Promise<ActivitySummary[]> {
  if (bridgeUrl()) return bridgeGet<ActivitySummary[]>(`/activities?days=${rangeDays(startEpoch, endEpoch)}`);
  if (isMock()) return (await import("./mock")).mockActivities;
  return signedGet<ActivitySummary[]>(
    ACTIVITY,
    { uploadStartTimeInSeconds: String(startEpoch), uploadEndTimeInSeconds: String(endEpoch) },
    token,
    tokenSecret,
  );
}

export async function pushWorkout(
  token: string,
  tokenSecret: string,
  workout: Workout,
): Promise<{ workoutId: string }> {
  if (bridgeUrl()) return bridgePost<{ workoutId: string }>("/workouts", workout);
  if (isMock()) return { workoutId: `mock-${Date.now()}` };
  return signedPost<{ workoutId: string }>(TRAINING, workout, token, tokenSecret);
}

export async function pushCourse(
  token: string,
  tokenSecret: string,
  course: Course,
): Promise<{ courseId: string }> {
  if (bridgeUrl()) return bridgePost<{ courseId: string }>("/courses", course);
  if (isMock()) return { courseId: `mock-${Date.now()}` };
  return signedPost<{ courseId: string }>(COURSES, course, token, tokenSecret);
}
