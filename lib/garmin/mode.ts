export type Mode = "bridge" | "mock" | "oauth";

export function currentMode(): Mode {
  if (process.env.GARMIN_BRIDGE_URL) return "bridge";
  if (process.env.MOCK_MODE === "1") return "mock";
  return "oauth";
}

export function bridgeOrMock(): boolean {
  const m = currentMode();
  return m === "bridge" || m === "mock";
}
