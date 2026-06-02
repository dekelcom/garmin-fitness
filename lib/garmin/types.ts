export type DailySummary = {
  summaryId: string;
  calendarDate: string;
  steps: number;
  distanceInMeters: number;
  activeKilocalories: number;
  restingHeartRateInBeatsPerMinute: number;
  averageStressLevel: number;
  durationInSeconds: number;
};

export type SleepSummary = {
  summaryId: string;
  calendarDate: string;
  durationInSeconds: number;
  deepSleepDurationInSeconds: number;
  lightSleepDurationInSeconds: number;
  remSleepInSeconds: number;
  awakeDurationInSeconds: number;
  sleepScore?: number;
};

export type ActivitySummary = {
  summaryId: string;
  activityId: string;
  activityType: string;
  startTimeInSeconds: number;
  durationInSeconds: number;
  distanceInMeters: number;
  averageHeartRateInBeatsPerMinute?: number;
  averageSpeedInMetersPerSecond?: number;
  activeKilocalories?: number;
  deviceName?: string;
};

export type WorkoutStep = {
  type: "WARMUP" | "INTERVAL" | "RECOVERY" | "REST" | "COOLDOWN";
  durationType: "TIME" | "DISTANCE" | "OPEN";
  durationValue?: number;
  targetType?: "HEART_RATE" | "PACE" | "POWER" | "OPEN";
  targetLow?: number;
  targetHigh?: number;
  description?: string;
};

export type Workout = {
  workoutName: string;
  description?: string;
  sport: "RUNNING" | "CYCLING" | "SWIMMING" | "STRENGTH_TRAINING" | "GENERIC";
  steps: WorkoutStep[];
};

export type CoursePoint = {
  lat: number;
  lng: number;
  elevationInMeters?: number;
  distanceFromStartInMeters: number;
};

export type Course = {
  courseName: string;
  description?: string;
  sport: "RUNNING" | "CYCLING" | "HIKING";
  points: CoursePoint[];
};

export type PingNotification = {
  callbackURL: string;
  userId: string;
  uploadStartTimeInSeconds: number;
  uploadEndTimeInSeconds: number;
};
