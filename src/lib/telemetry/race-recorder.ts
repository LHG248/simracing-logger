// Turns a stream of F1 2020 packets into finished-race results for the career.
import type { GameId } from "@/lib/domain/games";
import type { ClassEntry, LapsLed, SetupValues } from "@/lib/domain/types";
import {
  RESULT_STATUS, SESSION_TYPES, TEAMS_2020, TRACKS_2020,
  type CarSetup, type FinalClassification, type Packet, type Participants, type Session,
} from "./f1-2020";

export interface PlayerResult {
  team: string;
  grid: number;
  finish: number;
  dnf: boolean;
  fastestLap: boolean;
  lapsLed: LapsLed;
}

export interface RaceResult {
  gameId: GameId;
  sessionUid: string;
  track: string;
  totalLaps: number;
  player: PlayerResult;
  classification: ClassEntry[];
  /** The player's car setup at the end of the race, ready to share. */
  setup: SetupValues | null;
  /** False if the app joined mid-race, so laps led may be undercounted. */
  sawWholeRace: boolean;
}

interface SessionState {
  session?: Session;
  participants?: Participants;
  setup?: CarSetup;
  lastLapNum?: number;
  firstLapSeen?: number;
  /** Player's position as they completed each lap. */
  posAtLapEnd: Map<number, number>;
  done: boolean;
}

const DNF = new Set<number>([RESULT_STATUS.disqualified, RESULT_STATUS.notClassified, RESULT_STATUS.retired]);

export function toSetupValues(s: CarSetup): SetupValues {
  const round1 = (x: number) => Math.round(x * 10) / 10;
  return {
    frontWing: s.frontWing, rearWing: s.rearWing, diffOn: s.onThrottle, diffOff: s.offThrottle, brakeBias: s.brakeBias,
    frontTyrePsi: round1((s.frontLeftTyrePressure + s.frontRightTyrePressure) / 2),
    rearTyrePsi: round1((s.rearLeftTyrePressure + s.rearRightTyrePressure) / 2),
  };
}

export class RaceRecorder {
  private sessions = new Map<string, SessionState>();

  constructor(private onRace: (r: RaceResult) => void) {}

  private state(uid: bigint): SessionState {
    const k = uid.toString();
    let s = this.sessions.get(k);
    if (!s) {
      s = { posAtLapEnd: new Map(), done: false };
      this.sessions.set(k, s);
      // Keep memory bounded across a long play session.
      if (this.sessions.size > 20) this.sessions.delete(this.sessions.keys().next().value!);
    }
    return s;
  }

  push(p: Packet) {
    const st = this.state(p.data.header.sessionUid);
    const me = p.data.header.playerCarIndex;
    switch (p.kind) {
      case "session": st.session = p.data; break;
      case "participants": st.participants = p.data; break;
      case "carSetups": st.setup = p.data.cars[me]; break;
      case "lapData": {
        const lap = p.data.laps[me];
        if (!lap || lap.currentLapNum === 0) break;
        st.firstLapSeen ??= lap.currentLapNum;
        if (st.lastLapNum !== undefined && lap.currentLapNum === st.lastLapNum + 1) {
          st.posAtLapEnd.set(st.lastLapNum, lap.carPosition);
        }
        st.lastLapNum = lap.currentLapNum;
        break;
      }
      case "finalClassification": {
        if (st.done) break;
        const result = this.finish(st, p.data);
        if (result) { st.done = true; this.onRace(result); }
        break;
      }
      case "event": break;
    }
  }

  private finish(st: SessionState, fc: FinalClassification): RaceResult | null {
    const s = st.session;
    if (!s || (s.sessionType !== SESSION_TYPES.race && s.sessionType !== SESSION_TYPES.race2)) return null;
    const track = TRACKS_2020[s.trackId];
    if (!track) return null;
    const me = fc.header.playerCarIndex;
    const names = st.participants?.cars ?? [];

    const cars = fc.cars
      .map((c, i) => ({ c, i }))
      .filter(({ c, i }) => i < fc.numCars && c.position > 0 && c.resultStatus !== RESULT_STATUS.invalid && c.resultStatus !== RESULT_STATUS.inactive);
    const timed = cars.filter(({ c }) => c.bestLapTime > 0);
    const fastestIdx = timed.length ? timed.reduce((a, b) => (b.c.bestLapTime < a.c.bestLapTime ? b : a)).i : -1;

    const classification: ClassEntry[] = cars
      .sort((a, b) => a.c.position - b.c.position)
      .map(({ c, i }) => ({
        driver: names[i]?.name || `Car ${i + 1}`,
        team: TEAMS_2020[names[i]?.teamId ?? -1] ?? "Unknown",
        position: c.position,
        dnf: DNF.has(c.resultStatus),
        fastestLap: i === fastestIdx,
        isPlayer: i === me,
      }));

    const mine = fc.cars[me];
    const meEntry = classification.find((e) => e.isPlayer);
    if (!mine || !meEntry) return null;

    // The final crossing of the line doesn't start a new lap, so take it from the result.
    if (!meEntry.dnf) st.posAtLapEnd.set(mine.numLaps, mine.position);
    let led = 0;
    for (let lap = 1; lap <= mine.numLaps; lap++) if (st.posAtLapEnd.get(lap) === 1) led++;
    const lapsLed: LapsLed = mine.numLaps > 0 && led === mine.numLaps ? "all" : led > 0 ? "some" : "none";

    return {
      gameId: "f1-2020",
      sessionUid: fc.header.sessionUid.toString(),
      track,
      totalLaps: s.totalLaps,
      player: {
        team: meEntry.team, grid: mine.gridPosition, finish: mine.position,
        dnf: meEntry.dnf, fastestLap: meEntry.fastestLap, lapsLed,
      },
      classification,
      setup: st.setup ? toSetupValues(st.setup) : null,
      sawWholeRace: (st.firstLapSeen ?? 99) <= 1,
    };
  }
}
