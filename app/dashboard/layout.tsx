import { Nav } from "@/components/Nav";
import { loadStore } from "@/lib/garmin/store";
import Link from "next/link";
import type { ReactNode } from "react";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const store = await loadStore();
  const connected = Boolean(store.user);
  const mock = process.env.MOCK_MODE === "1";
  return (
    <main>
      <Nav connected={connected} />
      <div className="mx-auto max-w-6xl px-6 py-10">
        {!connected && !mock ? (
          <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-6">
            <p className="font-medium">Not connected to Garmin.</p>
            <p className="mt-1 text-sm text-white/70">
              Visit{" "}
              <Link href="/" className="text-amber-300 underline">
                the landing page
              </Link>{" "}
              and click <em>Connect Garmin Connect</em>, or set <code>MOCK_MODE=1</code> to view
              fixture data.
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </main>
  );
}
