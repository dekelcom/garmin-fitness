import { GARMIN_API_BASE, authHeader, type OAuthCredentials } from "./oauth";
import type { ActivitySummary, Course, DailySummary, SleepSummary, Workout } from "./types";

function isMock() {
  return process.env.MOCK_MODE === "1";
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

export async function getDailies(
  token: string,
  tokenSecret: string,
  startEpoch: number,
  endEpoch: number,
): Promise<DailySummary[]> {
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
  if (isMock()) return { workoutId: `mock-${Date.now()}` };
  return signedPost<{ workoutId: string }>(TRAINING, workout, token, tokenSecret);
}

export async function pushCourse(
  token: string,
  tokenSecret: string,
  course: Course,
): Promise<{ courseId: string }> {
  if (isMock()) return { courseId: `mock-${Date.now()}` };
  return signedPost<{ courseId: string }>(COURSES, course, token, tokenSecret);
}
