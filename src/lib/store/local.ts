// Browser-only store, used when Supabase isn't configured yet.
import { summarize, type Lap, type NewLap } from "@/lib/analysis/types";
import type { Career, NewRace, NewSetup, Race, Setup } from "@/lib/domain/types";
import type { Store } from "./types";

const KEY = "career-logger:v1";

interface Data {
  careers: Career[];
  races: Race[];
  setups: Setup[];
}

const empty = (): Data => ({ careers: [], races: [], setups: [] });

function read(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

function write(d: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full or blocked: keep going in memory */
  }
}

// Laps carry long traces, so they live under their own key.
const LAPS_KEY = "srm:laps:v1";
function readLaps(): Lap[] {
  try {
    return JSON.parse(localStorage.getItem(LAPS_KEY) ?? "[]");
  } catch {
    return [];
  }
}
function writeLaps(laps: Lap[]) {
  try {
    localStorage.setItem(LAPS_KEY, JSON.stringify(laps));
  } catch {
    /* storage full: keep going in memory */
  }
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const now = () => new Date().toISOString();

export const localStore: Store = {
  kind: "local",
  async listCareers() {
    return read().careers.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async getCareer(id) {
    return read().careers.find((c) => c.id === id) ?? null;
  },
  async createCareer(driverName, gameId) {
    const d = read();
    const c: Career = { id: uid(), driverName, gameId, createdAt: now() };
    d.careers.push(c);
    write(d);
    return c;
  },
  async deleteCareer(id) {
    const d = read();
    d.careers = d.careers.filter((c) => c.id !== id);
    d.races = d.races.filter((r) => r.careerId !== id);
    write(d);
  },
  async listRaces(careerId) {
    return read().races.filter((r) => r.careerId === careerId);
  },
  async addRaces(list: NewRace[]) {
    const d = read();
    const added = list.map((r) => ({ ...r, id: uid(), createdAt: now() }));
    d.races.push(...added);
    write(d);
    return added;
  },
  async deleteRace(id) {
    const d = read();
    d.races = d.races.filter((r) => r.id !== id);
    write(d);
  },
  async listSetups(gameId) {
    return read().setups.filter((s) => s.gameId === gameId);
  },
  async addSetup(s: NewSetup) {
    const d = read();
    const full: Setup = { ...s, id: uid(), author: "you", likes: 0, likedByMe: false, createdAt: now() };
    d.setups.push(full);
    write(d);
    return full;
  },
  async toggleLike(setupId, liked) {
    const d = read();
    const s = d.setups.find((x) => x.id === setupId);
    if (s && s.likedByMe !== liked) {
      s.likedByMe = liked;
      s.likes += liked ? 1 : -1;
      write(d);
    }
  },
  async listLaps() {
    return readLaps()
      .map(summarize)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.lapNumber - b.lapNumber);
  },
  async getLaps(ids) {
    const want = new Set(ids);
    return readLaps().filter((l) => want.has(l.id));
  },
  async addLaps(list: NewLap[]) {
    const laps = readLaps();
    const seen = new Set(laps.map((l) => `${l.sessionUid}#${l.lapNumber}`));
    let added = 0;
    for (const l of list) {
      const k = `${l.sessionUid}#${l.lapNumber}`;
      if (seen.has(k)) continue;
      seen.add(k);
      laps.push({ ...l, id: uid(), createdAt: now() });
      added++;
    }
    writeLaps(laps);
    return added;
  },
  async deleteSession(sessionUid) {
    writeLaps(readLaps().filter((l) => l.sessionUid !== sessionUid));
  },
};
