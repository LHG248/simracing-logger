import Link from "next/link";

export function TelemetryTabs({ current }: { current: "laps" | "setup" }) {
  return (
    <nav className="tabs" aria-label="Telemetry">
      <Link href="/telemetry" aria-current={current === "laps" ? "page" : undefined}>My laps</Link>
      <Link href="/telemetry/setup" aria-current={current === "setup" ? "page" : undefined}>Set up the app</Link>
    </nav>
  );
}
