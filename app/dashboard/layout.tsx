import { Nav } from "@/components/Nav";
import { bridgeOrMock } from "@/lib/garmin/mode";
import { loadStore } from "@/lib/garmin/store";
import Link from "next/link";
import type { ReactNode } from "react";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const store = await loadStore();
  const connected = Boolean(store.user) || bridgeOrMock();
  return (
    <main>
      <Nav connected={connected} />
      <div className="mx-auto max-w-6xl px-6 py-10">
        {!connected ? (
          <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-6">
            <p className="font-medium">Not connected to Garmin.</p>
            <p className="mt-1 text-sm text-white/70">
              Visit{" "}
              <Link href="/" className="text-amber-300 underline">
                the landing page
              </Link>{" "}
              and click <em>Connect Garmin Connect</em>, set <code>GARMIN_BRIDGE_URL</code> to
              point at the Python sidecar, or set <code>MOCK_MODE=1</code> for fixture data.
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </main>
  );
}
