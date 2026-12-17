"use client";

// Lap analysis charts: traces over distance, the running gap, and the track map.
// Every chart shares one hover position (an index on the 5 m grid), so moving
// over any of them moves the crosshair on all of them and the dot on the map.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Trend } from "@/lib/analysis/track-map";

/** Colours validated for the dark panel surface (#1b1e23). */
export const C = {
  lap: "#338ced", // series 1: the lap being analysed
  ref: "#e76624", // series 2: the reference lap
  ink: "#f2f3f5",
  mute: "#9aa1ad",
  grid: "#2c3038",
  axis: "#4a4f58",
  surface: "#1b1e23",
  // diverging: blue = the lap gains time, red = it loses time, grey = even
  trend: { [-2]: "#338ced", [-1]: "#1b64be", 0: "#4a4f58", 1: "#a8474a", 2: "#eb6263" } as Record<Trend, string>,
};

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

const km = (m: number) => (m === 0 ? "0" : m % 1000 === 0 ? `${m / 1000} km` : `${(m / 1000).toFixed(1)} km`);

export interface Series { name: string; color: string; values: number[] }

interface Hover { hover: number | null; setHover: (i: number | null) => void }

interface LineChartProps extends Hover {
  title: string;
  step: number;
  series: Series[];
  unit: string;
  height?: number;
  domain?: [number, number];
  fmt?: (v: number) => string;
  marks?: { at: number; label: string }[];
  /** Colour the single line by sign: above zero is the loss colour, below is the gain colour. */
  signed?: boolean;
}

const M = { l: 44, r: 10, b: 22 };

