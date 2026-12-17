// A pretend practice session on the sample circuit, so the analysis can be
// tried before the telemetry app has recorded anything.
import { syntheticLap, type DriverStyle } from "./synthetic";
import type { LapTrace, NewLap } from "./types";

const STYLES: { style: DriverStyle; valid: boolean }[] = [
  { style: { brakeEarly: { 0: 30, 3: 20 }, apex: { 2: 0.93, 7: 0.95 } }, valid: true },
  { style: { lateThrottle: { 3: 40, 7: 30 }, apex: { 0: 0.97 } }, valid: true },
  { style: { apex: { 1: 0.985, 5: 0.97, 8: 0.98 } }, valid: true },
  { style: { brakeEarly: { 6: 25 }, apex: { 4: 0.94, 8: 0.96 } }, valid: false },
  { style: { apex: { 0: 0.98, 3: 0.97 }, lateThrottle: { 0: 15 } }, valid: true },
];

function sectors(tr: LapTrace): [number, number, number] {
  const n = tr.t.length - 1;
  const a = tr.t[Math.round(n / 3)], b = tr.t[Math.round((2 * n) / 3)], c = tr.t[n];
  const ms = (s: number) => Math.round(s * 1000);
  return [ms(a), ms(b) - ms(a), ms(c) - ms(b)];
}

export function sampleLaps(): NewLap[] {
  const sessionUid = `sample-${Date.now()}`;
  return STYLES.map(({ style, valid }, i) => {
    const trace = syntheticLap(style);
    return {
      careerId: null, gameId: "f1-2020", track: "Sample circuit", sessionUid, sessionKind: "practice",
      lapNumber: i + 2, lapTimeMs: Math.round(trace.t.at(-1)! * 1000), sectorsMs: sectors(trace),
      valid, pit: false, trace,
    };
  });
}
