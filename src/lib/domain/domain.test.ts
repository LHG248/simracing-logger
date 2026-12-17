import { describe, expect, it } from "vitest";
import { GAMES } from "./games";
import { pointsFor, raceFlags } from "./scoring";
import { careerStats } from "./stats";
import { seasonStandings, titles } from "./standings";
import { unlockedIds } from "./milestones";
import type { ClassEntry, Race } from "./types";

const f120 = GAMES["f1-2020"];
const f125 = GAMES["f1-25"];
let n = 0;
function race(p: Partial<Race>): Race {
  n++;
  return {
    id: String(n), careerId: "c", season: 1, round: n, track: f120.calendar[(n - 1) % 22], team: "Williams",
    grid: 5, finish: 5, dnf: false, lapsLed: "none", fastestLap: false, source: "manual",
    classification: null, createdAt: new Date(2026, 0, n).toISOString(), ...p,
  };
}

describe("points", () => {
  it("gives the fastest-lap point in F1 2020 only inside the top 10", () => {
    expect(pointsFor(f120, 1, false, true)).toBe(26);
    expect(pointsFor(f120, 11, false, true)).toBe(0);
    expect(pointsFor(f120, 3, true, true)).toBe(0);
  });
  it("has no fastest-lap point in F1 25", () => {
    expect(pointsFor(f125, 1, false, true)).toBe(25);
  });
});

describe("race flags", () => {
  it("needs every lap led for a grand slam", () => {
    const hat = raceFlags(race({ grid: 1, finish: 1, fastestLap: true, lapsLed: "some" }));
    expect(hat.hatTrick).toBe(true);
    expect(hat.grandSlam).toBe(false);
    expect(raceFlags(race({ grid: 1, finish: 1, fastestLap: true, lapsLed: "all" })).grandSlam).toBe(true);
  });
  it("does not count a DNF as a win or podium", () => {
    const f = raceFlags(race({ finish: 1, dnf: true }));
    expect(f.win || f.podium).toBe(false);
  });
});

describe("career stats", () => {
  it("tracks streaks and firsts in race order", () => {
    n = 0;
    const rs = [
      race({ finish: 1 }), race({ finish: 1 }), race({ finish: 4 }),
      race({ finish: 1, grid: 1 }), race({ finish: 1 }), race({ finish: 1 }),
    ];
    const s = careerStats(f120, rs.reverse(), "Me");
    expect(s.wins).toBe(5);
    expect(s.longestWinStreak).toBe(3);
    expect(s.firsts.win?.round).toBe(1);
    expect(s.firsts.pole?.round).toBe(4);
    expect(unlockedIds(s)).toContain("on-a-roll");
  });
});

function classification(order: [string, string][], playerAt: number, fl = 0): ClassEntry[] {
  return order.map(([driver, team], i) => ({
    driver, team, position: i + 1, dnf: false, fastestLap: i === fl, isPlayer: i === playerAt,
  }));
}

describe("standings", () => {
  const grid: [string, string][] = [["Me", "Williams"], ["Ana", "Mercedes"], ["Bo", "Mercedes"], ["Cy", "Williams"]];
  it("adds up drivers and constructors from full classifications", () => {
    n = 0;
    const rs = [
      race({ finish: 1, classification: classification(grid, 0) }),
      race({ finish: 2, classification: classification([grid[1], grid[0], grid[2], grid[3]], 1, 0) }),
    ];
    const st = seasonStandings(f120, rs, 1, "Me");
    expect(st.drivers[0]).toMatchObject({ driver: "Me", points: 26 + 18, isPlayer: true });
    expect(st.drivers[1]).toMatchObject({ driver: "Ana", points: 18 + 26 });
    // tie on points: more wins first; both have 1, best finish both 1 -> stable order acceptable
    expect(st.teams.find((t) => t.team === "Mercedes")?.points).toBe(18 + 15 + 26 + 15);
    expect(st.partial).toBe(false);
  });
  it("marks a season partial when a race has only the player's result", () => {
    n = 0;
    const st = seasonStandings(f120, [race({ finish: 3 })], 1, "Me");
    expect(st.partial).toBe(true);
    expect(st.drivers).toHaveLength(1);
    expect(st.drivers[0].points).toBe(15);
  });
  it("counts a title only when the season is complete", () => {
    n = 0;
    const rs = Array.from({ length: 21 }, () => race({ finish: 1, classification: classification(grid, 0) }));
    expect(titles(f120, rs, "Me").drivers).toBe(0);
    rs.push(race({ finish: 1, classification: classification(grid, 0) }));
    expect(titles(f120, rs, "Me")).toEqual({ drivers: 1, constructors: 1 });
  });
});
