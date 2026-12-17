import type { GameDef } from "./games";
import type { Race } from "./types";
import { inOrder, raceFlags, racePoints } from "./scoring";
import { titles } from "./standings";

export interface CareerStats {
  starts: number;
  wins: number;
  poles: number;
  podiums: number;
  fastestLaps: number;
  hatTricks: number;
  grandSlams: number;
  points: number;
  dnfs: number;
  longestWinStreak: number;
  longestPodiumStreak: number;
  longestPointsStreak: number;
  tracksWonAt: string[];
  driversTitles: number;
  constructorsTitles: number;
  firsts: Partial<Record<"win" | "pole" | "podium" | "hatTrick" | "grandSlam", Race>>;
}

export function careerStats(g: GameDef, races: Race[], driverName: string): CareerStats {
  const ordered = inOrder(races);
  const s: CareerStats = {
    starts: ordered.length, wins: 0, poles: 0, podiums: 0, fastestLaps: 0, hatTricks: 0, grandSlams: 0,
    points: 0, dnfs: 0, longestWinStreak: 0, longestPodiumStreak: 0, longestPointsStreak: 0,
    tracksWonAt: [], driversTitles: 0, constructorsTitles: 0, firsts: {},
  };
  let win = 0, pod = 0, pts = 0;
  const tracks = new Set<string>();
  for (const r of ordered) {
    const f = raceFlags(r);
    const p = racePoints(g, r);
    s.wins += +f.win; s.poles += +f.pole; s.podiums += +f.podium; s.fastestLaps += +f.fastestLap;
    s.hatTricks += +f.hatTrick; s.grandSlams += +f.grandSlam; s.points += p; s.dnfs += +r.dnf;
    win = f.win ? win + 1 : 0; s.longestWinStreak = Math.max(s.longestWinStreak, win);
    pod = f.podium ? pod + 1 : 0; s.longestPodiumStreak = Math.max(s.longestPodiumStreak, pod);
    pts = p > 0 ? pts + 1 : 0; s.longestPointsStreak = Math.max(s.longestPointsStreak, pts);
    if (f.win) tracks.add(r.track);
    if (f.win) s.firsts.win ??= r;
    if (f.pole) s.firsts.pole ??= r;
    if (f.podium) s.firsts.podium ??= r;
    if (f.hatTrick) s.firsts.hatTrick ??= r;
    if (f.grandSlam) s.firsts.grandSlam ??= r;
  }
  s.tracksWonAt = [...tracks];
  const t = titles(g, ordered, driverName);
  s.driversTitles = t.drivers;
  s.constructorsTitles = t.constructors;
  return s;
}
