"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useStore, useCanUse } from "./store-provider";
import { game, type GameDef } from "@/lib/domain/games";
import { careerStats, type CareerStats } from "@/lib/domain/stats";
import { inOrder } from "@/lib/domain/scoring";
import type { Career, NewRace, Race } from "@/lib/domain/types";

interface CareerCtx {
  career: Career;
  g: GameDef;
  races: Race[];
  stats: CareerStats;
  addRace: (r: NewRace) => Promise<Race>;
  deleteRace: (id: string) => Promise<void>;
  deleteCareer: () => Promise<void>;
}

const Ctx = createContext<CareerCtx | null>(null);

export function CareerProvider({ id, children }: { id: string; children: React.ReactNode }) {
  const { store } = useStore();
  const canUse = useCanUse();
  const [career, setCareer] = useState<Career | null | undefined>(undefined);
  const [races, setRaces] = useState<Race[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!canUse) return;
    Promise.all([store.getCareer(id), store.listRaces(id)])
      .then(([c, rs]) => { setCareer(c); setRaces(inOrder(rs)); })
      .catch((e) => setErr(String(e.message ?? e)));
  }, [store, id, canUse]);

  const addRace = useCallback(async (r: NewRace) => {
    const [added] = await store.addRaces([r]);
    setRaces((rs) => inOrder([...rs, added]));
    return added;
  }, [store]);
  const deleteRace = useCallback(async (rid: string) => {
    await store.deleteRace(rid);
    setRaces((rs) => rs.filter((r) => r.id !== rid));
  }, [store]);
  const deleteCareer = useCallback(() => store.deleteCareer(id), [store, id]);

  const value = useMemo(() => {
    if (!career) return null;
    const g = game(career.gameId);
    return { career, g, races, stats: careerStats(g, races, career.driverName), addRace, deleteRace, deleteCareer };
  }, [career, races, addRace, deleteRace, deleteCareer]);

  if (err) return <main className="band"><div className="wrap"><p className="error">{err}</p></div></main>;
  if (!canUse) return <main className="band"><div className="wrap"><p className="meta">Sign in to see this career.</p></div></main>;
  if (career === undefined) return <main className="band"><div className="wrap"><p className="meta">Loading career…</p></div></main>;
  if (!value) return <main className="band"><div className="wrap"><p className="meta">This career doesn&apos;t exist, or isn&apos;t yours.</p></div></main>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCareer(): CareerCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCareer must be used inside CareerProvider");
  return c;
}
