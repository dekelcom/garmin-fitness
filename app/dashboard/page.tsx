import { getDailies, getSleeps } from "@/lib/garmin/client";
import { loadStore } from "@/lib/garmin/store";

export const dynamic = "force-dynamic";

function hours(seconds: number) {
  return (seconds / 3600).toFixed(1);
}

export default async function HealthPage() {
  const store = await loadStore();
  const token = store.user?.accessToken || "";
  const secret = store.user?.accessTokenSecret || "";
  const end = Math.floor(Date.now() / 1000);
  const start = end - 14 * 86400;

  const [dailies, sleeps] = await Promise.all([
    getDailies(token, secret, start, end),
    getSleeps(token, secret, start, end),
  ]);

  const latest = dailies[0];
  const latestSleep = sleeps[0];

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-semibold">Health overview</h1>
        <p className="mt-2 text-white/70">Last 14 days from the Garmin Health API.</p>
      </header>

      <section className="grid gap-4 md:grid-cols-4">
        <Stat label="Steps today" value={latest?.steps.toLocaleString() ?? "—"} />
        <Stat
          label="Resting HR"
          value={latest ? `${latest.restingHeartRateInBeatsPerMinute} bpm` : "—"}
        />
        <Stat
          label="Active kcal"
          value={latest ? latest.activeKilocalories.toLocaleString() : "—"}
        />
        <Stat
          label="Last night sleep"
          value={latestSleep ? `${hours(latestSleep.durationInSeconds)} h` : "—"}
          sub={latestSleep?.sleepScore ? `Score ${latestSleep.sleepScore}` : undefined}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Daily summaries</h2>
        <div className="overflow-hidden rounded-lg border border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-left text-xs uppercase text-white/60">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Steps</th>
                <th className="px-4 py-2">Distance (km)</th>
                <th className="px-4 py-2">Active kcal</th>
                <th className="px-4 py-2">Resting HR</th>
                <th className="px-4 py-2">Stress</th>
              </tr>
            </thead>
            <tbody>
              {dailies.map((d) => (
                <tr key={d.summaryId} className="border-t border-white/5">
                  <td className="px-4 py-2 font-medium">{d.calendarDate}</td>
                  <td className="px-4 py-2">{d.steps.toLocaleString()}</td>
                  <td className="px-4 py-2">{(d.distanceInMeters / 1000).toFixed(2)}</td>
                  <td className="px-4 py-2">{d.activeKilocalories.toLocaleString()}</td>
                  <td className="px-4 py-2">{d.restingHeartRateInBeatsPerMinute}</td>
                  <td className="px-4 py-2">{d.averageStressLevel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Sleep</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {sleeps.slice(0, 6).map((s) => (
            <div key={s.summaryId} className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-medium">{s.calendarDate}</span>
                <span className="text-sm text-white/60">{hours(s.durationInSeconds)} h</span>
              </div>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/10">
                <span
                  className="bg-indigo-500"
                  style={{ width: `${(s.deepSleepDurationInSeconds / s.durationInSeconds) * 100}%` }}
                />
                <span
                  className="bg-sky-400"
                  style={{ width: `${(s.lightSleepDurationInSeconds / s.durationInSeconds) * 100}%` }}
                />
                <span
                  className="bg-emerald-400"
                  style={{ width: `${(s.remSleepInSeconds / s.durationInSeconds) * 100}%` }}
                />
                <span
                  className="bg-amber-400"
                  style={{ width: `${(s.awakeDurationInSeconds / s.durationInSeconds) * 100}%` }}
                />
              </div>
              <div className="mt-2 flex gap-4 text-xs text-white/60">
                <span>Deep {hours(s.deepSleepDurationInSeconds)}h</span>
                <span>Light {hours(s.lightSleepDurationInSeconds)}h</span>
                <span>REM {hours(s.remSleepInSeconds)}h</span>
                <span>Awake {hours(s.awakeDurationInSeconds)}h</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-wide text-white/60">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-white/50">{sub}</div>}
    </div>
  );
}
