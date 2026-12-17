"use client";

import { useParams } from "next/navigation";
import { CareerProvider } from "./career-context";
import { CareerHeader } from "./career-header";

export function CareerShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <CareerProvider id={id}>
      <CareerHeader />
      <main className="band"><div className="wrap">{children}</div></main>
    </CareerProvider>
  );
}
