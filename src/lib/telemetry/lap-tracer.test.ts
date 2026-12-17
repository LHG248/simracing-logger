import { describe, expect, it } from "vitest";
import type { NewLap } from "@/lib/analysis/types";
import { parsePacket } from "./f1-2020";
import { LapTracer } from "./lap-tracer";
import { lapPacket, motionPacket, sessionPacket, telemetryPacket, type LapIn } from "./packets.testutil";

const ME = 3;
const LEN = 5300; // sessionPacket's track length

function drive(t: LapTracer, laps: { num: number; from?: number; to?: number; invalid?: boolean; pit?: boolean; last?: number; speed?: number }[]) {
  const feed = (b: Uint8Array) => t.feed(parsePacket(b)!);
  feed(sessionPacket({ player: ME, trackId: 3, sessionType: 5, totalLaps: 0 }));
  for (const lap of laps) {
    const speed = lap.speed ?? 200;
    for (let d = lap.from ?? 0; d <= (lap.to ?? LEN); d += 20) {
      const time = d / (speed / 3.6);
      feed(telemetryPacket(ME, { speed, throttle: 1, brake: 0, steer: 0, gear: 7 }));
      feed(motionPacket(ME, d, d / 2));
      const me: LapIn = {
        position: 1, lapNum: lap.num, lapDistance: d, currentLapTime: time,
        lastLapTime: lap.last ?? 0, s1: d > 1800 ? 31000 : 0, s2: d > 3600 ? 32000 : 0,
        invalid: lap.invalid && d > 2000, pit: lap.pit && d < 300,
      };
      const cars: LapIn[] = [];
      cars[ME] = me;
      feed(lapPacket(ME, cars));
    }
  }
}

describe("LapTracer", () => {
  it("records each finished lap with its trace and sectors", () => {
    const out: NewLap[] = [];
    const t = new LapTracer((l) => out.push(l));
    drive(t, [{ num: 1 }, { num: 2, last: 95.4, invalid: true }, { num: 3, last: 96.1, to: 100 }]);
    expect(out).toHaveLength(2);
    const [a, b] = out;
    expect(a).toMatchObject({ lapNumber: 1, lapTimeMs: 95400, track: "Bahrain", sessionKind: "qualifying", valid: true, pit: false });
    expect(a.sectorsMs).toEqual([31000, 32000, 95400 - 63000]);
    expect(a.trace!.v[100]).toBe(200);
    expect(a.trace!.x[100]).toBeCloseTo(500, 0);
    expect(a.trace!.thr[0]).toBe(100);
    expect(b).toMatchObject({ lapNumber: 2, lapTimeMs: 96100, valid: false });
  });

  it("skips a lap it joined halfway through", () => {
    const out: NewLap[] = [];
    const t = new LapTracer((l) => out.push(l));
    drive(t, [{ num: 4, from: 2500 }, { num: 5, last: 95, to: 40 }]);
    expect(out).toHaveLength(0);
  });

  it("marks laps through the pit lane", () => {
    const out: NewLap[] = [];
    const t = new LapTracer((l) => out.push(l));
    drive(t, [{ num: 1, pit: true }, { num: 2, last: 99, to: 40 }]);
    expect(out[0].pit).toBe(true);
  });

  it("keeps the lap after a flashback inside it", () => {
    const out: NewLap[] = [];
    const t = new LapTracer((l) => out.push(l));
    drive(t, [{ num: 1, to: 3000 }, { num: 1, from: 2400 }, { num: 2, last: 97, to: 40 }]);
    expect(out).toHaveLength(1);
    const tr = out[0].trace!;
    // distance and lap time both keep rising after the rewind
    for (let i = 1; i < tr.t.length; i++) expect(tr.t[i]).toBeGreaterThanOrEqual(tr.t[i - 1]);
  });
});
