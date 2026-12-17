import type { GameId } from "@/lib/domain/games";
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
}
