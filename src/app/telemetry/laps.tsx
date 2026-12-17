"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCanUse, useStore } from "@/components/store-provider";
import { TelemetryTabs } from "@/components/telemetry/tabs";
import { sampleLaps } from "@/lib/analysis/sample-laps";
import { formatLapTime, type LapSummary } from "@/lib/analysis/types";

const KIND: Record<LapSummary["sessionKind"], string> = {
  practice: "Practice", qualifying: "Qualifying", race: "Race", "time-trial": "Time trial", other: "Session",
};

interface Session {
  uid: string;
  track: string;
  kind: LapSummary["sessionKind"];
  when: string;
  laps: LapSummary[];
  best: LapSummary | null;
  bestSectors: [number, number, number];
}

function group(laps: LapSummary[]): Session[] {
  const by = new Map<string, LapSummary[]>();
  for (const l of laps) by.set(l.sessionUid, [...(by.get(l.sessionUid) ?? []), l]);
  return [...by.entries()].map(([uid, ls]) => {
    ls.sort((a, b) => a.lapNumber - b.lapNumber);
    const clean = ls.filter((l) => l.valid && !l.pit);
    const best = [...clean].sort((a, b) => a.lapTimeMs - b.lapTimeMs)[0] ?? null;
    const bestSectors = [0, 1, 2].map((k) => Math.min(...clean.map((l) => l.sectorsMs[k] || Infinity))) as [number, number, number];
    const when = ls.map((l) => l.createdAt).sort()[0];
    return { uid, track: ls[0].track, kind: ls[0].sessionKind, when, laps: ls, best, bestSectors };
  }).sort((a, b) => b.when.localeCompare(a.when));
}

