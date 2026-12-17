// Colours the track map by where a lap gains or loses time against the reference.

/** -2 big gain, -1 gain, 0 even, 1 loss, 2 big loss. */
export type Trend = -2 | -1 | 0 | 1 | 2;

/**
 * How fast the gap is changing at each point, in seconds per 100 m, measured
 * over a short window so single noisy points don't flicker.
 */
export function gapRate(delta: number[], step: number, windowM = 30): number[] {
  const w = Math.max(1, Math.round(windowM / step));
  const n = delta.length;
  return delta.map((_, i) => {
    const a = Math.max(0, i - w), b = Math.min(n - 1, i + w);
    return b === a ? 0 : ((delta[b] - delta[a]) / ((b - a) * step)) * 100;
  });
}

export function trends(delta: number[], step: number, even = 0.01, big = 0.05): Trend[] {
  return gapRate(delta, step).map((r) => {
    const a = Math.abs(r);
    if (a < even) return 0;
    const s = r > 0 ? 1 : -1;
    return (a >= big ? 2 * s : s) as Trend;
  });
}

/** Splits a run of points into stretches with the same trend, sharing end points so the line has no gaps. */
export function runs(t: Trend[]): { trend: Trend; from: number; to: number }[] {
  const out: { trend: Trend; from: number; to: number }[] = [];
  for (let i = 0; i < t.length; i++) {
    const last = out.at(-1);
    if (last && last.trend === t[i]) last.to = i;
    else {
      if (last) last.to = i;
      out.push({ trend: t[i], from: i, to: i });
    }
  }
  return out;
}
