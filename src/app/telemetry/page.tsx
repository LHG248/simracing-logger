import type { Metadata } from "next";
import { Laps } from "./laps";

export const metadata: Metadata = { title: "Telemetry" };

export default function TelemetryPage() {
  return <Laps />;
}
