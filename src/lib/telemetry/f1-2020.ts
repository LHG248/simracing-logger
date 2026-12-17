// Reader for the F1 2020 UDP telemetry format (packetFormat 2020).
// Layouts follow the official Codemasters spec; all values are little-endian.
// Only the packets the career needs are decoded: session, lap data, event,
// participants, car setups and final classification.

export const PACKET = {
  motion: 0, session: 1, lapData: 2, event: 3, participants: 4,
  carSetups: 5, carTelemetry: 6, carStatus: 7, finalClassification: 8, lobbyInfo: 9,
} as const;

export const SIZES: Record<number, number> = {
  [PACKET.motion]: 1464,
  [PACKET.carTelemetry]: 1307,
  [PACKET.session]: 251,
  [PACKET.lapData]: 1190,
  [PACKET.event]: 35,
  [PACKET.participants]: 1213,
  [PACKET.carSetups]: 1102,
  [PACKET.finalClassification]: 839,
};

export const HEADER_SIZE = 24;
export const CARS = 22;

export interface Header {
  packetFormat: number;
  gameMajorVersion: number;
  gameMinorVersion: number;
  packetVersion: number;
  packetId: number;
  sessionUid: bigint;
  sessionTime: number;
  frameIdentifier: number;
  playerCarIndex: number;
  secondaryPlayerCarIndex: number;
}

export interface Session {
  header: Header;
  weather: number;
  trackTemperature: number;
  airTemperature: number;
  totalLaps: number;
  trackLength: number;
  sessionType: number;
  trackId: number;
  formula: number;
  networkGame: boolean;
}

export interface Participant {
  aiControlled: boolean;
  driverId: number;
  teamId: number;
  raceNumber: number;
  nationality: number;
  name: string;
}

export interface Participants {
  header: Header;
  numActiveCars: number;
  cars: Participant[];
}

export interface Lap {
  lastLapTime: number;
  currentLapTime: number;
  sector1TimeMs: number;
  sector2TimeMs: number;
  bestLapTime: number;
  lapDistance: number;
  totalDistance: number;
  carPosition: number;
  currentLapNum: number;
  pitStatus: number;
  sector: number;
  currentLapInvalid: boolean;
  penalties: number;
  gridPosition: number;
  driverStatus: number;
  resultStatus: number;
}

export interface LapData {
  header: Header;
  laps: Lap[];
}

export interface Classification {
  position: number;
  numLaps: number;
  gridPosition: number;
  points: number;
  numPitStops: number;
  resultStatus: number;
  bestLapTime: number;
  totalRaceTime: number;
  penaltiesTime: number;
  numPenalties: number;
  numTyreStints: number;
}

export interface FinalClassification {
  header: Header;
  numCars: number;
  cars: Classification[];
}

export interface CarSetup {
  frontWing: number;
  rearWing: number;
  onThrottle: number;
  offThrottle: number;
  frontCamber: number;
  rearCamber: number;
  frontToe: number;
  rearToe: number;
  frontSuspension: number;
  rearSuspension: number;
  frontAntiRollBar: number;
  rearAntiRollBar: number;
  frontSuspensionHeight: number;
  rearSuspensionHeight: number;
  brakePressure: number;
  brakeBias: number;
  rearLeftTyrePressure: number;
  rearRightTyrePressure: number;
  frontLeftTyrePressure: number;
  frontRightTyrePressure: number;
  ballast: number;
  fuelLoad: number;
}

export interface CarSetups {
  header: Header;
  cars: CarSetup[];
}

export interface CarMotion {
  worldPositionX: number;
  worldPositionY: number;
  worldPositionZ: number;
  gForceLateral: number;
  gForceLongitudinal: number;
  yaw: number;
}

export interface Motion {
  header: Header;
  cars: CarMotion[];
}

export interface CarTelemetry {
  /** km/h */
  speed: number;
  /** 0 to 1 */
  throttle: number;
  /** -1 (full left) to 1 (full right) */
  steer: number;
  /** 0 to 1 */
  brake: number;
  /** -1 reverse, 0 neutral, 1 to 8 */
  gear: number;
  engineRpm: number;
  drs: boolean;
}

export interface Telemetry {
  header: Header;
  cars: CarTelemetry[];
}

export interface EventPacket {
  header: Header;
  code: string;
  /** Vehicle index for events that name one (FTLP, RTMT, RCWN, TMPT, PENA, SPTP). */
  vehicleIdx: number | null;
}

export type Packet =
  | { kind: "motion"; data: Motion }
  | { kind: "carTelemetry"; data: Telemetry }
  | { kind: "session"; data: Session }
  | { kind: "lapData"; data: LapData }
  | { kind: "event"; data: EventPacket }
  | { kind: "participants"; data: Participants }
  | { kind: "carSetups"; data: CarSetups }
  | { kind: "finalClassification"; data: FinalClassification };

