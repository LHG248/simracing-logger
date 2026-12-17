import { Suspense } from "react";
import { CareerShell } from "@/components/career-shell";

export default function CareerLayout({ children }: LayoutProps<"/career/[id]">) {
  return (
    <Suspense fallback={<main className="band"><div className="wrap"><p className="meta">Loading career…</p></div></main>}>
      <CareerShell>{children}</CareerShell>
    </Suspense>
  );
}
