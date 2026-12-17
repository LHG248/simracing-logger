import type { Metadata } from "next";
import { Suspense } from "react";
import { Compare } from "./compare";

export const metadata: Metadata = { title: "Compare laps" };

export default function ComparePage() {
  return (
    <Suspense fallback={<main className="band"><div className="wrap"><p className="meta">Loading laps…</p></div></main>}>
      <Compare />
    </Suspense>
  );
}
