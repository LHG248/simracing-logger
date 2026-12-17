// Builds a believable sample career with full-grid classifications, so a new
// user can see every feature before logging their own races.
import { game, type GameDef, type GameId } from "./games";
import type { ClassEntry, NewRace } from "./types";

const RIVALS = [
  "Marco Bellini", "Jonas Krüger", "Tomás Ríos", "Aiden Clarke", "Yuki Mori", "Pierre Laval",
  "Oskar Lind", "Diego Navarro", "Sam Whitford", "Ivan Petrov", "Luca Ferri", "Noah Becker",
  "Rafael Costa", "Kai Andersen", "Hugo Martin", "Leo Jansen", "Mateo Silva", "Finn O'Connor",
  "Arjun Mehta", "Theo Duval",
];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Team strength 1.0 (front) down to ~0.4 (back), by list order. */
const pace = (g: GameDef, team: string) => {
  const i = g.teams.findIndex((t) => t.name === team);
  return 1 - (i < 0 ? 5 : i) * 0.065;
};

function rivalsFor(g: GameDef, playerTeam: string) {
  const out: { driver: string; team: string; skill: number }[] = [];
  let k = 0;
  for (const t of g.teams) {
    for (let seat = 0; seat < 2; seat++) {
      const driver = RIVALS[k++ % RIVALS.length];
      if (t.name === playerTeam && seat === 1) continue;
      out.push({ driver, team: t.name, skill: ((k * 37) % 10) / 40 });
    }
  }
  return out;
}

/** Simulates the other 19 cars and places the player at their result. */
export function simulateClassification(
  g: GameDef, driverName: string, r: Pick<NewRace, "team" | "finish" | "dnf" | "fastestLap">, seed: number,
): ClassEntry[] {
  const R = rng(seed);
  const others = rivalsFor(g, r.team).map((d) => ({ ...d, p: pace(g, d.team) + d.skill + R() * 0.45, out: R() < 0.04 }));
  others.sort((a, b) => b.p - a.p);
  const order: Omit<ClassEntry, "position">[] = others.filter((d) => !d.out).map((d) => ({ driver: d.driver, team: d.team, dnf: false, fastestLap: false, isPlayer: false }));
  const me = { driver: driverName, team: r.team, dnf: r.dnf, fastestLap: r.fastestLap, isPlayer: true };
  if (!r.dnf) order.splice(Math.min(r.finish - 1, order.length), 0, me);
  for (const d of others.filter((x) => x.out)) order.push({ driver: d.driver, team: d.team, dnf: true, fastestLap: false, isPlayer: false });
  if (r.dnf) order.push(me);
  if (!r.fastestLap) {
    const c = order.filter((x) => !x.dnf && !x.isPlayer).slice(0, 6);
    if (c.length) c[Math.floor(R() * c.length)].fastestLap = true;
  }
  return order.map((e, i) => ({ ...e, position: i + 1 }));
}

export function sampleCareerRaces(gameId: GameId, careerId: string, driverName: string): NewRace[] {
  const g = game(gameId);
  const R = rng(2020);
  const teams = [g.teams[9].name, g.teams[2].name, g.teams[0].name];
  const plan: [number, number, string][] = [[1, g.calendar.length, teams[0]], [2, g.calendar.length, teams[1]], [3, 7, teams[2]]];
  const races: NewRace[] = [];
  for (const [season, count, team] of plan) {
    for (let i = 0; i < count; i++) {
      const my = pace(g, team) + Math.min(0.2 + races.length * 0.012, 0.7);
      const field = rivalsFor(g, team).map((d) => pace(g, d.team) + d.skill + R() * 0.45);
      const q = my + R() * 0.3;
      const grid = Math.min(g.gridSize, 1 + field.filter((p) => p > q).length);
      const rp = my + R() * 0.4;
      const dnf = R() < 0.05;
      const finish = dnf ? g.gridSize : 1 + field.filter((p) => p > rp).length;
      const fastestLap = !dnf && finish <= 3 && R() < 0.4;
      const lapsLed = !dnf && finish === 1 ? (grid === 1 && R() < 0.5 ? "all" : "some") : finish <= 3 && R() < 0.3 ? "some" : "none";
      const base = { team, finish, dnf, fastestLap };
      races.push({
        careerId, season, round: i + 1, track: g.calendar[i], team, grid, finish, dnf, lapsLed, fastestLap,
        source: "telemetry", classification: simulateClassification(g, driverName, base, season * 100 + i),
      });
    }
  }
  return races;
}
