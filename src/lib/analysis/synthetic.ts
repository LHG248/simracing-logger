// Generates believable laps of a made-up circuit, with a simple physics model.
// Used for sample data (so the analysis can be tried without the game) and tests.
import type { LapTrace } from "./types";

type Seg = { len: number } | { angle: number; radius: number };

/** A made-up circuit: straights and corners (angle in degrees, + is right). */
export const SAMPLE_CIRCUIT: Seg[] = [
  { len: 900 }, { angle: 95, radius: 45 }, { len: 350 }, { angle: -40, radius: 120 }, { angle: 60, radius: 90 },
  { len: 600 }, { angle: 130, radius: 35 }, { len: 250 }, { angle: 25, radius: 400 }, { len: 450 },
  { angle: -35, radius: 60 }, { angle: 35, radius: 60 }, { len: 500 }, { angle: 75, radius: 70 },
  { len: 300 }, { angle: 70, radius: 150 }, { len: 200 },
];

export interface DriverStyle {
  /** Per-corner multiplier on the corner's speed limit (1 = on the limit). */
  apex?: Record<number, number>;
  /** Per-corner braking point, metres earlier than ideal. */
  brakeEarly?: Record<number, number>;
  /** Per-corner throttle pickup, metres later than ideal. */
  lateThrottle?: Record<number, number>;
}

const STEP = 5;
const G = 9.81;

function geometry(segs: Seg[]) {
  const curv: number[] = [];
  const cornerOf: number[] = [];
  let c = 0;
  for (const s of segs) {
    if ("len" in s) {
      for (let k = 0; k < s.len / STEP; k++) { curv.push(0); cornerOf.push(-1); }
    } else {
      const len = (Math.abs(s.angle) * Math.PI / 180) * s.radius;
      const k = Math.sign(s.angle) / s.radius;
      for (let j = 0; j < len / STEP; j++) { curv.push(k); cornerOf.push(c); }
      c++;
    }
  }
  // positions by integrating heading, then close the loop
  const x = [0], z = [0];
  let h = 0;
  for (let i = 1; i < curv.length; i++) {
    h += curv[i] * STEP;
    x.push(x[i - 1] + Math.cos(h) * STEP);
    z.push(z[i - 1] + Math.sin(h) * STEP);
  }
  const gx = x.at(-1)!, gz = z.at(-1)!;
  for (let i = 0; i < x.length; i++) { x[i] -= (gx * i) / x.length; z[i] -= (gz * i) / x.length; }
  return { curv, cornerOf, x, z };
}

export function syntheticLap(style: DriverStyle = {}, segs = SAMPLE_CIRCUIT): LapTrace {
  const { curv, cornerOf, x, z } = geometry(segs);
  const n = curv.length;
  const vmaxTop = 330 / 3.6;
  // speed limit from grip (downforce F1 car, about 3.5 g in fast corners)
  const lim = curv.map((k, i) => {
    if (k === 0) return vmaxTop;
    const base = Math.min(vmaxTop, Math.sqrt((3.2 * G) / Math.abs(k)));
    return base * (style.apex?.[cornerOf[i]] ?? 1);
  });
  // backward pass: braking, about 5 g; earlier braking = gentler braking into that corner
  const v = [...lim];
  const braking = new Array(n).fill(false);
  for (let i = n - 2; i >= 0; i--) {
    const next = cornerOf.slice(i, i + 80).find((c) => c >= 0) ?? -1;
    const early = next >= 0 ? style.brakeEarly?.[next] ?? 0 : 0;
    const decel = early ? 5 * G * (1 - Math.min(0.5, early / 120)) : 5 * G;
    const reach = Math.sqrt(v[i + 1] ** 2 + 2 * decel * STEP);
    if (reach < v[i]) { v[i] = reach; braking[i] = true; }
  }
  // forward pass: acceleration falls off with speed; late throttle holds speed after the apex
  let holdUntil = -1;
  for (let i = 1; i < n; i++) {
    const c = cornerOf[i];
    const left = cornerOf[i - 1];
    if (left >= 0 && c !== left && style.lateThrottle?.[left]) holdUntil = i + Math.round(style.lateThrottle[left] / STEP);
    const accel = i <= holdUntil ? 0 : Math.max(1.5, 12 - v[i - 1] * 0.11);
    const reach = Math.sqrt(v[i - 1] ** 2 + 2 * accel * STEP);
    if (reach < v[i]) { v[i] = reach; braking[i] = false; }
  }
  const t = [0];
  for (let i = 1; i < n; i++) t.push(t[i - 1] + (2 * STEP) / (v[i] + v[i - 1]));
  const kmh = v.map((s) => s * 3.6);
  return {
    step: STEP,
    t: t.map((s) => +s.toFixed(3)),
    v: kmh.map(Math.round),
    thr: kmh.map((s, i) => (braking[i] ? 0 : i > 0 && kmh[i] > kmh[i - 1] + 0.05 ? 100 : s >= 329 ? 100 : 35)),
    brk: kmh.map((_, i) => (braking[i] ? 100 : 0)),
    str: curv.map((k) => Math.round(Math.max(-100, Math.min(100, k * 4000)))),
    gear: kmh.map((s) => Math.min(8, Math.max(1, Math.ceil(s / 42)))),
    x: x.map((p) => +p.toFixed(1)),
    z: z.map((p) => +p.toFixed(1)),
  };
}

export const SAMPLE_TRACK_LENGTH = SAMPLE_CIRCUIT.reduce((s, g) => s + ("len" in g ? g.len : (Math.abs(g.angle) * Math.PI / 180) * g.radius), 0);
