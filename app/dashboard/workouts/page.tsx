"use client";

import { useState } from "react";

const example = {
  workoutName: "Threshold intervals",
  description: "5x4 min at threshold pace, 2 min jog recovery.",
  sport: "RUNNING",
  steps: [
    { type: "WARMUP", durationType: "TIME", durationValue: 900, targetType: "OPEN" },
    { type: "INTERVAL", durationType: "TIME", durationValue: 240, targetType: "HEART_RATE", targetLow: 160, targetHigh: 170 },
    { type: "RECOVERY", durationType: "TIME", durationValue: 120, targetType: "OPEN" },
    { type: "INTERVAL", durationType: "TIME", durationValue: 240, targetType: "HEART_RATE", targetLow: 160, targetHigh: 170 },
    { type: "RECOVERY", durationType: "TIME", durationValue: 120, targetType: "OPEN" },
    { type: "INTERVAL", durationType: "TIME", durationValue: 240, targetType: "HEART_RATE", targetLow: 160, targetHigh: 170 },
    { type: "COOLDOWN", durationType: "TIME", durationValue: 600, targetType: "OPEN" },
  ],
};

export default function WorkoutsPage() {
  const [json, setJson] = useState(JSON.stringify(example, null, 2));
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setStatus(null);
    try {
      const body = JSON.parse(json);
      const res = await fetch("/api/training/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setStatus(res.ok ? `Pushed: workoutId ${data.workoutId}` : `Error: ${data.error ?? res.status}`);
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold">Push a workout</h1>
        <p className="mt-2 text-white/70">
          Sent via the Garmin Training API. Once delivered, the workout appears on the user's watch
          and in Garmin Connect.
        </p>
      </header>

      <textarea
        value={json}
        onChange={(e) => setJson(e.target.value)}
        rows={22}
        className="w-full rounded-lg border border-white/10 bg-black/40 p-4 font-mono text-sm text-emerald-100 outline-none focus:border-garmin-blue"
      />
      <div className="flex items-center gap-3">
        <button
          onClick={submit}
          disabled={busy}
          className="rounded-md bg-garmin-blue px-5 py-2 font-medium hover:bg-garmin-blue/90 disabled:opacity-50"
        >
          {busy ? "Pushing…" : "Push workout"}
        </button>
        {status && <span className="text-sm text-white/80">{status}</span>}
      </div>
    </div>
  );
}
