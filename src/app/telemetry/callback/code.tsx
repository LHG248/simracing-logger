"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function CallbackCode() {
  const code = useSearchParams().get("code");
  const [copied, setCopied] = useState(false);
  if (!code) return <p className="sub">This link has no code. Start the sign-in again from the telemetry app.</p>;
  return (
    <>
      <p className="sub">Copy this code and paste it into the telemetry app. It only works in the app that asked for it, and only once.</p>
      <div className="card" style={{ marginTop: 20, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <code style={{ fontSize: 20, fontWeight: 700, overflowWrap: "anywhere", flex: "1 1 260px" }}>{code}</code>
        <button className="btn" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
        }}>{copied ? "Copied" : "Copy code"}</button>
      </div>
    </>
  );
}
