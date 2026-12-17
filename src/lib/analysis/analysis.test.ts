import { describe, expect, it } from "vitest";
import { compareLaps, findCorners } from "./compare";
import { resample, type Sample } from "./resample";
import { syntheticLap } from "./synthetic";
import { formatLapTime } from "./types";

describe("synthetic laps", () => {
  it("produce a believable lap of the sample circuit", () => {
    const lap = syntheticLap();
    const time = lap.t.at(-1)!;
    expect(time).toBeGreaterThan(60);
    expect(time).toBeLessThan(110);
    expect(Math.max(...lap.v)).toBeGreaterThan(280);
    expect(Math.min(...lap.v)).toBeLessThan(130);
  });
});

describe("corner detection", () => {
  it("finds the circuit's corners, treating the chicane as one", () => {
    const corners = findCorners(syntheticLap());
    // 11 corners on the map, of which two pairs are linked and one is flat out
    expect(corners.length).toBeGreaterThanOrEqual(6);
    expect(corners.length).toBeLessThanOrEqual(10);
  });
});

describe("lap comparison", () => {
  const ref = syntheticLap();

  it("shows no gap between identical laps", () => {
    const c = compareLaps(ref, syntheticLap());
    expect(c.total).toBe(0);
    expect(c.summary.filter((s) => s.includes("lose"))).toHaveLength(0);
  });

  it("finds the corner where the driver brakes early and carries less speed", () => {
    const slow = syntheticLap({ brakeEarly: { 0: 30 }, apex: { 0: 0.92 } });
    const c = compareLaps(ref, slow);
    expect(c.total).toBeGreaterThan(0.1);
    const worst = [...c.corners].sort((a, b) => b.timeDelta - a.timeDelta)[0];
    expect(worst.number).toBe(1);
    expect(worst.tips.join(" ")).toMatch(/brake \d+ m earlier/);
    expect(worst.tips.join(" ")).toMatch(/less through the apex/);
    expect(c.summary[0]).toMatch(/^Corner 1: you lose 0\.\d\d s\./);
  });

  it("spots a late throttle pickup on the exit", () => {
    const lazy = syntheticLap({ lateThrottle: { 0: 40 } });
    const c = compareLaps(ref, lazy);
    expect(c.total).toBeGreaterThan(0.05);
    const worst = [...c.corners].sort((a, b) => b.timeDelta - a.timeDelta)[0];
    expect(worst.tips.join(" ")).toMatch(/throttle/i);
  });

  it("credits a corner where the lap is faster", () => {
    const fast = syntheticLap({ apex: { 0: 0.9 } });
    const c = compareLaps(fast, ref); // ref is now the quicker one through corner 1
    expect(c.total).toBeLessThan(0);
    expect(c.summary.some((s) => s.startsWith("Your best corner is 1"))).toBe(true);
  });
});

describe("resampling", () => {
  const lap = syntheticLap();
  const raw: Sample[] = lap.t.map((t, i) => ({ d: i * 5 + 1.3, t, v: lap.v[i], thr: lap.thr[i], brk: lap.brk[i], str: 0, gear: lap.gear[i], x: lap.x[i], z: lap.z[i] }));
  const length = (lap.t.length - 1) * 5;

  it("rebuilds an even trace from uneven samples", () => {
    const thinned = raw.filter((_, i) => i % 3 !== 1);
    const tr = resample(thinned, length)!;
    expect(tr).not.toBeNull();
    expect(tr.t.length).toBeGreaterThan(lap.t.length - 3);
    expect(Math.abs(tr.t.at(-1)! - lap.t.at(-1)!)).toBeLessThan(0.2);
  });

  it("refuses laps joined mid-way or with big gaps", () => {
    expect(resample(raw.slice(40), length)).toBeNull();
    expect(resample([...raw.slice(0, 100), ...raw.slice(140)], length)).toBeNull();
  });
});

describe("lap time format", () => {
  it("formats like a timing screen", () => {
    expect(formatLapTime(83456)).toBe("1:23.456");
    expect(formatLapTime(59001)).toBe("59.001");
  });
});

describe("track map colours", async () => {
  const { trends, runs } = await import("./track-map");
  const { sampleLaps } = await import("./sample-laps");

  it("marks the stretch where time is lost and leaves the rest even", () => {
    const ref = syntheticLap();
    const slow = syntheticLap({ brakeEarly: { 0: 30 }, apex: { 0: 0.92 } });
    const c = compareLaps(ref, slow);
    const tr = trends(c.delta, c.step);
    const corner = c.corners[0];
    const inCorner = tr.slice(corner.start / c.step, corner.end / c.step + 1);
    expect(Math.max(...inCorner)).toBeGreaterThanOrEqual(1);
    expect(tr.slice(corner.end / c.step + 20, corner.end / c.step + 60).every((x) => x === 0)).toBe(true);
    const r = runs(tr);
    expect(r[0].from).toBe(0);
    expect(r.at(-1)!.to).toBe(tr.length - 1);
    for (let i = 1; i < r.length; i++) expect(r[i].from).toBe(r[i - 1].to);
  });

  it("builds a sample session with one invalid lap and a clear best lap", () => {
    const laps = sampleLaps();
    expect(laps).toHaveLength(5);
    expect(laps.filter((l) => !l.valid)).toHaveLength(1);
    const best = [...laps].filter((l) => l.valid).sort((a, b) => a.lapTimeMs - b.lapTimeMs)[0];
    expect(best.lapNumber).toBe(4);
    for (const l of laps) expect(l.sectorsMs.reduce((a, b) => a + b, 0)).toBe(l.lapTimeMs);
  });
});
