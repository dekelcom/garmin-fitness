import type { ActivitySummary, DailySummary, SleepSummary } from "./types";

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

const epochDaysAgo = (n: number) => Math.floor(Date.now() / 1000) - n * 86400;

export const mockDailies: DailySummary[] = Array.from({ length: 14 }, (_, i) => ({
  summaryId: `dly-${i}`,
  calendarDate: daysAgo(i),
  steps: 6500 + Math.round(Math.sin(i) * 2200 + Math.random() * 1500),
  distanceInMeters: 5200 + Math.round(Math.cos(i) * 1800),
  activeKilocalories: 480 + Math.round(Math.random() * 220),
  restingHeartRateInBeatsPerMinute: 54 + Math.round(Math.random() * 6),
  averageStressLevel: 25 + Math.round(Math.random() * 20),
  durationInSeconds: 86400,
}));

export const mockSleeps: SleepSummary[] = Array.from({ length: 14 }, (_, i) => ({
  summaryId: `slp-${i}`,
  calendarDate: daysAgo(i),
  durationInSeconds: 24000 + Math.round(Math.random() * 4000),
  deepSleepDurationInSeconds: 4200 + Math.round(Math.random() * 1500),
  lightSleepDurationInSeconds: 14000 + Math.round(Math.random() * 2000),
  remSleepInSeconds: 4800 + Math.round(Math.random() * 1500),
  awakeDurationInSeconds: 600 + Math.round(Math.random() * 600),
  sleepScore: 70 + Math.round(Math.random() * 25),
}));

const activityTypes = ["RUNNING", "CYCLING", "STRENGTH_TRAINING", "HIKING", "SWIMMING"];

export const mockActivities: ActivitySummary[] = Array.from({ length: 12 }, (_, i) => ({
  summaryId: `act-${i}`,
  activityId: `${1_000_000 + i}`,
  activityType: activityTypes[i % activityTypes.length],
  startTimeInSeconds: epochDaysAgo(i),
  durationInSeconds: 1800 + Math.round(Math.random() * 3600),
  distanceInMeters: 5000 + Math.round(Math.random() * 12000),
  averageHeartRateInBeatsPerMinute: 130 + Math.round(Math.random() * 30),
  averageSpeedInMetersPerSecond: 2.8 + Math.random() * 1.6,
  activeKilocalories: 380 + Math.round(Math.random() * 500),
  deviceName: i % 2 === 0 ? "fenix 7" : "Forerunner 965",
}));
