"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCanUse, useStore } from "@/components/store-provider";
import { C, LineChart, TrackMap, TrendLegend } from "@/components/telemetry/charts";
import { compareLaps, type Corner } from "@/lib/analysis/compare";
import { trends } from "@/lib/analysis/track-map";
import { formatLapTime, type Lap } from "@/lib/analysis/types";

const KIND: Record<Lap["sessionKind"], string> = {
  practice: "practice", qualifying: "qualifying", race: "race", "time-trial": "time trial", other: "session",
};
const signed = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d)}`;
const metres = (a: number | null, b: number | null, early: string, late: string) => {
  if (a === null || b === null) return "–";
  const d = Math.round(b - a);
  return Math.abs(d) < 5 ? "same" : d < 0 ? `${-d} m ${early}` : `${d} m ${late}`;
};
const tipText = (c: Corner) => {
  if (!c.tips.length) return Math.abs(c.timeDelta) < 0.03 ? "Close to the reference." : "";
  const s = c.tips.join(", ");
  return s[0].toUpperCase() + s.slice(1) + ".";
};

function useLaps(a: string | null, b: string | null) {
  const { store } = useStore();
  const canUse = useCanUse();
  const [laps, setLaps] = useState<Lap[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!canUse || !a || !b) return;
    store.getLaps([a, b]).then(setLaps).catch((e) => setErr(String(e.message ?? e)));
  }, [store, canUse, a, b]);
  return { laps, err, canUse };
}

export function Compare() {
  const q = useSearchParams();
  const a = q.get("a"), b = q.get("b");
  const { laps, err, canUse } = useLaps(a, b);
  const { ready, cloud } = useStore();
  const [swap, setSwap] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const pair = useMemo(() => {
    if (!laps || laps.length < 2) return null;
    const [x, y] = [...laps].sort((p, r) => p.lapTimeMs - r.lapTimeMs); // the faster lap is the reference
    return swap ? { ref: y, lap: x } : { ref: x, lap: y };
  }, [laps, swap]);
  const cmp = useMemo(() => (pair?.ref.trace && pair.lap.trace ? compareLaps(pair.ref.trace, pair.lap.trace) : null), [pair]);
  const tr = useMemo(() => (cmp ? trends(cmp.delta, cmp.step) : []), [cmp]);

  const back = <p style={{ margin: "0 0 12px" }}><Link href="/telemetry" className="meta">← All laps</Link></p>;
  const wrap = (body: React.ReactNode) => <main className="band"><div className="wrap">{back}{body}</div></main>;

  if (!a || !b) return wrap(<p>Pick two laps on the <Link href="/telemetry">laps page</Link> to compare them.</p>);
  if (ready && cloud && !canUse) return wrap(<p><Link href="/login">Sign in</Link> to compare your laps.</p>);
  if (err) return wrap(<p className="error">{err}</p>);
  if (!laps) return wrap(<p className="meta">Loading laps…</p>);
  if (!pair) return wrap(<p>One of these laps no longer exists. Go back to <Link href="/telemetry">your laps</Link>.</p>);
  const { ref, lap } = pair;
  if (ref.track !== lap.track) return wrap(<p>These laps are on different tracks ({ref.track} and {lap.track}), so they can&apos;t be compared.</p>);
  if (!cmp || !ref.trace || !lap.trace) return wrap(<p>One of these laps has no telemetry trace, so there is nothing to compare.</p>);

  const sameNumber = ref.lapNumber === lap.lapNumber;
  const nameOf = (l: Lap) => `Lap ${l.lapNumber}${sameNumber ? ` (${new Date(l.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})` : ""}`;
  const lapName = nameOf(lap), refName = nameOf(ref);
  const gapS = (lap.lapTimeMs - ref.lapTimeMs) / 1000;
  const worst = [...cmp.corners].sort((p, r) => r.timeDelta - p.timeDelta)[0];
  const step = cmp.step;
  const n = cmp.delta.length;
  const cut = <T,>(v: T[]) => v.slice(0, n);
  const series = (k: "v" | "thr" | "brk") => [
    { name: lapName, color: C.lap, values: cut(lap.trace![k]) },
    { name: `${refName}, reference`, color: C.ref, values: cut(ref.trace![k]) },
  ];
  const corners = cmp.corners.map((c) => ({ number: c.number, apexIndex: Math.round(c.apex / step) }));
  const sessions = ref.sessionUid === lap.sessionUid
    ? `${ref.track} · ${KIND[ref.sessionKind]}`
    : `${ref.track} · two sessions`;
  const rows = Array.from({ length: Math.floor(((n - 1) * step) / 50) + 1 }, (_, k) => (k * 50) / step);

  return wrap(
    <>
      <div className="top">
        <div>
          <h1>{lapName} vs {refName}</h1>
          <p className="sub">{sessions}. {refName} is the reference: everything below shows where {lapName} gains or loses time against it.</p>
        </div>
        <button type="button" className="btn ghost" onClick={() => { setSwap((s) => !s); setHover(null); }}>Use {lapName} as the reference</button>
      </div>

      <div className="hero">
        <div className="stat"><div className="n">{signed(gapS, 3)} s</div><div className="l">{lapName} against the reference</div></div>
        <div className="stat"><div className="n">{formatLapTime(lap.lapTimeMs)}</div><div className="l">{lapName}{!lap.valid && " (invalid)"}</div></div>
        <div className="stat"><div className="n">{formatLapTime(ref.lapTimeMs)}</div><div className="l">{refName}, reference{!ref.valid && " (invalid)"}</div></div>
        {worst && worst.timeDelta >= 0.03 && (
          <div className="stat red"><div className="n">Corner {worst.number}</div><div className="l">Most time lost: {worst.timeDelta.toFixed(2)} s</div></div>
        )}
      </div>

      <div className="cols" style={{ marginTop: 24 }}>
        <section className="card">
          <h2>Where the time goes</h2>
          {cmp.summary.length ? (
            <ul className="summary">{cmp.summary.map((s) => <li key={s}>{s}</li>)}</ul>
          ) : <p className="meta">These two laps are almost identical all the way round.</p>}
          {lap.sectorsMs.some((ms) => ms > 0) && ref.sectorsMs.some((ms) => ms > 0) && (
            <div className="scroll" style={{ marginTop: 12 }}>
              <table>
                <thead><tr><th>Sector</th><th className="num">{lapName}</th><th className="num">Reference</th><th className="num">Gap</th></tr></thead>
                <tbody>
                  {[0, 1, 2].map((k) => (
                    <tr key={k}>
                      <td>S{k + 1}</td>
                      <td className="num">{(lap.sectorsMs[k] / 1000).toFixed(3)}</td>
                      <td className="num">{(ref.sectorsMs[k] / 1000).toFixed(3)}</td>
                      <td className="num"><b>{signed((lap.sectorsMs[k] - ref.sectorsMs[k]) / 1000, 3)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card">
          <h2>Track map</h2>
          <TrackMap x={cut(ref.trace.x)} z={cut(ref.trace.z)} trends={tr} corners={corners} hover={hover} setHover={setHover} />
          <TrendLegend lapName={lapName} />
        </section>
      </div>

      <section className="card stack" style={{ marginTop: 24 }}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Lap traces</h2>
          <p className="meta" style={{ margin: 0 }}>Move along any chart to see both laps at the same point on track. The numbers along the top are the corners.</p>
        </div>
        <LineChart title="Gap to the reference" step={step} unit="s" signed fmt={(v) => signed(v)}
          series={[{ name: `Above the line: ${lapName} is behind. Below: ahead.`, color: C.lap, values: cmp.delta }]}
          marks={cmp.corners.map((c) => ({ at: c.apex, label: String(c.number) }))} height={150} hover={hover} setHover={setHover} />
        <LineChart title="Speed" step={step} unit="km/h" series={series("v")} height={190} hover={hover} setHover={setHover} />
        <LineChart title="Throttle" step={step} unit="%" domain={[0, 105]} series={series("thr")} height={120} hover={hover} setHover={setHover} />
        <LineChart title="Brake" step={step} unit="%" domain={[0, 105]} series={series("brk")} height={120} hover={hover} setHover={setHover} />
      </section>

      <section className="card" style={{ marginTop: 24 }}>
        <h2>Corner by corner</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Corner</th><th className="num">Time</th><th>Braking</th><th className="num">Apex speed</th>
                <th>Back on throttle</th><th className="num">Exit speed</th><th>What to try</th>
              </tr>
            </thead>
            <tbody>
              {cmp.corners.map((c) => {
                const trend = c.timeDelta >= 0.1 ? 2 : c.timeDelta >= 0.03 ? 1 : c.timeDelta <= -0.1 ? -2 : c.timeDelta <= -0.03 ? -1 : 0;
                return (
                  <tr key={c.number} onPointerEnter={() => setHover(Math.round(c.apex / step))} onPointerLeave={() => setHover(null)}>
                    <td><b>{c.number}</b></td>
                    <td className="num"><i className="sdot" style={{ background: C.trend[trend] }} aria-hidden="true" />{signed(c.timeDelta)} s</td>
                    <td>{metres(c.ref.brakeAt, c.lap.brakeAt, "earlier", "later")}</td>
                    <td className="num">{c.lap.minSpeed} / {c.ref.minSpeed} km/h</td>
                    <td>{metres(c.ref.throttleAt, c.lap.throttleAt, "sooner", "later")}</td>
                    <td className="num">{Math.abs(c.lap.exitSpeed - c.ref.exitSpeed) < 1 ? "same" : `${signed(c.lap.exitSpeed - c.ref.exitSpeed, 0)} km/h`}</td>
                    <td className="tip">{tipText(c)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">Time is what {lapName} loses (+) or gains (−) from the braking zone to the corner exit. Apex speed shows {lapName} first, then the reference.</p>
      </section>

      <details className="card" style={{ marginTop: 24 }}>
        <summary><b>Data table</b> <span className="meta">every 50 m</span></summary>
        <div className="scroll" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th className="num">Distance</th><th className="num">Gap</th>
                <th className="num">Speed {lapName}</th><th className="num">Speed ref.</th>
                <th className="num">Throttle {lapName}</th><th className="num">Throttle ref.</th>
                <th className="num">Brake {lapName}</th><th className="num">Brake ref.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i}>
                  <td className="num">{i * step} m</td><td className="num">{signed(cmp.delta[i])} s</td>
                  <td className="num">{lap.trace!.v[i]}</td><td className="num">{ref.trace!.v[i]}</td>
                  <td className="num">{lap.trace!.thr[i]}%</td><td className="num">{ref.trace!.thr[i]}%</td>
                  <td className="num">{lap.trace!.brk[i]}%</td><td className="num">{ref.trace!.brk[i]}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>,
  );
}
