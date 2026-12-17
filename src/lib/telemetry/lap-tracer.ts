// Records every lap the player drives: speed, throttle, brake, steering, gear
// and track position, sampled each time the game sends lap data, then
// resampled to a fixed distance grid so laps can be compared point by point.
import { resample, type Sample } from "@/lib/analysis/resample";
import { sessionKindFromType, type NewLap } from "@/lib/analysis/types";
import { TRACKS_2020, type CarMotion, type CarTelemetry, type Lap as GameLap, type Packet, type Session } from "./f1-2020";

interface LapState {
  num: number;
  samples: Sample[];
  invalid: boolean;
  pit: boolean;
  s1: number;
  s2: number;
}

export class LapTracer {
  private uid: string | null = null;
  private session?: Session;
  private tel?: CarTelemetry;
  private pos?: CarMotion;
  private lap?: LapState;

  constructor(private onLap: (lap: NewLap) => void) {}

  feed(p: Packet) {
    const h = p.data.header;
    const uid = h.sessionUid.toString();
    if (uid !== this.uid) {
      // new session: forget everything from the old one
      this.uid = uid;
      this.session = undefined;
      this.lap = undefined;
    }
    const me = h.playerCarIndex;
    switch (p.kind) {
      case "session": this.session = p.data; break;
      case "carTelemetry": this.tel = p.data.cars[me]; break;
      case "motion": this.pos = p.data.cars[me]; break;
      case "lapData": this.onLapData(p.data.laps[me]); break;
    }
  }

  private onLapData(l: GameLap | undefined) {
    if (!l) return;
    const cur = this.lap;
    if (cur && l.currentLapNum === cur.num + 1) {
      this.finish(cur, Math.round(l.lastLapTime * 1000));
    }
    if (!cur || l.currentLapNum !== cur.num) {
      // a lower lap number means a flashback over the line or a restart: that lap is lost
      this.lap = { num: l.currentLapNum, samples: [], invalid: false, pit: false, s1: 0, s2: 0 };
    }
    const lap = this.lap!;
    if (l.currentLapInvalid) lap.invalid = true;
    if (l.pitStatus > 0) lap.pit = true;
    if (l.sector1TimeMs > 0) lap.s1 = l.sector1TimeMs;
    if (l.sector2TimeMs > 0) lap.s2 = l.sector2TimeMs;
    if (l.lapDistance < 0 || !this.tel) return;

    // flashback inside the lap: drop what was driven after the rewind point
    const last = lap.samples.at(-1);
    if (last && l.lapDistance < last.d - 10) {
      lap.samples = lap.samples.filter((s) => s.d < l.lapDistance);
    }
    lap.samples.push({
      d: l.lapDistance,
      t: l.currentLapTime,
      v: this.tel.speed,
      thr: this.tel.throttle * 100,
      brk: this.tel.brake * 100,
      str: this.tel.steer * 100,
      gear: this.tel.gear,
      x: this.pos?.worldPositionX ?? 0,
      z: this.pos?.worldPositionZ ?? 0,
    });
  }

  private finish(lap: LapState, lapTimeMs: number) {
    const s = this.session;
    if (!s || lapTimeMs <= 0 || !this.uid) return;
    const trace = resample(lap.samples, s.trackLength);
    if (!trace) return; // joined mid-lap or the lap has holes: nothing worth comparing
    const s3 = lap.s1 > 0 && lap.s2 > 0 ? Math.max(0, lapTimeMs - lap.s1 - lap.s2) : 0;
    this.onLap({
      careerId: null,
      gameId: "f1-2020",
      track: TRACKS_2020[s.trackId] ?? `Track ${s.trackId}`,
      sessionUid: this.uid,
      sessionKind: sessionKindFromType(s.sessionType),
      lapNumber: lap.num,
      lapTimeMs,
      sectorsMs: [lap.s1, lap.s2, s3],
      valid: !lap.invalid,
      pit: lap.pit,
      trace,
    });
  }
}