/** Small cursor over a DataView. */
class Reader {
  constructor(private v: DataView, public o = 0) {}
  u8() { return this.v.getUint8(this.o++); }
  i8() { return this.v.getInt8(this.o++); }
  u16() { const x = this.v.getUint16(this.o, true); this.o += 2; return x; }
  u32() { const x = this.v.getUint32(this.o, true); this.o += 4; return x; }
  u64() { const x = this.v.getBigUint64(this.o, true); this.o += 8; return x; }
  f32() { const x = this.v.getFloat32(this.o, true); this.o += 4; return x; }
  f64() { const x = this.v.getFloat64(this.o, true); this.o += 8; return x; }
  skip(n: number) { this.o += n; }
  str(n: number) {
    const bytes = new Uint8Array(this.v.buffer, this.v.byteOffset + this.o, n);
    this.o += n;
    const end = bytes.indexOf(0);
    return new TextDecoder().decode(end === -1 ? bytes : bytes.subarray(0, end));
  }
}

function view(buf: ArrayBuffer | Uint8Array): DataView {
  return buf instanceof Uint8Array ? new DataView(buf.buffer, buf.byteOffset, buf.byteLength) : new DataView(buf);
}

export function readHeader(r: Reader): Header {
  return {
    packetFormat: r.u16(), gameMajorVersion: r.u8(), gameMinorVersion: r.u8(), packetVersion: r.u8(),
    packetId: r.u8(), sessionUid: r.u64(), sessionTime: r.f32(), frameIdentifier: r.u32(),
    playerCarIndex: r.u8(), secondaryPlayerCarIndex: r.u8(),
  };
}

function readSession(r: Reader, header: Header): Session {
  const weather = r.u8(), trackTemperature = r.i8(), airTemperature = r.i8(), totalLaps = r.u8();
  const trackLength = r.u16(), sessionType = r.u8(), trackId = r.i8(), formula = r.u8();
  r.skip(2 + 2); // time left, duration
  r.skip(5); // pit speed limit, paused, spectating, spectator index, SLI Pro
  r.skip(1 + 21 * 5); // marshal zones
  r.skip(1); // safety car status
  const networkGame = r.u8() === 1;
  return { header, weather, trackTemperature, airTemperature, totalLaps, trackLength, sessionType, trackId, formula, networkGame };
}

function readParticipants(r: Reader, header: Header): Participants {
  const numActiveCars = r.u8();
  const cars: Participant[] = [];
  for (let i = 0; i < CARS; i++) {
    const aiControlled = r.u8() === 1, driverId = r.u8(), teamId = r.u8(), raceNumber = r.u8(), nationality = r.u8();
    const name = r.str(48);
    r.skip(1); // your telemetry setting
    cars.push({ aiControlled, driverId, teamId, raceNumber, nationality, name });
  }
  return { header, numActiveCars, cars };
}

function readLapData(r: Reader, header: Header): LapData {
  const laps: Lap[] = [];
  for (let i = 0; i < CARS; i++) {
    const lastLapTime = r.f32(), currentLapTime = r.f32();
    const sector1TimeMs = r.u16(), sector2TimeMs = r.u16();
    const bestLapTime = r.f32();
    r.skip(1 + 6 + 9); // best lap number, best lap sectors, best overall sectors
    const lapDistance = r.f32(), totalDistance = r.f32();
    r.skip(4); // safety car delta
    laps.push({
      lastLapTime, currentLapTime, sector1TimeMs, sector2TimeMs, bestLapTime, lapDistance, totalDistance,
      carPosition: r.u8(), currentLapNum: r.u8(), pitStatus: r.u8(), sector: r.u8(),
      currentLapInvalid: r.u8() === 1, penalties: r.u8(), gridPosition: r.u8(),
      driverStatus: r.u8(), resultStatus: r.u8(),
    });
  }
  return { header, laps };
}

function readFinalClassification(r: Reader, header: Header): FinalClassification {
  const numCars = r.u8();
  const cars: Classification[] = [];
  for (let i = 0; i < CARS; i++) {
    const c: Classification = {
      position: r.u8(), numLaps: r.u8(), gridPosition: r.u8(), points: r.u8(), numPitStops: r.u8(),
      resultStatus: r.u8(), bestLapTime: r.f32(), totalRaceTime: r.f64(), penaltiesTime: r.u8(),
      numPenalties: r.u8(), numTyreStints: r.u8(),
    };
    r.skip(16); // tyre stints actual + visual
    cars.push(c);
  }
  return { header, numCars, cars };
}

function readCarSetups(r: Reader, header: Header): CarSetups {
  const cars: CarSetup[] = [];
  for (let i = 0; i < CARS; i++) {
    cars.push({
      frontWing: r.u8(), rearWing: r.u8(), onThrottle: r.u8(), offThrottle: r.u8(),
      frontCamber: r.f32(), rearCamber: r.f32(), frontToe: r.f32(), rearToe: r.f32(),
      frontSuspension: r.u8(), rearSuspension: r.u8(), frontAntiRollBar: r.u8(), rearAntiRollBar: r.u8(),
      frontSuspensionHeight: r.u8(), rearSuspensionHeight: r.u8(), brakePressure: r.u8(), brakeBias: r.u8(),
      rearLeftTyrePressure: r.f32(), rearRightTyrePressure: r.f32(), frontLeftTyrePressure: r.f32(), frontRightTyrePressure: r.f32(),
      ballast: r.u8(), fuelLoad: r.f32(),
    });
  }
  return { header, cars };
}

