// The "where am I losing time" engine. Compares a lap against a reference lap
// point by point along the track, finds the corners, and explains the gaps.
import type { LapTrace } from "./types";

export interface CornerLap {
  /** Distance where braking starts (brake 20% or more), or null if no braking. */
  brakeAt: number | null;
  minSpeed: number;
  apexAt: number;
  /** Distance where the throttle is back above 50% after the apex. */
  throttleAt: number | null;
  exitSpeed: number;
}

export interface Corner {
  number: number;
  start: number;
  apex: number;
  end: number;
  ref: CornerLap;
  lap: CornerLap;
  /** Seconds lost (positive) or gained (negative) by the lap through this corner. */
  timeDelta: number;
  tips: string[];
}

export interface Straight {
  from: number;
  to: number;
  timeDelta: number;
  topSpeedRef: number;
  topSpeedLap: number;
}

export interface Comparison {
  step: number;
  /** Running gap along the lap: positive means the lap is behind the reference. */
  delta: number[];
  total: number;
  corners: Corner[];
  straights: Straight[];
  summary: string[];
}

function smooth(a: number[], w: number): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i];
    if (i >= w) sum -= a[i - w];
    out.push(sum / Math.min(i + 1, w));
  }
  // centre the moving average
  const shift = Math.floor(w / 2);
  return a.map((_, i) => out[Math.min(a.length - 1, i + shift)]);
}

/** Corner zones from the reference lap's speed trace: [start, apex, end] indices. */
export function findCorners(ref: LapTrace, minDrop = 12): [number, number, number][] {
  const v = smooth(ref.v, 5);
  const n = v.length;
  const zones: [number, number, number][] = [];
  let i = 1;
  while (i < n - 1) {
    // walk to the next local minimum
    if (!(v[i] <= v[i - 1] && v[i] < v[i + 1])) { i++; continue; }
    let s = i;
    while (s > 0 && v[s - 1] >= v[s]) s--;
    let e = i;
    while (e < n - 1 && v[e + 1] >= v[e]) e++;
    if (v[s] - v[i] >= minDrop && v[e] - v[i] >= minDrop) {
      const prev = zones.at(-1);
      // a chicane: two minima close together become one corner
      if (prev && (i - prev[1]) * ref.step < 120) {
        if (v[i] < v[prev[1]]) prev[1] = i;
        prev[2] = e;
      } else {
        zones.push([s, i, e]);
      }
    }
    i = e + 1;
  }
  return zones;
}

function cornerLap(t: LapTrace, s: number, e: number): CornerLap {
  let apex = s;
  for (let k = s; k <= e; k++) if (t.v[k] < t.v[apex]) apex = k;
  let brakeAt: number | null = null;
  for (let k = s; k <= apex; k++) if (t.brk[k] >= 20) { brakeAt = k * t.step; break; }
  let throttleAt: number | null = null;
  for (let k = apex; k <= e; k++) if (t.thr[k] >= 50) { throttleAt = k * t.step; break; }
  return { brakeAt, minSpeed: t.v[apex], apexAt: apex * t.step, throttleAt, exitSpeed: t.v[e] };
}

const r2 = (x: number) => Math.round(x * 100) / 100;

function tipsFor(ref: CornerLap, lap: CornerLap): string[] {
  const t: string[] = [];
  if (ref.brakeAt !== null && lap.brakeAt !== null) {
    const db = ref.brakeAt - lap.brakeAt;
    if (db >= 5) t.push(`you brake ${Math.round(db)} m earlier`);
    else if (db <= -5) t.push(`you brake ${Math.round(-db)} m later`);
  } else if (ref.brakeAt === null && lap.brakeAt !== null) t.push("you brake where the reference only lifts");
  const dv = lap.minSpeed - ref.minSpeed;
  if (dv <= -2) t.push(`carry ${Math.round(-dv)} km/h less through the apex`);
  else if (dv >= 2) t.push(`carry ${Math.round(dv)} km/h more through the apex`);
  if (ref.throttleAt !== null && lap.throttleAt !== null) {
    const dt = lap.throttleAt - ref.throttleAt;
    if (dt >= 8) t.push(`get back on the throttle ${Math.round(dt)} m later`);
    else if (dt <= -8) t.push(`get back on the throttle ${Math.round(-dt)} m sooner`);
  }
  const de = lap.exitSpeed - ref.exitSpeed;
  if (de <= -3) t.push(`exit ${Math.round(-de)} km/h slower`);
  else if (de >= 3) t.push(`exit ${Math.round(de)} km/h faster`);
  return t;
}

function sentence(parts: string[]): string {
  if (!parts.length) return "";
  const s = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  return s[0].toUpperCase() + s.slice(1) + ".";
}

/** Compares `lap` against `ref`. Both must be traces of the same track. */
export function compareLaps(ref: LapTrace, lap: LapTrace): Comparison {
  const n = Math.min(ref.t.length, lap.t.length);
  const step = ref.step;
  const delta = Array.from({ length: n }, (_, i) => r2((lap.t[i] - ref.t[i]) * 100) / 100);
  const total = r2(delta[n - 1] ?? 0);

  const zones = findCorners(ref).filter(([, , e]) => e < n);
  const corners: Corner[] = zones.map(([s, a, e], idx) => {
    const c: Corner = {
      number: idx + 1, start: s * step, apex: a * step, end: e * step,
      ref: cornerLap(ref, s, e), lap: cornerLap(lap, s, e),
      timeDelta: r2(delta[e] - delta[s]), tips: [],
    };
    c.tips = Math.abs(c.timeDelta) >= 0.03 ? tipsFor(c.ref, c.lap) : [];
    return c;
  });

  const straights: Straight[] = [];
  const bounds = [0, ...corners.flatMap((c) => [c.start, c.end]), (n - 1) * step];
  for (let k = 0; k < bounds.length; k += 2) {
    const from = bounds[k], to = bounds[k + 1];
    if (to - from < 100) continue;
    const i0 = from / step, i1 = to / step;
    straights.push({
      from, to, timeDelta: r2(delta[i1] - delta[i0]),
      topSpeedRef: Math.max(...ref.v.slice(i0, i1 + 1)), topSpeedLap: Math.max(...lap.v.slice(i0, i1 + 1)),
    });
  }

  const summary: string[] = [];
  const losses = [...corners].filter((c) => c.timeDelta >= 0.03).sort((a, b) => b.timeDelta - a.timeDelta);
  const gains = [...corners].filter((c) => c.timeDelta <= -0.03).sort((a, b) => a.timeDelta - b.timeDelta);
  for (const c of losses.slice(0, 3)) {
    const how = sentence(c.tips);
    summary.push(`Corner ${c.number}: you lose ${c.timeDelta.toFixed(2)} s.${how ? ` ${how}` : ""}`);
  }
  const slowStraight = straights.filter((s) => s.timeDelta >= 0.05).sort((a, b) => b.timeDelta - a.timeDelta)[0];
  if (slowStraight) {
    const dv = slowStraight.topSpeedRef - slowStraight.topSpeedLap;
    summary.push(`On the straight from ${Math.round(slowStraight.from)} m you lose ${slowStraight.timeDelta.toFixed(2)} s${dv >= 3 ? `, ${Math.round(dv)} km/h down on top speed` : ""}. Usually that comes from the exit of the corner before it.`);
  }
  if (gains[0]) summary.push(`Your best corner is ${gains[0].number}: you gain ${(-gains[0].timeDelta).toFixed(2)} s there.`);
  return { step, delta, total, corners, straights, summary };
}