export function LineChart({ title, step, series, unit, height = 170, domain, fmt = (v) => String(Math.round(v)), marks, signed, hover, setHover }: LineChartProps) {
  const [box, width] = useWidth<HTMLDivElement>();
  const n = Math.max(...series.map((s) => s.values.length));
  const top = marks ? 20 : 8;
  const [y0, y1] = useMemo(() => {
    if (domain) return domain;
    const all = series.flatMap((s) => s.values);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (signed) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    const pad = (hi - lo) * 0.08 || 0.1;
    return [signed || lo < 0 ? lo - pad : Math.max(0, lo - pad), hi + pad] as [number, number];
  }, [domain, series, signed]);

  const iw = Math.max(10, width - M.l - M.r), ih = height - top - M.b;
  const xd = (n - 1) * step;
  const X = (i: number) => M.l + (i * step / xd) * iw;
  const Y = (v: number) => top + ih - ((v - y0) / (y1 - y0)) * ih;
  const yTicks = niceTicks(y0, y1, 4);
  const xTicks = niceTicks(0, xd, Math.max(2, Math.floor(iw / 90)));
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  const clipId = `c${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  function pick(clientX: number, el: Element) {
    const r = el.getBoundingClientRect();
    const i = Math.round(((clientX - r.left - M.l) / iw) * (n - 1));
    setHover(i < 0 || i > n - 1 ? null : i);
  }
  function key(e: React.KeyboardEvent) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const jump = e.shiftKey ? 20 : 4;
    setHover(Math.min(n - 1, Math.max(0, (hover ?? 0) + d * jump)));
  }

  const at = hover !== null && hover < n ? hover : null;
  return (
    <div className="chart" ref={box}>
      <div className="hd">
        <h3>{title}</h3>
        <div className="legend">
          {at !== null && <span>{Math.round(at * step).toLocaleString()} m</span>}
          {series.map((s) => (
            <span key={s.name}>
              {!signed && <i style={{ background: s.color }} />}
              {at !== null && s.values[at] !== undefined && <b>{fmt(s.values[at])}{unit && ` ${unit}`}</b>}
              {(!signed || at === null) && s.name}
            </span>
          ))}
        </div>
      </div>
      {width > 0 && (
        <svg width={width} height={height} tabIndex={0} role="img"
          aria-label={`${title} along the lap. Use the arrow keys to move along the lap.`}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={M.l} x2={M.l + iw} y1={Y(t)} y2={Y(t)} stroke={signed && t === 0 ? C.axis : C.grid} strokeWidth={1} />
              <text x={M.l - 6} y={Y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill={C.mute} style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(t)}</text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={M.l + (t / xd) * iw} y={height - 6} textAnchor="middle" fontSize={12} fill={C.mute}>{km(t)}</text>
          ))}
          <line x1={M.l} x2={M.l + iw} y1={top + ih} y2={top + ih} stroke={C.axis} strokeWidth={1} />
          {marks?.map((m) => (
            <text key={m.label} x={X(m.at / step)} y={12} textAnchor="middle" fontSize={12} fontWeight={700} fill={C.mute}>{m.label}</text>
          ))}
          {signed ? (
            <>
              <defs>
                <clipPath id={`${clipId}a`}><rect x={0} y={0} width={width} height={Math.max(0, Y(0) - 1)} /></clipPath>
                <clipPath id={`${clipId}b`}><rect x={0} y={Y(0) + 1} width={width} height={height} /></clipPath>
              </defs>
              {[[`${clipId}a`, C.trend[2]], [`${clipId}b`, C.trend[-2]]].map(([id, col]) => (
                <g key={id} clipPath={`url(#${id})`}>
                  <path d={`${path(series[0].values)}L${X(series[0].values.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`} fill={col} opacity={0.12} />
                  <path d={path(series[0].values)} fill="none" stroke={col} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              ))}
            </>
          ) : (
            series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)
          )}
          {at !== null && (
            <g pointerEvents="none">
              <line x1={X(at)} x2={X(at)} y1={top} y2={top + ih} stroke={C.mute} strokeWidth={1} />
              {series.map((s) => s.values[at] !== undefined && (
                <circle key={s.name} cx={X(at)} cy={Y(s.values[at])} r={4}
                  fill={signed ? (s.values[at] > 0 ? C.trend[2] : C.trend[-2]) : s.color} stroke={C.surface} strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

interface MapProps extends Hover {
  x: number[];
  z: number[];
  trends: Trend[];
  corners: { number: number; apexIndex: number }[];
}

export function TrackMap({ x, z, trends, corners, hover, setHover }: MapProps) {
  const [box, width] = useWidth<HTMLDivElement>();
  const geo = useMemo(() => {
    // top-down view: world X to the right, world Z up the screen
    const xs = x, ys = z.map((v) => -v);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    return { xs, ys, minX, minY, w: maxX - minX || 1, h: maxY - minY || 1 };
  }, [x, z]);
  const pad = 26;
  const height = width ? Math.min(460, Math.max(220, ((width - pad * 2) * geo.h) / geo.w + pad * 2)) : 0;
  const s = width ? Math.min((width - pad * 2) / geo.w, (height - pad * 2) / geo.h) : 1;
  const ox = (width - geo.w * s) / 2, oy = (height - geo.h * s) / 2;
  const P = (i: number) => [ox + (geo.xs[i] - geo.minX) * s, oy + (geo.ys[i] - geo.minY) * s] as const;

  const pts = geo.xs.map((_, i) => P(i));
  const cx = pts.reduce((a, p) => a + p[0], 0) / (pts.length || 1);
  const cy = pts.reduce((a, p) => a + p[1], 0) / (pts.length || 1);

  const segs: { trend: Trend; d: string }[] = [];
  for (let i = 0; i < trends.length; ) {
    let j = i;
    while (j + 1 < trends.length && trends[j + 1] === trends[i]) j++;
    const end = Math.min(j + 1, pts.length - 1);
    segs.push({ trend: trends[i], d: pts.slice(i, end + 1).map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") });
    i = j + 1;
  }
  const outline = pts.map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");

  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bd = 30 * 30;
    for (let i = 0; i < pts.length; i += 2) {
      const d = (pts[i][0] - px) ** 2 + (pts[i][1] - py) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    setHover(best >= 0 ? best : null);
  }

  const start = pts[0], next = pts[Math.min(6, pts.length - 1)];
  const at = hover !== null && hover < pts.length ? pts[hover] : null;
  return (
    <div className="chart" ref={box}>
      {width > 0 && pts.length > 1 && (
        <svg width={width} height={height} role="img" aria-label="Track map coloured by where the lap gains and loses time. The corner table below lists the same corners."
          onPointerMove={pick} onPointerLeave={() => setHover(null)}>
          <path d={outline} fill="none" stroke="#262a31" strokeWidth={11} strokeLinejoin="round" strokeLinecap="round" />
          {segs.map((g, k) => <path key={k} d={g.d} fill="none" stroke={C.trend[g.trend]} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />)}
          {start && next && (() => {
            const dx = next[0] - start[0], dy = next[1] - start[1], l = Math.hypot(dx, dy) || 1;
            const nx = -dy / l * 9, ny = dx / l * 9;
            return <line x1={start[0] - nx} y1={start[1] - ny} x2={start[0] + nx} y2={start[1] + ny} stroke={C.ink} strokeWidth={3} />;
          })()}
          {corners.map((c) => {
            const p = pts[c.apexIndex];
            if (!p) return null;
            const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1;
            const lx = p[0] + (dx / l) * 20, ly = p[1] + (dy / l) * 20;
            return (
              <g key={c.number}>
                <circle cx={lx} cy={ly} r={10} fill="#14171b" stroke={C.axis} />
                <text x={lx} y={ly} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={700} fill={C.ink}>{c.number}</text>
              </g>
            );
          })}
          {at && <circle cx={at[0]} cy={at[1]} r={6} fill={C.ink} stroke={C.surface} strokeWidth={2} pointerEvents="none" />}
        </svg>
      )}
    </div>
  );
}

export function TrendLegend({ lapName }: { lapName: string }) {
  const order: Trend[] = [-2, -1, 0, 1, 2];
  return (
    <div className="maplegend">
      <span>{lapName} faster</span>
      <span className="swatches" aria-hidden="true">{order.map((t) => <i key={t} style={{ background: C.trend[t] }} />)}</span>
      <span>slower</span>
      <span className="meta">White line: start and finish</span>
    </div>
  );
}
