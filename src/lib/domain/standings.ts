import type { GameDef } from "./games";
import type { ClassEntry, Race } from "./types";
import { inOrder, pointsFor } from "./scoring";

export const PLAYER = "__player__";

export interface DriverStanding {
  key: string;
  driver: string;
  team: string;
  points: number;
  wins: number;
  podiums: number;
  bestFinish: number;
  isPlayer: boolean;
}

export interface TeamStanding {
  team: string;
  points: number;
  wins: number;
}

export interface SeasonStandings {
  season: number;
  races: Race[];
  drivers: DriverStanding[];
  teams: TeamStanding[];
  complete: boolean;
  /** True when some races have only the player's result, so rivals' totals are incomplete. */
  partial: boolean;
  playerPosition: number;
  playerTeam: string;
  playerTeamPosition: number;
}

function entriesFor(r: Race, driverName: string): ClassEntry[] {
  if (r.classification && r.classification.length) return r.classification;
  return [{ driver: driverName, team: r.team, position: r.finish, dnf: r.dnf, fastestLap: r.fastestLap, isPlayer: true }];
}

export function seasonStandings(g: GameDef, allRaces: Race[], season: number, driverName: string): SeasonStandings {
  const races = inOrder(allRaces.filter((r) => r.season === season));
  const D = new Map<string, DriverStanding>();
  const T = new Map<string, TeamStanding>();
  let partial = false;

  for (const r of races) {
    if (!r.classification?.length) partial = true;
    for (const e of entriesFor(r, driverName)) {
      const pts = pointsFor(g, e.position, e.dnf, e.fastestLap);
      const key = e.isPlayer ? PLAYER : e.driver;
      const d = D.get(key) ?? { key, driver: e.isPlayer ? driverName : e.driver, team: e.team, points: 0, wins: 0, podiums: 0, bestFinish: 99, isPlayer: e.isPlayer };
      d.points += pts;
      d.team = e.team;
      if (!e.dnf) {
        if (e.position === 1) d.wins++;
        if (e.position <= 3) d.podiums++;
        d.bestFinish = Math.min(d.bestFinish, e.position);
      }
      D.set(key, d);
      const t = T.get(e.team) ?? { team: e.team, points: 0, wins: 0 };
      t.points += pts;
      if (!e.dnf && e.position === 1) t.wins++;
      T.set(e.team, t);
    }
  }

  const drivers = [...D.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.bestFinish - b.bestFinish);
  const teams = [...T.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
  const playerTeam = races.at(-1)?.team ?? "";
  return {
    season,
    races,
    drivers,
    teams,
    complete: races.length >= g.calendar.length,
    partial,
    playerPosition: drivers.findIndex((d) => d.isPlayer) + 1,
    playerTeam,
    playerTeamPosition: teams.findIndex((t) => t.team === playerTeam) + 1,
  };
}

export function seasonsOf(races: Race[]): number[] {
  return [...new Set(races.map((r) => r.season))].sort((a, b) => a - b);
}

export function titles(g: GameDef, races: Race[], driverName: string) {
  let drivers = 0;
  let constructors = 0;
  for (const s of seasonsOf(races)) {
    const st = seasonStandings(g, races, s, driverName);
    if (!st.complete) continue;
    if (st.playerPosition === 1) drivers++;
    if (st.playerTeamPosition === 1) constructors++;
  }
  return { drivers, constructors };
}

/** Points the player could still score this season, used for "title out of reach". */
export function maxPointsLeft(g: GameDef, st: SeasonStandings): number {
  const left = Math.max(0, g.calendar.length - st.races.length);
  return left * (g.points[0] + (g.fastestLapBonus ? 1 : 0));
}
