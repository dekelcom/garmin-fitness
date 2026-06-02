import Link from "next/link";

export function Nav({ connected }: { connected: boolean }) {
  return (
    <nav className="border-b border-white/10 bg-garmin-dark/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="inline-block h-6 w-6 rounded-full bg-garmin-blue" />
          Garmin Fitness
        </Link>
        <div className="flex items-center gap-6 text-sm text-white/80">
          <Link href="/dashboard" className="hover:text-white">Health</Link>
          <Link href="/dashboard/activities" className="hover:text-white">Activities</Link>
          <Link href="/dashboard/workouts" className="hover:text-white">Push workout</Link>
          <Link href="/dashboard/courses" className="hover:text-white">Push course</Link>
          {connected ? (
            <form action="/api/auth/logout" method="post">
              <button className="rounded bg-white/10 px-3 py-1 hover:bg-white/20">Disconnect</button>
            </form>
          ) : (
            <a
              href="/api/auth/start"
              className="rounded bg-garmin-blue px-3 py-1 font-medium hover:bg-garmin-blue/90"
            >
              Connect Garmin
            </a>
          )}
        </div>
      </div>
    </nav>
  );
}
