"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCanUse, useStore } from "@/components/store-provider";
import { GAME_LIST, game, type GameId } from "@/lib/domain/games";
import { sampleCareerRaces } from "@/lib/domain/sample";
import type { Career } from "@/lib/domain/types";

export default function Home() {
  const { store, cloud, ready } = useStore();
  const canUse = useCanUse();
  const router = useRouter();
  const [careers, setCareers] = useState<Career[] | null>(null);
  const [name, setName] = useState("");
  const [gameId, setGameId] = useState<GameId>("f1-2020");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    store.listCareers().then(setCareers).catch((e) => setErr(String(e.message ?? e)));
  }, [store]);
  useEffect(() => { if (canUse) load(); }, [canUse, load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const c = await store.createCareer(name.trim(), gameId);
      router.push(`/career/${c.id}`);
    } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  }

  async function sample() {
    setBusy(true);
    try {
      const c = await store.createCareer("Sample driver", "f1-2020");
      await store.addRaces(sampleCareerRaces("f1-2020", c.id, c.driverName));
      router.push(`/career/${c.id}`);
    } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  }

  if (ready && cloud && !canUse) {
    return (
      <main className="band"><div className="wrap landing">
        <div>
          <h1>Your racing game career, kept like a real one</h1>
          <p className="lead">Log every race, or let telemetry do it. Wins, poles, grand slams, both championships and the milestones that make a career mode feel personal.</p>
          <Link className="btn" href="/login">Sign in to start</Link>
        </div>
      </div></main>
    );
  }

  return (
    <main className="band"><div className="wrap">
      <h1>My careers</h1>
      <p className="sub">Each career is one driver in one game. Your stats, titles and milestones build up race by race.</p>
      {err && <p className="error">{err}</p>}
      <div className="careers" style={{ marginTop: 24 }}>
        {careers?.map((c) => (
          <Link key={c.id} href={`/career/${c.id}`} className="card">
            <h2 style={{ marginBottom: 4 }}>{c.driverName}</h2>
            <div className="meta">{game(c.gameId).name} career</div>
          </Link>
        ))}
        {careers && careers.length === 0 && <p className="meta">No careers yet. Start one below, or load the sample to look around.</p>}
      </div>
      <div className="card" style={{ marginTop: 24 }}>
        <h2>Start a career</h2>
        <form className="grid" onSubmit={create}>
          <label>Driver name <input id="driverName" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} required /></label>
          <label>Game
            <select id="gameId" value={gameId} onChange={(e) => setGameId(e.target.value as GameId)}>
              {GAME_LIST.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <div className="actions">
            <button className="btn" disabled={busy}>Create career</button>
            <button className="btn ghost" type="button" onClick={sample} disabled={busy}>Load a sample career</button>
          </div>
        </form>
      </div>
    </div></main>
  );
}
