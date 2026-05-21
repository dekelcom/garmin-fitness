import fs from "node:fs/promises";
import path from "node:path";
import type { ActivitySummary, DailySummary, SleepSummary } from "./types";

const DATA_DIR = process.env.DATA_DIR || ".data";

type Store = {
  user?: {
    userId: string;
    accessToken: string;
    accessTokenSecret: string;
    connectedAt: number;
  };
  requestTokens: Record<string, { tokenSecret: string; createdAt: number }>;
  health: {
    dailies: DailySummary[];
    sleeps: SleepSummary[];
  };
  activities: ActivitySummary[];
  pushed: {
    workouts: { workoutName: string; pushedAt: number }[];
    courses: { courseName: string; pushedAt: number }[];
  };
};

const empty: Store = {
  requestTokens: {},
  health: { dailies: [], sleeps: [] },
  activities: [],
  pushed: { workouts: [], courses: [] },
};

const file = () => path.join(process.cwd(), DATA_DIR, "store.json");

export async function loadStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(file(), "utf8");
    return { ...empty, ...JSON.parse(raw) };
  } catch {
    return structuredClone(empty);
  }
}

export async function saveStore(s: Store): Promise<void> {
  await fs.mkdir(path.dirname(file()), { recursive: true });
  await fs.writeFile(file(), JSON.stringify(s, null, 2));
}

export async function updateStore(fn: (s: Store) => void | Promise<void>): Promise<Store> {
  const s = await loadStore();
  await fn(s);
  await saveStore(s);
  return s;
}
