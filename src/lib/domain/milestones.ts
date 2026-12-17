import type { CareerStats } from "./stats";
import type { Race } from "./types";

export interface Milestone {
  id: string;
  name: string;
  description: string;
  /** [current, target] */
  progress: (s: CareerStats) => [number, number];
  firstRace?: (s: CareerStats) => Race | undefined;
}

const count = (id: string, name: string, description: string, get: (s: CareerStats) => number, target: number, firstRace?: Milestone["firstRace"]): Milestone =>
  ({ id, name, description, progress: (s) => [get(s), target], firstRace });

export const MILESTONES: Milestone[] = [
  count("first-points", "First points", "Finish in the top 10", (s) => (s.points > 0 ? 1 : 0), 1),
  count("first-podium", "First podium", "Finish in the top 3", (s) => s.podiums, 1, (s) => s.firsts.podium),
  count("maiden-pole", "Maiden pole", "Start a race from P1", (s) => s.poles, 1, (s) => s.firsts.pole),
  count("maiden-win", "Maiden win", "Win a race", (s) => s.wins, 1, (s) => s.firsts.win),
  count("hat-trick", "Hat-trick", "Pole, win and fastest lap in one race", (s) => s.hatTricks, 1, (s) => s.firsts.hatTrick),
  count("grand-slam", "Grand slam", "Pole, win, fastest lap and lead every lap", (s) => s.grandSlams, 1, (s) => s.firsts.grandSlam),
  count("world-champion", "World champion", "Win the drivers' championship", (s) => s.driversTitles, 1),
  count("constructors-champion", "Constructors' champion", "Win the constructors' title with your team", (s) => s.constructorsTitles, 1),
  count("back-to-back", "Back to back", "Win two drivers' titles", (s) => s.driversTitles, 2),
  count("on-a-roll", "On a roll", "Win 3 races in a row", (s) => s.longestWinStreak, 3),
  count("ten-wins", "Ten wins", "Reach 10 career wins", (s) => s.wins, 10),
  count("podium-machine", "Podium machine", "25 career podiums", (s) => s.podiums, 25),
  count("pole-sitter", "Pole sitter", "10 career poles", (s) => s.poles, 10),
  count("half-century", "Half century", "Start 50 races", (s) => s.starts, 50),
  count("bulletproof", "Bulletproof", "10 races in a row in the points", (s) => s.longestPointsStreak, 10),
  count("world-tour", "World tour", "Win at 10 different tracks", (s) => s.tracksWonAt.length, 10),
  count("passing-senna", "Passing Senna", "More than 41 career wins", (s) => s.wins, 42),
];

export function isUnlocked(m: Milestone, s: CareerStats): boolean {
  const [a, b] = m.progress(s);
  return a >= b;
}

export function unlockedIds(s: CareerStats): string[] {
  return MILESTONES.filter((m) => isUnlocked(m, s)).map((m) => m.id);
}

/** Approximate real-world career win totals, for comparison only. */
export const GREATS: [string, number][] = [
  ["Ayrton Senna", 41],
  ["Sebastian Vettel", 53],
  ["Michael Schumacher", 91],
  ["Lewis Hamilton", 105],
];
