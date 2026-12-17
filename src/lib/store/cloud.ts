// Supabase-backed store. Row level security keeps careers private to their owner.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameId } from "@/lib/domain/games";
import { summarize, type Lap, type NewLap } from "@/lib/analysis/types";
import type { Career, NewRace, NewSetup, Race, Setup } from "@/lib/domain/types";
import type { Store } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const toCareer = (r: any): Career => ({ id: r.id, driverName: r.driver_name, gameId: r.game_id, createdAt: r.created_at });
const toRace = (r: any): Race => ({
  id: r.id, careerId: r.career_id, season: r.season, round: r.round, track: r.track, team: r.team,
  grid: r.grid, finish: r.finish, dnf: r.dnf, lapsLed: r.laps_led, fastestLap: r.fastest_lap,
  source: r.source, classification: r.classification, sessionUid: r.session_uid, createdAt: r.created_at,
});
const fromRace = (r: NewRace) => ({
  career_id: r.careerId, season: r.season, round: r.round, track: r.track, team: r.team, grid: r.grid,
  finish: r.finish, dnf: r.dnf, laps_led: r.lapsLed, fastest_lap: r.fastestLap, source: r.source,
  classification: r.classification, session_uid: r.sessionUid ?? null,
});
const toSetup = (r: any): Setup => ({
  id: r.id, gameId: r.game_id, track: r.track, conditions: r.conditions, author: r.author ?? "driver",
  lapTime: r.lap_time, values: r.setup_values, notes: r.notes, likes: r.likes ?? 0,
  likedByMe: !!r.liked_by_me, createdAt: r.created_at,
});

const LAP_COLS = "id, career_id, game_id, track, session_uid, session_kind, lap_number, lap_time_ms, s1_ms, s2_ms, s3_ms, valid, pit, created_at";
const toLap = (r: any): Lap => ({
  id: r.id, careerId: r.career_id, gameId: r.game_id, track: r.track, sessionUid: r.session_uid,
  sessionKind: r.session_kind, lapNumber: r.lap_number, lapTimeMs: r.lap_time_ms,
  sectorsMs: [r.s1_ms, r.s2_ms, r.s3_ms], valid: r.valid, pit: r.pit, trace: r.trace ?? null, createdAt: r.created_at,
});
export const fromLap = (l: NewLap) => ({
  career_id: l.careerId, game_id: l.gameId, track: l.track, session_uid: l.sessionUid, session_kind: l.sessionKind,
  lap_number: l.lapNumber, lap_time_ms: l.lapTimeMs, s1_ms: l.sectorsMs[0], s2_ms: l.sectorsMs[1], s3_ms: l.sectorsMs[2],
  valid: l.valid, pit: l.pit, trace: l.trace,
});

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export function cloudStore(sb: SupabaseClient): Store {
  return {
    kind: "cloud",
    async listCareers() {
      return check(await sb.from("careers").select("*").order("created_at", { ascending: false })).map(toCareer);
    },
    async getCareer(id) {
      const row = check(await sb.from("careers").select("*").eq("id", id).maybeSingle());
      return row ? toCareer(row) : null;
    },
    async createCareer(driverName: string, gameId: GameId) {
      return toCareer(check(await sb.from("careers").insert({ driver_name: driverName, game_id: gameId }).select().single()));
    },
    async deleteCareer(id) {
      check(await sb.from("careers").delete().eq("id", id));
    },
    async listRaces(careerId) {
      return check(await sb.from("races").select("*").eq("career_id", careerId)).map(toRace);
    },
    async addRaces(list) {
      return check(await sb.from("races").insert(list.map(fromRace)).select()).map(toRace);
    },
    async deleteRace(id) {
      check(await sb.from("races").delete().eq("id", id));
    },
    async listSetups(gameId) {
      return check(await sb.from("setups_feed").select("*").eq("game_id", gameId)).map(toSetup);
    },
    async addSetup(s: NewSetup) {
      const row: any = check(await sb.from("setups").insert({
        game_id: s.gameId, track: s.track, conditions: s.conditions, lap_time: s.lapTime,
        setup_values: s.values, notes: s.notes,
      }).select().single());
      return toSetup({ ...row, author: "you", likes: 0, liked_by_me: false });
    },
    async toggleLike(setupId, liked) {
      if (liked) check(await sb.from("setup_likes").insert({ setup_id: setupId }));
      else check(await sb.from("setup_likes").delete().eq("setup_id", setupId));
    },
    async listLaps() {
      const rows = check(await sb.from("laps").select(LAP_COLS).order("created_at", { ascending: false }).limit(2000));
      return (rows as any[]).map((r) => summarize(toLap(r)));
    },
    async getLaps(ids) {
      if (!ids.length) return [];
      return check(await sb.from("laps").select("*").in("id", ids)).map(toLap);
    },
    async addLaps(list) {
      if (!list.length) return 0;
      const rows = check(await sb.from("laps")
        .upsert(list.map(fromLap), { onConflict: "user_id,session_uid,lap_number", ignoreDuplicates: true })
        .select("id"));
      return rows.length;
    },
    async deleteSession(sessionUid) {
      check(await sb.from("laps").delete().eq("session_uid", sessionUid));
    },
  };
}
