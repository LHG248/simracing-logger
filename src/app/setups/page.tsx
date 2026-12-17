"use client";

import { useCallback, useEffect, useState } from "react";
import { useCanUse, useStore } from "@/components/store-provider";
import { GAME_LIST, game, type GameId } from "@/lib/domain/games";
import type { Setup, SetupValues } from "@/lib/domain/types";

const lapSec = (t: string | null) => {
  const m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : Infinity;
};
const DEFAULTS: SetupValues = { frontWing: 6, rearWing: 5, diffOn: 65, diffOff: 60, brakeBias: 56, frontTyrePsi: 23, rearTyrePsi: 21.1 };
const FIELDS: [keyof SetupValues, string, number, number, number][] = [
  ["frontWing", "Front wing", 1, 11, 1], ["rearWing", "Rear wing", 1, 11, 1],
  ["diffOn", "Diff on throttle %", 50, 100, 5], ["diffOff", "Diff off throttle %", 50, 100, 5],
  ["brakeBias", "Brake bias %", 50, 70, 1], ["frontTyrePsi", "Front tyres psi", 21, 25, 0.1], ["rearTyrePsi", "Rear tyres psi", 19, 23, 0.1],
];

export default function Setups() {
  const { store, cloud } = useStore();
  const canUse = useCanUse();
  const [gameId, setGameId] = useState<GameId>("f1-2020");
  const g = game(gameId);
  const [list, setList] = useState<Setup[]>([]);
  const [track, setTrack] = useState("All");
  const [cond, setCond] = useState("all");
  const [sort, setSort] = useState("likes");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ track: g.calendar[0], conditions: "dry" as "dry" | "wet", lapTime: "", notes: "", values: DEFAULTS });
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => { store.listSetups(gameId).then(setList).catch((e) => setErr(e.message)); }, [store, gameId]);
  useEffect(() => { load(); }, [load]);

  const shown = list
    .filter((s) => (track === "All" || s.track === track) && (cond === "all" || s.conditions === cond))
    .sort(sort === "likes" ? (a, b) => b.likes - a.likes : sort === "time" ? (a, b) => lapSec(a.lapTime) - lapSec(b.lapTime) : (a, b) => b.createdAt.localeCompare(a.createdAt));

  async function like(s: Setup) {
    if (!canUse) return;
    await store.toggleLike(s.id, !s.likedByMe);
    setList((l) => l.map((x) => (x.id === s.id ? { ...x, likedByMe: !s.likedByMe, likes: x.likes + (s.likedByMe ? -1 : 1) } : x)));
  }

  async function post(e: React.FormEvent) {
    e.preventDefault();
    try {
      const s = await store.addSetup({ gameId, track: form.track, conditions: form.conditions, lapTime: form.lapTime.trim() || null, values: form.values, notes: form.notes.trim() });
      setList((l) => [s, ...l]);
      setOpen(false); setSort("new"); setTrack("All");
      setForm((f) => ({ ...f, lapTime: "", notes: "" }));
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <main className="band"><div className="wrap">
      <h1>Setups</h1>
      <p className="sub">Car setups shared by drivers. Filter by track, copy what works, and post your own.</p>
      <div className="toolbar" style={{ marginTop: 20 }}>
        <label>Game
          <select id="suGame" value={gameId} onChange={(e) => { setGameId(e.target.value as GameId); setTrack("All"); }}>
            {GAME_LIST.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label>Track
          <select id="suTrack" value={track} onChange={(e) => setTrack(e.target.value)}>
            <option>All</option>{g.calendar.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Conditions
          <select id="suCond" value={cond} onChange={(e) => setCond(e.target.value)}>
            <option value="all">All</option><option value="dry">Dry</option><option value="wet">Wet</option>
          </select>
        </label>
        <label>Sort by
          <select id="suSort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="likes">Most liked</option><option value="time">Fastest lap</option><option value="new">Newest</option>
          </select>
        </label>
        {canUse ? <button className="btn" type="button" onClick={() => { setOpen(true); setForm((f) => ({ ...f, track: track === "All" ? g.calendar[0] : track })); }}>Share a setup</button>
          : <span className="meta">Sign in to share setups.</span>}
      </div>
      {err && <p className="error">{err}</p>}
      {open && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>Share a setup</h2>
          <form className="grid" onSubmit={post}>
            <label>Track
              <select id="sTrack" value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value })}>
                {g.calendar.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Conditions
              <select id="sCond" value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value as "dry" | "wet" })}>
                <option value="dry">Dry</option><option value="wet">Wet</option>
              </select>
            </label>
            <label>Best lap with it <input id="sTime" placeholder="1:21.402" value={form.lapTime} onChange={(e) => setForm({ ...form, lapTime: e.target.value })} /></label>
            {FIELDS.map(([k, label, min, max, step]) => (
              <label key={k}>{label}
                <input id={`s-${k}`} type="number" min={min} max={max} step={step} value={form.values[k]}
                  onChange={(e) => setForm({ ...form, values: { ...form.values, [k]: Number(e.target.value) } })} />
              </label>
            ))}
            <label className="full">Notes <textarea id="sNotes" rows={2} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="What it's good at, which tyre, race or qualifying" /></label>
            <div className="actions">
              <button className="btn">Post setup</button>
              <button className="btn ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
      <div className="setups">
        {shown.map((s) => (
          <article key={s.id} className="su">
            <div className="hd">
              <div><h3>{s.track} · {s.conditions === "wet" ? "Wet" : "Dry"}</h3><div className="meta">by {s.author} · best lap {s.lapTime ?? "not given"}</div></div>
              <button className="like" type="button" aria-pressed={s.likedByMe} onClick={() => like(s)}>♥ {s.likes}</button>
            </div>
            <div className="kv">
              <div><span>Wings F / R</span><b>{s.values.frontWing} / {s.values.rearWing}</b></div>
              <div><span>Diff on / off</span><b>{s.values.diffOn} / {s.values.diffOff}%</b></div>
              <div><span>Brake bias</span><b>{s.values.brakeBias}%</b></div>
              <div><span>Front psi</span><b>{s.values.frontTyrePsi}</b></div>
              <div><span>Rear psi</span><b>{s.values.rearTyrePsi}</b></div>
            </div>
            {s.notes && <p className="meta" style={{ margin: 0 }}>{s.notes}</p>}
          </article>
        ))}
      </div>
      {shown.length === 0 && <p className="meta">No setups here yet{cloud ? "" : " in this browser"}. Be the first to share one.</p>}
    </div></main>
  );
}
