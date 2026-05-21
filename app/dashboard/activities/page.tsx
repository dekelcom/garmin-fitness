import { getActivities } from "@/lib/garmin/client";
import { loadStore } from "@/lib/garmin/store";

export const dynamic = "force-dynamic";

function fmtDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fmtPace(speed?: number) {
  if (!speed) return "—";
  const secPerKm = 1000 / speed;
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${s.toString().padStart(2, "0")} /km`;
}

export default async function ActivitiesPage() {
  const store = await loadStore();
  const token = store.user?.accessToken || "";
  const secret = store.user?.accessTokenSecret || "";
  const end = Math.floor(Date.now() / 1000);
  const start = end - 30 * 86400;

  const activities = await getActivities(token, secret, start, end);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold">Activities</h1>
        <p className="mt-2 text-white/70">Last 30 days from the Garmin Activity API.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {activities.map((a) => (
          <article
            key={a.summaryId}
            className="rounded-lg border border-white/10 bg-white/5 p-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs uppercase tracking-wide text-garmin-blue">
                  {a.activityType.replace("_", " ").toLowerCase()}
                </div>
                <div className="mt-1 text-lg font-semibold">
                  {new Date(a.startTimeInSeconds * 1000).toLocaleString()}
                </div>
              </div>
              {a.deviceName && (
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-white/60">
                  {a.deviceName}
                </span>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-4 gap-3 text-sm">
              <Field label="Duration" value={fmtDuration(a.durationInSeconds)} />
              <Field label="Distance" value={`${(a.distanceInMeters / 1000).toFixed(2)} km`} />
              <Field label="Avg HR" value={a.averageHeartRateInBeatsPerMinute ? `${a.averageHeartRateInBeatsPerMinute} bpm` : "—"} />
              <Field label="Pace" value={fmtPace(a.averageSpeedInMetersPerSecond)} />
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase text-white/50">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
