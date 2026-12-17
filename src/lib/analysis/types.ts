import type { GameId } from "@/lib/domain/games";

/**
 * One lap, resampled at a fixed distance step so two laps line up point by point.
 * Index i is at distance i * step metres from the start line.
 */
export interface LapTrace {
  step: number;
  /** Lap time at each point, seconds. */
  t: number[];
  /** Speed, km/h. */
  v: number[];
  /** Throttle and brake, 0 to 100. */
  thr: number[];
  brk: number[];
  /** Steering, -100 (left) to 100 (right). */
  str: number[];
  gear: number[];
  /** Track position (world X and Z), metres. */
  x: number[];
  z: number[];
}

export type SessionKind = "practice" | "qualifying" | "race" | "time-trial" | "other";

export interface Lap {
  id: string;
  careerId: string | null;
  gameId: GameId;
  track: string;
  sessionUid: string;
  sessionKind: SessionKind;
  lapNumber: number;
  lapTimeMs: number;
  sectorsMs: [number, number, number];
  valid: boolean;
  /** The car drove through the pit lane on this lap (in-lap or out-lap). */
  pit: boolean;
  trace: LapTrace | null;
  createdAt: string;
}

export type NewLap = Omit<Lap, "id" | "createdAt">;
/** Lap without its trace, for lists. */
export type LapSummary = Omit<Lap, "trace">;

export function summarize(l: Lap): LapSummary {
  const s: Partial<Lap> = { ...l };
  delete s.trace;
  return s as LapSummary;
}

export function formatLapTime(ms: number): string {
  if (!ms || ms <= 0) return "–";
  const m = Math.floor(ms / 60000);
  const s = (ms % 60000) / 1000;
  return m > 0 ? `${m}:${s.toFixed(3).padStart(6, "0")}` : s.toFixed(3);
}

export function sessionKindFromType(sessionType: number): SessionKind {
  if (sessionType >= 1 && sessionType <= 4) return "practice";
  if (sessionType >= 5 && sessionType <= 9) return "qualifying";
  if (sessionType === 10 || sessionType === 11) return "race";
  if (sessionType === 12) return "time-trial";
  return "other";
}
