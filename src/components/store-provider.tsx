"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { localStore } from "@/lib/store/local";
import { cloudStore } from "@/lib/store/cloud";
import type { Store } from "@/lib/store/types";

interface Ctx {
  store: Store;
  /** Cloud mode only: null until signed in. Local mode is always "signed in". */
  session: Session | null;
  ready: boolean;
  cloud: boolean;
  signOut: () => Promise<void>;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const sb = supabase();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!sb);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const value = useMemo<Ctx>(() => ({
    store: sb ? cloudStore(sb) : localStore,
    session,
    ready,
    cloud: !!sb,
    signOut: async () => { await sb?.auth.signOut(); },
  }), [sb, session, ready]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore must be used inside StoreProvider");
  return c;
}

/** True when the user can read and write data (local mode, or signed in). */
export function useCanUse(): boolean {
  const { cloud, session, ready } = useStore();
  return ready && (!cloud || !!session);
}
