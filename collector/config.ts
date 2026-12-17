import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Where the telemetry app keeps its sign-in, chosen career and race backups. */
export const HOME = process.env.SRM_HOME ?? path.join(os.homedir(), ".sim-racing-manager");
export const RACES_DIR = path.join(HOME, "races");
export const PENDING_DIR = path.join(HOME, "pending");
export const PENDING_LAPS_DIR = path.join(HOME, "pending-laps");
const SETTINGS = path.join(HOME, "settings.json");
const AUTH = path.join(HOME, "auth.json");

// The publishable key is meant to be public; row level security protects the data.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://agzeubsaatpkulppcpye.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_VP7uW8QeP8EKxoHNKQ6pBw_DriOgdJz";
export const SITE_URL = process.env.SRM_SITE_URL ?? "https://simracing-logger-git-preview-srm-ae90.vercel.app";
export const DEFAULT_PORT = 20777;

for (const d of [HOME, RACES_DIR, PENDING_DIR, PENDING_LAPS_DIR]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file: string, data: unknown) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), { mode: 0o600 });
}

export interface Settings { careerId?: string; port?: number }
export const settings = {
  get: (): Settings => readJson(SETTINGS, {}),
  set: (s: Settings) => writeJson(SETTINGS, s),
};

/** File-backed storage for the Supabase sign-in, so it survives restarts. */
export const authStorage = {
  getItem: (k: string) => readJson<Record<string, string>>(AUTH, {})[k] ?? null,
  setItem: (k: string, v: string) => { const d = readJson<Record<string, string>>(AUTH, {}); d[k] = v; writeJson(AUTH, d); },
  removeItem: (k: string) => { const d = readJson<Record<string, string>>(AUTH, {}); delete d[k]; writeJson(AUTH, d); },
};

export function saveJson(dir: string, name: string, data: unknown) {
  writeJson(path.join(dir, `${name}.json`), data);
}
export function listJson<T>(dir: string): { file: string; data: T }[] {
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => ({ file: path.join(dir, f), data: readJson<T>(path.join(dir, f), null as T) }));
}
