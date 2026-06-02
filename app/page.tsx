import Link from "next/link";
import { Nav } from "@/components/Nav";
import { currentMode } from "@/lib/garmin/mode";
import { loadStore } from "@/lib/garmin/store";

const features = [
  {
    title: "Health API",
    body: "Daily steps, heart rate, sleep stages, stress, calories — pulled on push notification from Garmin's wellness backend.",
    href: "/dashboard",
    cta: "View health data",
  },
  {
    title: "Activity API",
    body: "Workouts captured by 30+ activity types with GPS, lap splits, heart-rate zones and device metadata.",
    href: "/dashboard/activities",
    cta: "View activities",
  },
  {
    title: "Training API",
    body: "Author structured workouts and ship them to the user's Garmin account so they appear on the device.",
    href: "/dashboard/workouts",
    cta: "Push a workout",
  },
  {
    title: "Courses API",
    body: "Send GPS courses with elevation and waypoints to compatible devices for turn-by-turn navigation.",
    href: "/dashboard/courses",
    cta: "Push a course",
  },
];

export default async function Home() {
  const store = await loadStore();
  const mode = currentMode();
  const connected = Boolean(store.user) || mode !== "oauth";

  return (
    <main>
      <Nav connected={connected} />
      <section className="mx-auto max-w-6xl px-6 pb-20 pt-24">
        <div className="max-w-3xl">
          <p className="mb-3 inline-block rounded-full bg-garmin-blue/15 px-3 py-1 text-xs font-medium text-garmin-blue">
            Garmin Connect Developer Program
          </p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight">
            See your Garmin data, push workouts and courses back to your watch.
          </h1>
          <p className="mt-5 text-lg text-white/70">
            A reference integration over Garmin's cloud-to-cloud APIs. Sign in with Garmin Connect, then
            this app receives push notifications, fetches the data, and visualises it.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {connected ? (
              <Link
                href="/dashboard"
                className="rounded-md bg-garmin-blue px-5 py-3 font-medium hover:bg-garmin-blue/90"
              >
                Open dashboard
              </Link>
            ) : (
              <a
                href="/api/auth/start"
                className="rounded-md bg-garmin-blue px-5 py-3 font-medium hover:bg-garmin-blue/90"
              >
                Connect Garmin Connect
              </a>
            )}
            <a
              href="https://developer.garmin.com/gc-developer-program/overview/"
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-white/15 px-5 py-3 font-medium hover:bg-white/5"
            >
              Program overview ↗
            </a>
          </div>
          {mode === "mock" && (
            <p className="mt-4 text-sm text-amber-300/90">
              MOCK_MODE is on — pages render fixture data. Unset <code>MOCK_MODE</code> after your
              Garmin developer credentials are approved, or set <code>GARMIN_BRIDGE_URL</code> to
              use the Python sidecar against your real account.
            </p>
          )}
          {mode === "bridge" && (
            <p className="mt-4 text-sm text-emerald-300/90">
              Bridge mode — talking to the local <code>garmin-bridge</code> service with your real
              Garmin account. Outbound courses fall back to a not-supported response.
            </p>
          )}
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-2">
          {features.map((f) => (
            <Link
              key={f.title}
              href={f.href}
              className="group rounded-xl border border-white/10 bg-white/5 p-6 transition hover:border-garmin-blue/60 hover:bg-white/[0.08]"
            >
              <h2 className="text-xl font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm text-white/70">{f.body}</p>
              <span className="mt-4 inline-block text-sm font-medium text-garmin-blue group-hover:underline">
                {f.cta} →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
