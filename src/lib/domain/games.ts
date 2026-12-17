// Game definitions: calendar, teams and points rules for each supported title.
// Add a new game by adding an entry here; the rest of the app reads from it.

export type GameId = "f1-2020" | "f1-25";

export interface Team {
  name: string;
  color: string;
}

export interface GameDef {
  id: GameId;
  name: string;
  /** Default season calendar, in round order. */
  calendar: string[];
  teams: Team[];
  /** Points for P1..P10. */
  points: number[];
  /** Bonus point for fastest lap when finishing in the top 10. */
  fastestLapBonus: boolean;
  gridSize: number;
}

const POINTS_TOP10 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const GAMES: Record<GameId, GameDef> = {
  "f1-2020": {
    id: "f1-2020",
    name: "F1 2020",
    calendar: [
      "Australia", "Bahrain", "Vietnam", "China", "Netherlands", "Spain",
      "Monaco", "Azerbaijan", "Canada", "France", "Austria", "Britain",
      "Hungary", "Belgium", "Italy", "Singapore", "Russia", "Japan",
      "USA", "Mexico", "Brazil", "Abu Dhabi",
    ],
    teams: [
      { name: "Mercedes", color: "#00d2be" },
      { name: "Red Bull", color: "#3f63d6" },
      { name: "McLaren", color: "#ff8700" },
      { name: "Racing Point", color: "#f596c8" },
      { name: "Renault", color: "#fff500" },
      { name: "Ferrari", color: "#dc0000" },
      { name: "AlphaTauri", color: "#c8d0e0" },
      { name: "Alfa Romeo", color: "#9b0000" },
      { name: "Haas", color: "#8a8f99" },
      { name: "Williams", color: "#2f8cff" },
    ],
    points: POINTS_TOP10,
    fastestLapBonus: true,
    gridSize: 20,
  },
  "f1-25": {
    id: "f1-25",
    name: "F1 25",
    calendar: [
      "Australia", "China", "Japan", "Bahrain", "Saudi Arabia", "Miami",
      "Imola", "Monaco", "Spain", "Canada", "Austria", "Britain",
      "Belgium", "Hungary", "Netherlands", "Italy", "Azerbaijan",
      "Singapore", "USA", "Mexico", "Brazil", "Las Vegas", "Qatar",
      "Abu Dhabi",
    ],
    teams: [
      { name: "McLaren", color: "#ff8700" },
      { name: "Ferrari", color: "#dc0000" },
      { name: "Red Bull", color: "#3f63d6" },
      { name: "Mercedes", color: "#00d2be" },
      { name: "Aston Martin", color: "#00665e" },
      { name: "Alpine", color: "#ff87bc" },
      { name: "Haas", color: "#8a8f99" },
      { name: "Racing Bulls", color: "#6c98ff" },
      { name: "Williams", color: "#2f8cff" },
      { name: "Sauber", color: "#52e252" },
    ],
    points: POINTS_TOP10,
    fastestLapBonus: false,
    gridSize: 20,
  },
};

export const GAME_LIST = Object.values(GAMES);

export function game(id: GameId): GameDef {
  return GAMES[id] ?? GAMES["f1-2020"];
}

export function teamColor(g: GameDef, team: string): string {
  return g.teams.find((t) => t.name === team)?.color ?? "#888888";
}