function readMotion(r: Reader, header: Header): Motion {
  const cars: CarMotion[] = [];
  for (let i = 0; i < CARS; i++) {
    const worldPositionX = r.f32(), worldPositionY = r.f32(), worldPositionZ = r.f32();
    r.skip(12 + 6 + 6); // velocity, forward and right direction
    const gForceLateral = r.f32(), gForceLongitudinal = r.f32();
    r.skip(4); // vertical g
    const yaw = r.f32();
    r.skip(8); // pitch, roll
    cars.push({ worldPositionX, worldPositionY, worldPositionZ, gForceLateral, gForceLongitudinal, yaw });
  }
  return { header, cars }; // the player-only extra data that follows isn't needed
}

function readTelemetry(r: Reader, header: Header): Telemetry {
  const cars: CarTelemetry[] = [];
  for (let i = 0; i < CARS; i++) {
    const speed = r.u16(), throttle = r.f32(), steer = r.f32(), brake = r.f32();
    r.skip(1); // clutch
    const gear = r.i8(), engineRpm = r.u16(), drs = r.u8() === 1;
    r.skip(1 + 8 + 4 + 4 + 2 + 16 + 4); // rev lights, brake/tyre/engine temps, tyre pressures, surface
    cars.push({ speed, throttle, steer, brake, gear, engineRpm, drs });
  }
  return { header, cars };
}

const VEHICLE_EVENTS = new Set(["FTLP", "RTMT", "TMPT", "RCWN", "PENA", "SPTP"]);

function readEvent(r: Reader, header: Header): EventPacket {
  const code = String.fromCharCode(r.u8(), r.u8(), r.u8(), r.u8());
  // PENA starts with penalty type and infringement type, then the vehicle index.
  if (code === "PENA") r.skip(2);
  const vehicleIdx = VEHICLE_EVENTS.has(code) ? r.u8() : null;
  return { header, code, vehicleIdx };
}

/**
 * Decodes one UDP datagram. Returns null for packets that aren't F1 2020,
 * are the wrong size, or aren't needed by the career.
 */
export function parsePacket(buf: ArrayBuffer | Uint8Array): Packet | null {
  const v = view(buf);
  if (v.byteLength < HEADER_SIZE) return null;
  const r = new Reader(v);
  const header = readHeader(r);
  if (header.packetFormat !== 2020) return null;
  const expected = SIZES[header.packetId];
  if (expected === undefined || v.byteLength < expected) return null;
  switch (header.packetId) {
    case PACKET.motion: return { kind: "motion", data: readMotion(r, header) };
    case PACKET.carTelemetry: return { kind: "carTelemetry", data: readTelemetry(r, header) };
    case PACKET.session: return { kind: "session", data: readSession(r, header) };
    case PACKET.lapData: return { kind: "lapData", data: readLapData(r, header) };
    case PACKET.event: return { kind: "event", data: readEvent(r, header) };
    case PACKET.participants: return { kind: "participants", data: readParticipants(r, header) };
    case PACKET.carSetups: return { kind: "carSetups", data: readCarSetups(r, header) };
    case PACKET.finalClassification: return { kind: "finalClassification", data: readFinalClassification(r, header) };
    default: return null;
  }
}

/** Track IDs from the F1 2020 spec, mapped to the names in the game calendar. */
export const TRACKS_2020: Record<number, string> = {
  0: "Australia", 1: "France", 2: "China", 3: "Bahrain", 4: "Spain", 5: "Monaco", 6: "Canada",
  7: "Britain", 9: "Hungary", 10: "Belgium", 11: "Italy", 12: "Singapore", 13: "Japan",
  14: "Abu Dhabi", 15: "USA", 16: "Brazil", 17: "Austria", 18: "Russia", 19: "Mexico",
  20: "Azerbaijan", 21: "Bahrain", 22: "Britain", 23: "USA", 24: "Japan", 25: "Vietnam", 26: "Netherlands",
};

/** Team IDs from the F1 2020 spec, for the current-season teams. */
export const TEAMS_2020: Record<number, string> = {
  0: "Mercedes", 1: "Ferrari", 2: "Red Bull", 3: "Williams", 4: "Racing Point", 5: "Renault",
  6: "AlphaTauri", 7: "Haas", 8: "McLaren", 9: "Alfa Romeo", 255: "My Team",
};

export const SESSION_TYPES = { race: 10, race2: 11 } as const;

/** Result statuses: 3 finished; 4 disqualified, 5 not classified and 6 retired count as DNF. */
export const RESULT_STATUS = { invalid: 0, inactive: 1, active: 2, finished: 3, disqualified: 4, notClassified: 5, retired: 6 } as const;
