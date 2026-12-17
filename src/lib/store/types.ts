import type { GameId } from "@/lib/domain/games";
import type { Lap, LapSummary, NewLap } from "@/lib/analysis/types";
import type { Career, NewRace, NewSetup, Race, Setup } from "@/lib/domain/types";

export interface Store {
  kind: "local" | "cloud";
  listCareers(): Promise<Career[]>;
  getCareer(id: string): Promise<Career | null>;
  createCareer(driverName: string, gameId: GameId): Promise<Career>;
  deleteCareer(id: string): Promise<void>;
  listRaces(careerId: string): Promise<Race[]>;
  addRaces(races: NewRace[]): Promise<Race[]>;
  deleteRace(id: string): Promise<void>;
  listSetups(gameId: GameId): Promise<Setup[]>;
  addSetup(s: NewSetup): Promise<Setup>;
  toggleLike(setupId: string, liked: boolean): Promise<void>;
  /** Every recorded lap, newest first, without traces. */
  listLaps(): Promise<LapSummary[]>;
  /** Laps with their traces, for comparing. */
  getLaps(ids: string[]): Promise<Lap[]>;
  /** Saves laps; laps already saved (same session and lap number) are skipped. Returns how many were new. */
  addLaps(laps: NewLap[]): Promise<number>;
  deleteSession(sessionUid: string): Promise<void>;
}
