import { describe, expect, it } from "vitest";
import { parsePacket, RESULT_STATUS, SESSION_TYPES } from "./f1-2020";
import { RaceRecorder, type RaceResult } from "./race-recorder";
import * as P from "./packets.testutil";
import { placeRace } from "@/lib/domain/scoring";
import { GAMES } from "@/lib/domain/games";
import type { Race } from "@/lib/domain/types";

const ME = 19; // player sits in the last slot, like a career-mode seat
const grid = Array.from({ length: 20 }, (_, i) => ({ name: i === ME ? "L. Rivera" : `Driver ${i}`, teamId: Math.floor(i / 2) }));

describe("F1 2020 packet reader", () => {
  it("reads session, participants, setups and events at the spec's sizes", () => {
    const s = parsePacket(P.sessionPacket({ player: ME, trackId: 25, sessionType: SESSION_TYPES.race, totalLaps: 28 }));
    expect(s?.kind).toBe("session");
    if (s?.kind === "session") {
      expect(s.data.trackId).toBe(25);
      expect(s.data.totalLaps).toBe(28);
      expect(s.data.header.sessionUid).toBe(P.UID);
      expect(s.data.header.playerCarIndex).toBe(ME);
    }
    const p = parsePacket(P.participantsPacket(ME, grid));
    if (p?.kind !== "participants") throw new Error("not participants");
    expect(p.data.cars[ME].name).toBe("L. Rivera");
    expect(p.data.cars[ME].teamId).toBe(9);
    expect(p.data.cars[3].aiControlled).toBe(true);

    const cs = parsePacket(P.carSetupsPacket(ME));
    if (cs?.kind !== "carSetups") throw new Error("not setups");
    expect(cs.data.cars[ME]).toMatchObject({ frontWing: 7, rearWing: 6, brakeBias: 56, ballast: 5 });
    expect(cs.data.cars[ME].fuelLoad).toBeCloseTo(15);

    const e = parsePacket(P.eventPacket(ME, "FTLP", 4));
    expect(e).toMatchObject({ kind: "event", data: { code: "FTLP", vehicleIdx: 4 } });
  });

  it("ignores other games' formats and short packets", () => {
    const buf = P.sessionPacket({ player: 0, trackId: 0, sessionType: 10, totalLaps: 5 });
    new DataView(buf.buffer).setUint16(0, 2021, true);
    expect(parsePacket(buf)).toBeNull();
    expect(parsePacket(new Uint8Array(10))).toBeNull();
  });
});

function raceCars(order: number[], dnfIdx: number[] = []): P.FcCar[] {
  // order[k] = vehicle index finishing in position k+1
  const cars: P.FcCar[] = [];
  order.forEach((veh, k) => {
    const dnf = dnfIdx.includes(veh);
    cars[veh] = { position: k + 1, grid: ((veh + 3) % 20) + 1, laps: dnf ? 10 : 28, status: dnf ? RESULT_STATUS.retired : RESULT_STATUS.finished, best: 80 + k * 0.1 };
  });
  return cars;
}

function runRace(playerPositions: number[], fc: P.FcCar[], session = SESSION_TYPES.race as number) {
  const out: RaceResult[] = [];
  const rec = new RaceRecorder((r) => out.push(r));
  const feed = (b: Uint8Array) => { const p = parsePacket(b); if (p) rec.push(p); };
  feed(P.sessionPacket({ player: ME, trackId: 25, sessionType: session, totalLaps: 28 }));
  feed(P.participantsPacket(ME, grid));
  feed(P.carSetupsPacket(ME));
  playerPositions.forEach((pos, i) => {
    const laps = grid.map((_, v) => ({ position: v === ME ? pos : v + 1, lapNum: i + 1 }));
    feed(P.lapPacket(ME, laps));
  });
  feed(P.finalClassificationPacket(ME, fc));
  feed(P.finalClassificationPacket(ME, fc)); // sent twice: still one race
  return out;
}

describe("race recorder", () => {
  const order = [ME, ...Array.from({ length: 19 }, (_, i) => i)];

  it("turns a race win from the front into a grand slam result", () => {
    const fc = raceCars(order);
    fc[ME].grid = 1;
    const out = runRace(Array(28).fill(1), fc);
    expect(out).toHaveLength(1);
    const r = out[0];
    expect(r.track).toBe("Vietnam");
    expect(r.player).toEqual({ team: "Alfa Romeo", grid: 1, finish: 1, dnf: false, fastestLap: true, lapsLed: "all" });
    expect(r.classification).toHaveLength(20);
    expect(r.classification[0]).toMatchObject({ driver: "L. Rivera", isPlayer: true, position: 1 });
    expect(r.classification[1]).toMatchObject({ driver: "Driver 0", team: "Mercedes", position: 2 });
    expect(r.setup).toEqual({ frontWing: 7, rearWing: 6, diffOn: 70, diffOff: 60, brakeBias: 56, frontTyrePsi: 23, rearTyrePsi: 21.1 });
    expect(r.sawWholeRace).toBe(true);
  });

  it("counts some laps led and spots retirements", () => {
    const o = [0, 1, ME, ...Array.from({ length: 17 }, (_, i) => i + 2)];
    const out = runRace([3, 1, 1, 2, ...Array(24).fill(3)], raceCars(o, [5]));
    expect(out[0].player).toMatchObject({ finish: 3, lapsLed: "some", fastestLap: false });
    expect(out[0].classification.find((c) => c.driver === "Driver 5")?.dnf).toBe(true);
  });

  it("ignores qualifying and practice", () => {
    expect(runRace([1], raceCars(order), 5)).toHaveLength(0);
  });
});

describe("placing a race in the career", () => {
  const cal = GAMES["f1-2020"].calendar;
  const r = (season: number, round: number) => ({ season, round, createdAt: `${season}-${round}` }) as Race;
  it("starts at season 1 and follows the calendar", () => {
    expect(placeRace(cal, [], "Bahrain")).toEqual({ season: 1, round: 2 });
    expect(placeRace(cal, [r(1, 2)], "Vietnam")).toEqual({ season: 1, round: 3 });
  });
  it("moves to the next season when the calendar comes round again", () => {
    expect(placeRace(cal, [r(1, 22)], "Australia")).toEqual({ season: 2, round: 1 });
  });
});