const sec = (ms: number) => (ms > 0 ? (ms / 1000).toFixed(3) : "–");
const gap = (ms: number) => `${ms >= 0 ? "+" : "−"}${(Math.abs(ms) / 1000).toFixed(3)}`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function Laps() {
  const { store, cloud, ready } = useStore();
  const canUse = useCanUse();
  const [laps, setLaps] = useState<LapSummary[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    store.listLaps().then(setLaps).catch((e) => setErr(String(e.message ?? e)));
  }, [store]);
  useEffect(() => { if (canUse) load(); }, [canUse, load]);

  const sessions = useMemo(() => group(laps ?? []), [laps]);
  const byId = useMemo(() => new Map((laps ?? []).map((l) => [l.id, l])), [laps]);

  async function addSample() {
    setBusy(true);
    try { await store.addLaps(sampleLaps()); load(); } catch (e) { setErr(String((e as Error).message)); }
    setBusy(false);
  }
  async function remove(uid: string) {
    setConfirm(null);
    try {
      await store.deleteSession(uid);
      setPicked((p) => p.filter((id) => byId.get(id)?.sessionUid !== uid));
      load();
    } catch (e) { setErr(String((e as Error).message)); }
  }
  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));
  }

  const head = (
    <div className="top">
      <div>
        <h1>Telemetry</h1>
        <p className="sub">Every lap you drive, and where you gain and lose time.</p>
      </div>
      <TelemetryTabs current="laps" />
    </div>
  );

  if (ready && cloud && !canUse) {
    return (
      <main className="band"><div className="wrap">
        {head}
        <div className="card" style={{ marginTop: 24 }}>
          <h2>Sign in to see your laps</h2>
          <p className="meta" style={{ fontSize: 16 }}>Your laps are saved to your account by the telemetry app.</p>
          <Link className="btn" href="/login">Sign in</Link>
        </div>
      </div></main>
    );
  }

  const [pa, pb] = picked.map((id) => byId.get(id));
  const pickNote = picked.length < 2
    ? `Pick ${picked.length ? "one more lap" : "two laps"} to compare, or tap "vs best" on any lap.`
    : pa && pb && pa.track !== pb.track ? "Those laps are on different tracks. Pick two laps of the same track." : null;

  return (
    <main className="band"><div className="wrap">
      {head}
      {err && <p className="error">{err}</p>}
      {laps === null && !err && <p className="meta" style={{ marginTop: 24 }}>Loading laps…</p>}

      {laps?.length === 0 && (
        <div className="card" style={{ marginTop: 24, maxWidth: 760 }}>
          <h2>No laps yet</h2>
          <p className="meta" style={{ fontSize: 16 }}>
            Start the telemetry app and drive: every lap shows up here with its sector times, and you can compare any two laps to see
            where you lose time, corner by corner. To see how it works first, load a pretend practice session.
          </p>
          <div className="actions" style={{ marginTop: 14 }}>
            <button className="btn" type="button" onClick={addSample} disabled={busy}>Load sample laps</button>
            <Link className="btn ghost" href="/telemetry/setup">Set up the telemetry app</Link>
          </div>
        </div>
      )}

      {!!laps?.length && (
        <>
          <div className="pickbar" aria-live="polite">
            {pickNote ? <span className="meta">{pickNote}</span> : (
              <>
                <span>Lap {pa!.lapNumber} and lap {pb!.lapNumber} picked.</span>
                <Link className="btn" href={`/telemetry/compare?a=${picked[0]}&b=${picked[1]}`}>Compare these laps</Link>
              </>
            )}
            {picked.length > 0 && <button type="button" className="btn ghost" onClick={() => setPicked([])}>Clear</button>}
          </div>
          <div className="sessions">
            {sessions.map((s) => (
              <section key={s.uid} className="card session">
                <div className="hd">
                  <div>
                    <h2 style={{ margin: 0 }}>{s.track}</h2>
                    <span className="meta">{KIND[s.kind]} · {when(s.when)} · {s.laps.length} {s.laps.length === 1 ? "lap" : "laps"}{s.best && <> · best <b style={{ color: "var(--ink)" }}>{formatLapTime(s.best.lapTimeMs)}</b></>}</span>
                  </div>
                  {confirm === s.uid ? (
                    <span className="actions" style={{ gridColumn: "auto" }}>
                      <span className="meta">Delete these {s.laps.length} laps?</span>
                      <button type="button" className="btn" onClick={() => remove(s.uid)}>Delete</button>
                      <button type="button" className="btn ghost" onClick={() => setConfirm(null)}>Keep</button>
                    </span>
                  ) : (
                    <button type="button" className="btn ghost" onClick={() => setConfirm(s.uid)}>Delete session</button>
                  )}
                </div>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th><span className="sr">Pick</span></th><th>Lap</th><th className="num">Time</th><th className="num">Gap</th>
                        <th>Compare</th><th className="num">S1</th><th className="num">S2</th><th className="num">S3</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.laps.map((l) => {
                        const isBest = s.best?.id === l.id;
                        return (
                          <tr key={l.id}>
                            <td><input className="pick" type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} aria-label={`Pick lap ${l.lapNumber} to compare`} /></td>
                            <td><span className="lapno">{l.lapNumber}
                              {isBest && <span className="tag g">Best</span>}
                              {!l.valid && <span className="tag">Invalid</span>}
                              {l.pit && <span className="tag">Pit</span>}
                            </span></td>
                            <td className="num"><b>{formatLapTime(l.lapTimeMs)}</b></td>
                            <td className="num meta">{s.best && !isBest ? gap(l.lapTimeMs - s.best.lapTimeMs) : ""}</td>
                            <td>{s.best && !isBest && <Link className="mini" href={`/telemetry/compare?a=${s.best.id}&b=${l.id}`} aria-label={`Compare lap ${l.lapNumber} with the best lap`}>vs best</Link>}</td>
                            {l.sectorsMs.map((ms, k) => {
                              const top = l.valid && !l.pit && ms > 0 && ms === s.bestSectors[k];
                              return <td key={k} className="num">{top && <i className="sdot" title="Best sector of the session" />}{top ? <b>{sec(ms)}</b> : sec(ms)}</td>;
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {s.laps.some((l) => l.sectorsMs.some((ms) => ms > 0)) && (
                  <p className="note"><i className="sdot" aria-hidden="true" />Best sector of the session. Invalid laps and pit laps don&apos;t count for best times.</p>
                )}
              </section>
            ))}
          </div>
          <p className="note">
            <button type="button" className="btn ghost" onClick={addSample} disabled={busy}>Add a sample session</button>
          </p>
        </>
      )}
    </div></main>
  );
}
