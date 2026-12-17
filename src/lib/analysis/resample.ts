import type { LapTrace } from "./types";

/** A raw telemetry sample, taken whenever the game sends lap data. */
export interface Sample {
  d: number;
  t: number;
  v: number;
  thr: number;
  brk: number;
  str: number;
  gear: number;
  x: number;
  z: number;
}

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/**
 * Turns raw samples into a fixed-step trace. Returns null when the samples
 * don't cover the lap well enough to compare (joined mid-lap, gaps, rewinds).
 */
export function resample(samples: Sample[], trackLength: number, step = 5): LapTrace | null {
  const s = samples.filter((p) => p.d >= 0 && Number.isFinite(p.d)).sort((a, b) => a.d - b.d);
  // keep strictly increasing distance and time (flashbacks rewind both)
  const clean: Sample[] = [];
  for (const p of s) {
    const last = clean.at(-1);
    if (!last || (p.d > last.d && p.t >= last.t)) clean.push(p);
  }
  if (clean.length < 10) return null;
  if (clean[0].d > 60 || clean.at(-1)!.d < trackLength * 0.95) return null;
  for (let i = 1; i < clean.length; i++) if (clean[i].d - clean[i - 1].d > 80) return null;

  const n = Math.floor(Math.min(clean.at(-1)!.d, trackLength) / step) + 1;
  const out: LapTrace = { step, t: [], v: [], thr: [], brk: [], str: [], gear: [], x: [], z: [] };
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = i * step;
    while (j < clean.length - 2 && clean[j + 1].d < d) j++;
    const a = clean[j], b = clean[j + 1] ?? a;
    const f = b.d === a.d ? 0 : Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d)));
    const near = f < 0.5 ? a : b;
    out.t.push(+lerp(a.t, b.t, f).toFixed(3));
    out.v.push(Math.round(lerp(a.v, b.v, f)));
    out.thr.push(Math.round(near.thr));
    out.brk.push(Math.round(near.brk));
    out.str.push(Math.round(near.str));
    out.gear.push(near.gear);
    out.x.push(+lerp(a.x, b.x, f).toFixed(1));
    out.z.push(+lerp(a.z, b.z, f).toFixed(1));
  }
  return out;
}
