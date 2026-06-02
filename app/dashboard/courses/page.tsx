"use client";

import { useState } from "react";

const example = {
  courseName: "Morning loop",
  description: "5 km neighbourhood loop with a small climb.",
  sport: "RUNNING",
  points: [
    { lat: 32.0853, lng: 34.7818, elevationInMeters: 12, distanceFromStartInMeters: 0 },
    { lat: 32.0867, lng: 34.7831, elevationInMeters: 14, distanceFromStartInMeters: 320 },
    { lat: 32.0881, lng: 34.7857, elevationInMeters: 22, distanceFromStartInMeters: 980 },
    { lat: 32.0892, lng: 34.7889, elevationInMeters: 31, distanceFromStartInMeters: 1640 },
    { lat: 32.0875, lng: 34.7912, elevationInMeters: 28, distanceFromStartInMeters: 2310 },
    { lat: 32.0852, lng: 34.7895, elevationInMeters: 18, distanceFromStartInMeters: 3050 },
    { lat: 32.0853, lng: 34.7818, elevationInMeters: 12, distanceFromStartInMeters: 4900 },
  ],
};

export default function CoursesPage() {
  const [json, setJson] = useState(JSON.stringify(example, null, 2));
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setStatus(null);
    try {
      const body = JSON.parse(json);
      const res = await fetch("/api/courses/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setStatus(res.ok ? `Pushed: courseId ${data.courseId}` : `Error: ${data.error ?? res.status}`);
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold">Push a course</h1>
        <p className="mt-2 text-white/70">
          Sent via the Garmin Courses API. Compatible devices will sync the route for turn-by-turn
          navigation.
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
          {busy ? "Pushing…" : "Push course"}
        </button>
        {status && <span className="text-sm text-white/80">{status}</span>}
      </div>
    </div>
  );
}
