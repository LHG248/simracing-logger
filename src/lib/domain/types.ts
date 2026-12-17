import type { GameId } from "./games";

export type LapsLed = "all" | "some" | "none";
export type RaceSource = "telemetry" | "manual";

/** One car in a race's final classification. */
export interface ClassEntry {
  driver: string;
  team: string;
  /** Classified position, 1-based. Retired cars are placed after finishers. */
  position: number;
  dnf: boolean;
  fastestLap: boolean;
  isPlayer: boolean;
}

export interface Career {
  id: string;
  driverName: string;
  gameId: GameId;
  createdAt: string;
}

export interface Race {
  id: string;
  careerId: string;
  season: number;
  round: number;
  track: string;
  team: string;
  grid: number;
  finish: number;
  dnf: boolean;
  lapsLed: LapsLed;
  fastestLap: boolean;
  source: RaceSource;
  /** Whole grid's result. Telemetry fills this; manual races may leave it empty. */
  classification: ClassEntry[] | null;
  /** The game's session id, for races recorded by telemetry. */
  sessionUid?: string | null;
  createdAt: string;
}

export type NewRace = Omit<Race, "id" | "createdAt">;

export interface SetupValues {
  frontWing: number;
  rearWing: number;
  diffOn: number;
  diffOff: number;
  brakeBias: number;
  frontTyrePsi: number;
  rearTyrePsi: number;
}

export interface Setup {
  id: string;
  gameId: GameId;
  track: string;
  conditions: "dry" | "wet";
  author: string;
  lapTime: string | null;
  values: SetupValues;
  notes: string;
  likes: number;
  likedByMe: boolean;
  createdAt: string;
}

export type NewSetup = Omit<Setup, "id" | "likes" | "likedByMe" | "createdAt" | "author">;
