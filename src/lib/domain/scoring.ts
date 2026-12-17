import type { GameDef } from "./games";
import type { Race } from "./types";

export function pointsFor(g: GameDef, position: number, dnf: boolean, fastestLap: boolean): number {
  if (dnf) return 0;
  const base = g.points[position - 1] ?? 0;
  const bonus = g.fastestLapBonus && fastestLap && position <= 10 ? 1 : 0;
  return base + bonus;
}

export function racePoints(g: GameDef, r: Race): number {
  return pointsFor(g, r.finish, r.dnf, r.fastestLap);
}

export interface RaceFlags {
  win: boolean;
  pole: boolean;
  podium: boolean;
  fastestLap: boolean;
  hatTrick: boolean;
  grandSlam: boolean;
}

/** Hat-trick: pole, win, fastest lap. Grand slam: hat-trick and led every lap. */
export function raceFlags(r: Race): RaceFlags {
  const win = !r.dnf && r.finish === 1;
  const pole = r.grid === 1;
  const hatTrick = win && pole && r.fastestLap;
  return {
    win,
    pole,
    podium: !r.dnf && r.finish <= 3,
    fastestLap: r.fastestLap,
    hatTrick,
    grandSlam: hatTrick && r.lapsLed === "all",
  };
}

/** Races in the order they happened. */
export function inOrder(races: Race[]): Race[] {
  return [...races].sort((a, b) => a.season - b.season || a.round - b.round || a.createdAt.localeCompare(b.createdAt));
}

/**
 * Where a new race at `track` goes in the career: its calendar round, in the
 * current season, or the next season once the calendar has come round again.
 */
export function placeRace(calendar: string[], races: Race[], track: string): { season: number; round: number } {
  const ordered = inOrder(races);
  const last = ordered.at(-1);
  const idx = calendar.indexOf(track);
  const round = idx >= 0 ? idx + 1 : (last ? last.round + 1 : 1);
  if (!last) return { season: 1, round };
  return round > last.round ? { season: last.season, round } : { season: last.season + 1, round };
}
