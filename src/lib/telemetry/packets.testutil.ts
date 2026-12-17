// Builds F1 2020 packets byte by byte, for tests. Kept separate from the reader
// so a layout mistake in one shows up as a size or value mismatch in the other.
import { CARS, PACKET, SIZES } from "./f1-2020";

class Writer {
  v: DataView;
  o = 0;
  constructor(public size: number) { this.v = new DataView(new ArrayBuffer(size)); }
  u8(x: number) { this.v.setUint8(this.o++, x); return this; }
  i8(x: number) { this.v.setInt8(this.o++, x); return this; }
  u16(x: number) { this.v.setUint16(this.o, x, true); this.o += 2; return this; }
  u32(x: number) { this.v.setUint32(this.o, x, true); this.o += 4; return this; }
  u64(x: bigint) { this.v.setBigUint64(this.o, x, true); this.o += 8; return this; }
  f32(x: number) { this.v.setFloat32(this.o, x, true); this.o += 4; return this; }
  f64(x: number) { this.v.setFloat64(this.o, x, true); this.o += 8; return this; }
  zeros(n: number) { this.o += n; return this; }
  str(s: string, n: number) {
    const b = new TextEncoder().encode(s).subarray(0, n - 1);
    new Uint8Array(this.v.buffer, this.o, n).set(b);
    this.o += n;
    return this;
  }
  done() {
    if (this.o !== this.size) throw new Error(`wrote ${this.o} bytes, expected ${this.size}`);
    return new Uint8Array(this.v.buffer);
  }
}

export const UID = 0x1234_5678_9abc_def0n;

function header(w: Writer, id: number, player: number, uid = UID) {
  w.u16(2020).u8(1).u8(18).u8(1).u8(id).u64(uid).f32(100).u32(1).u8(player).u8(255);
}

export function sessionPacket(o: { player: number; trackId: number; sessionType: number; totalLaps: number; trackLength?: number }) {
  const w = new Writer(SIZES[PACKET.session]);
  header(w, PACKET.session, o.player);
  w.u8(0).i8(30).i8(22).u8(o.totalLaps).u16(o.trackLength ?? 5300).u8(o.sessionType).i8(o.trackId).u8(0);
  w.u16(1000).u16(7200);
  w.u8(80).u8(0).u8(0).u8(255).u8(0);
  w.u8(0).zeros(21 * 5);
  w.u8(0).u8(0);
  w.u8(0).zeros(20 * 5);
  return w.done();
}

export function participantsPacket(player: number, cars: { name: string; teamId: number }[]) {
  const w = new Writer(SIZES[PACKET.participants]);
  header(w, PACKET.participants, player);
  w.u8(cars.length);
  for (let i = 0; i < CARS; i++) {
    const c = cars[i];
    w.u8(c && i !== player ? 1 : 0).u8(i).u8(c?.teamId ?? 0).u8(i + 1).u8(0).str(c?.name ?? "", 48).u8(1);
  }
  return w.done();
}

export interface LapIn {
  position: number;
  lapNum: number;
  lapDistance?: number;
  currentLapTime?: number;
  lastLapTime?: number;
  s1?: number;
  s2?: number;
  invalid?: boolean;
  pit?: boolean;
}

export function lapPacket(player: number, laps: LapIn[]) {
  const w = new Writer(SIZES[PACKET.lapData]);
  header(w, PACKET.lapData, player);
  for (let i = 0; i < CARS; i++) {
    const l = laps[i];
    w.f32(l?.lastLapTime ?? 90).f32(l?.currentLapTime ?? 30).u16(l?.s1 ?? 30000).u16(l?.s2 ?? 30000);
    w.f32(89.5).u8(1).u16(1).u16(1).u16(1).zeros(9);
    w.f32(l?.lapDistance ?? 100).f32(1000).f32(0);
    w.u8(l?.position ?? 0).u8(l?.lapNum ?? 0).u8(l?.pit ? 1 : 0).u8(0).u8(l?.invalid ? 1 : 0).u8(0).u8(l?.position ?? 0).u8(4).u8(2);
  }
  return w.done();
}

export interface TelIn { speed: number; throttle: number; brake: number; steer: number; gear: number }

export function telemetryPacket(player: number, me: TelIn) {
  const w = new Writer(SIZES[PACKET.carTelemetry]);
  header(w, PACKET.carTelemetry, player);
  for (let i = 0; i < CARS; i++) {
    const t = i === player ? me : { speed: 200, throttle: 1, brake: 0, steer: 0, gear: 7 };
    w.u16(t.speed).f32(t.throttle).f32(t.steer).f32(t.brake).u8(0).i8(t.gear).u16(11000).u8(0).u8(50);
    w.zeros(8 + 4 + 4).u16(100).zeros(16 + 4);
  }
  w.u32(0).u8(0).u8(255).i8(0);
  return w.done();
}

export function motionPacket(player: number, x: number, z: number) {
  const w = new Writer(SIZES[PACKET.motion]);
  header(w, PACKET.motion, player);
  for (let i = 0; i < CARS; i++) {
    w.f32(i === player ? x : 0).f32(1).f32(i === player ? z : 0).zeros(12 + 6 + 6).f32(1.5).f32(-0.5).f32(1).f32(0.3).zeros(8);
  }
  w.zeros(SIZES[PACKET.motion] - w.o); // player-only extra data
  return w.done();
}

export interface FcCar { position: number; grid: number; laps: number; status: number; best: number }

export function finalClassificationPacket(player: number, cars: FcCar[]) {
  const w = new Writer(SIZES[PACKET.finalClassification]);
  header(w, PACKET.finalClassification, player);
  w.u8(cars.length);
  for (let i = 0; i < CARS; i++) {
    const c = cars[i];
    w.u8(c?.position ?? 0).u8(c?.laps ?? 0).u8(c?.grid ?? 0).u8(0).u8(1).u8(c?.status ?? 0);
    w.f32(c?.best ?? 0).f64(5400).u8(0).u8(0).u8(2).zeros(16);
  }
  return w.done();
}

export function carSetupsPacket(player: number) {
  const w = new Writer(SIZES[PACKET.carSetups]);
  header(w, PACKET.carSetups, player);
  for (let i = 0; i < CARS; i++) {
    w.u8(7).u8(6).u8(70).u8(60).f32(-3).f32(-1.5).f32(0.05).f32(0.2);
    w.u8(5).u8(4).u8(6).u8(5).u8(3).u8(4).u8(100).u8(56);
    w.f32(21.1).f32(21.1).f32(23).f32(23).u8(5).f32(15);
  }
  return w.done();
}

export function eventPacket(player: number, code: string, vehicleIdx = 0) {
  const w = new Writer(SIZES[PACKET.event]);
  header(w, PACKET.event, player);
  for (const ch of code) w.u8(ch.charCodeAt(0));
  w.u8(vehicleIdx).zeros(6);
  return w.done();
}
