import { Suspense } from "react";
import { CallbackCode } from "./code";

export default function TelemetryCallback() {
  return (
    <main className="band"><div className="wrap" style={{ maxWidth: 620 }}>
      <h1>Connect the telemetry app</h1>
      <Suspense fallback={<p className="sub">Loading your code…</p>}>
        <CallbackCode />
      </Suspense>
    </div></main>
  );
}
