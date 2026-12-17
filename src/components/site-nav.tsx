"use client";

import Link from "next/link";
import { useStore } from "./store-provider";

export function SiteNav() {
  const { cloud, session, signOut } = useStore();
  return (
    <div className="site">
      <Link href="/" className="brand"><i aria-hidden="true" /> Sim-Racing Manager</Link>
      <nav>
        <Link href="/">My careers</Link>
        <Link href="/setups">Setups</Link>
        <Link href="/telemetry">Telemetry</Link>
        {cloud ? (
          session ? <button type="button" onClick={signOut}>Sign out</button> : <Link href="/login">Sign in</Link>
        ) : (
          <span className="mode" title="Add Supabase keys to save to an account">Saved in this browser</span>
        )}
      </nav>
    </div>
  );
}
