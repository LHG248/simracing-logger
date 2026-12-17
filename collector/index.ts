// Sim-Racing Manager telemetry app.
//
//   npm run telemetry            listen for the game; save every lap and each finished race
//   npm run telemetry -- login   sign in (also runs automatically the first time)
//   npm run telemetry -- career  choose which career races go to
//   npm run telemetry -- demo    send pretend laps and a pretend race to yourself, to test the setup
//   npm run telemetry -- logout
import dgram from "node:dgram";
import fs from "node:fs";
import os from "node:os";
import readline from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { cloudStore } from "@/lib/store/cloud";
import { game } from "@/lib/domain/games";
import { placeRace } from "@/lib/domain/scoring";
import { careerStats } from "@/lib/domain/stats";
import { MILESTONES, isUnlocked } from "@/lib/domain/milestones";
import { seasonStandings } from "@/lib/domain/standings";
import type { Career, NewRace } from "@/lib/domain/types";
import { parsePacket } from "@/lib/telemetry/f1-2020";
import { RaceRecorder, type RaceResult } from "@/lib/telemetry/race-recorder";
import { LapTracer } from "@/lib/telemetry/lap-tracer";
import { formatLapTime, type NewLap } from "@/lib/analysis/types";
import {
  DEFAULT_PORT, PENDING_DIR, PENDING_LAPS_DIR, RACES_DIR, SITE_URL, SUPABASE_KEY, SUPABASE_URL,
  authStorage, listJson, saveJson, settings,
} from "./config";

const GAME = game("f1-2020");
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: "pkce", storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
const store = cloudStore(sb);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const say = (s = "") => console.log(s);

async function login() {
  const email = (await rl.question("Your email (the one you use on the website): ")).trim();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${SITE_URL}/telemetry/callback` } });
  if (error) throw new Error(error.message);
  say("\nCheck your email and click the sign-in link. The page it opens shows a code.");
  for (;;) {
    const code = (await rl.question("Paste the code here: ")).trim();
    const { data, error: e } = await sb.auth.exchangeCodeForSession(code);
    if (!e && data.session) { say(`Signed in as ${data.session.user.email}.\n`); return; }
    say(`That didn't work (${e?.message ?? "no session"}). Use the newest email, on this computer's copy of the app.`);
  }
}

async function ensureSignedIn() {
  const { data } = await sb.auth.getSession();
  if (data.session) return;
  say("First, sign in so races are saved to your account.");
  await login();
}

async function chooseCareer(): Promise<Career> {
  const careers = (await store.listCareers()).filter((c) => c.gameId === GAME.id);
  say(`Which ${GAME.name} career should races go to?`);
  careers.forEach((c, i) => say(`  ${i + 1}. ${c.driverName}`));
  say(`  ${careers.length + 1}. Start a new career`);
  for (;;) {
    const n = Number(await rl.question("Number: "));
    if (n >= 1 && n <= careers.length) { settings.set({ ...settings.get(), careerId: careers[n - 1].id }); return careers[n - 1]; }
    if (n === careers.length + 1) {
      const name = (await rl.question("Driver name: ")).trim() || "Driver";
      const c = await store.createCareer(name, GAME.id);
      settings.set({ ...settings.get(), careerId: c.id });
      return c;
    }
  }
}

async function currentCareer(): Promise<Career> {
  const id = settings.get().careerId;
  const c = id ? await store.getCareer(id) : null;
  return c ?? chooseCareer();
}

function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces()).flat()
    .filter((a): a is os.NetworkInterfaceInfo => !!a && a.family === "IPv4" && !a.internal)
    .map((a) => a.address);
}

function toNewRace(career: Career, slot: { season: number; round: number }, r: RaceResult): NewRace {
  return {
    careerId: career.id, season: slot.season, round: slot.round, track: r.track, team: r.player.team,
    grid: Math.max(1, r.player.grid), finish: Math.max(1, r.player.finish), dnf: r.player.dnf,
    lapsLed: r.player.lapsLed, fastestLap: r.player.fastestLap, source: "telemetry",
    classification: r.classification, sessionUid: r.sessionUid,
  };
}

async function upload(career: Career, r: RaceResult): Promise<"saved" | "duplicate"> {
  const before = await store.listRaces(career.id);
  const slot = placeRace(GAME.calendar, before, r.track);
  try {
    const [saved] = await store.addRaces([toNewRace(career, slot, r)]);
    const after = [...before, saved];
    const s0 = careerStats(GAME, before, career.driverName), s1 = careerStats(GAME, after, career.driverName);
    const fresh = MILESTONES.filter((m) => isUnlocked(m, s1) && !isUnlocked(m, s0)).map((m) => m.name);
    const st = seasonStandings(GAME, after, slot.season, career.driverName);
    say(`Saved: season ${slot.season}, round ${slot.round}, ${r.track}. ${r.player.dnf ? "DNF" : `P${r.player.finish}`} from P${r.player.grid}.`);
    say(`You're P${st.playerPosition} in the drivers' championship.`);
    if (fresh.length) say(`Milestone unlocked: ${fresh.join(", ")}!`);
    if (!r.sawWholeRace) say("(The app joined mid-race, so laps led may be undercounted.)");
    return "saved";
  } catch (e) {
    if (/duplicate key|races_user_session_uid_key/.test(String((e as Error).message))) return "duplicate";
    throw e;
  }
}

async function flushPending(career: Career) {
  for (const { file, data } of listJson<NewLap>(PENDING_LAPS_DIR)) {
    if (!data) continue;
    try {
      await store.addLaps([data]);
      fs.unlinkSync(file);
    } catch { break; /* still offline */ }
  }
  for (const { file, data } of listJson<RaceResult>(PENDING_DIR)) {
    if (!data) continue;
    try {
      const res = await upload(career, data);
      if (res === "duplicate") say(`${data.track} was already saved.`);
      fs.unlinkSync(file);
    } catch { /* still offline: try again later */ }
  }
}

async function handleRace(career: Career, r: RaceResult) {
  saveJson(RACES_DIR, `${Date.now()}-${r.sessionUid}`, r);
  say(`\nChequered flag at ${r.track}.`);
  try {
    const res = await upload(career, r);
    if (res === "duplicate") say("This race was already saved.");
  } catch (e) {
    saveJson(PENDING_DIR, r.sessionUid, r);
    say(`Couldn't upload right now (${(e as Error).message}). It's kept and will upload next time.`);
  }
}

const bestLap = new Map<string, number>();

async function handleLap(career: Career, raw: NewLap) {
  const lap = { ...raw, careerId: career.id };
  const best = bestLap.get(lap.sessionUid);
  const isBest = lap.valid && !lap.pit && (best === undefined || lap.lapTimeMs < best);
  if (isBest) bestLap.set(lap.sessionUid, lap.lapTimeMs);
  const tags = [!lap.valid && "invalid", lap.pit && "pit", isBest && "best so far"].filter(Boolean).join(", ");
  say(`Lap ${lap.lapNumber} (${lap.sessionKind}, ${lap.track}): ${formatLapTime(lap.lapTimeMs)}${tags ? ` (${tags})` : ""}`);
  try {
    await store.addLaps([lap]);
  } catch {
    saveJson(PENDING_LAPS_DIR, `${lap.sessionUid}-${lap.lapNumber}`, lap);
  }
}

async function listen(port: number, career: Career) {
  const recorder = new RaceRecorder((r) => { void handleRace(career, r); });
  const tracer = new LapTracer((l) => { void handleLap(career, l); });
  const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });
  let packets = 0;
  sock.on("message", (msg) => {
    const p = parsePacket(msg);
    if (!p) return;
    if (packets++ === 0) say("Receiving data from F1 2020.");
    recorder.push(p);
    tracer.feed(p);
  });
  await new Promise<void>((resolve, reject) => { sock.once("error", reject); sock.bind(port, "0.0.0.0", resolve); });
  say(`\nRecording laps and races for ${career.driverName} (${GAME.name}).`);
  say(`Listening on port ${port}. In the game: Settings > Telemetry Settings > UDP Telemetry: On, UDP Format: 2020, UDP Port: ${port}.`);
  const ips = lanAddresses();
  if (ips.length) say(`Playing on a console or another computer? Set UDP IP Address to ${ips.join(" or ")}.`);
  say("Leave this window open while you race. Press Ctrl+C to stop.\n");
  setInterval(() => void flushPending(career), 60_000);
  return sock;
}

async function demo(port: number) {
  // Plays pretend qualifying laps and a short pretend race into the app, the same way the game would.
  const P = await import("@/lib/telemetry/packets.testutil");
  const { SESSION_TYPES, RESULT_STATUS } = await import("@/lib/telemetry/f1-2020");
  const { syntheticLap, SAMPLE_TRACK_LENGTH } = await import("@/lib/analysis/synthetic");
  const sock = dgram.createSocket("udp4");
  let sent = 0;
  const send = async (b: Uint8Array) => {
    await new Promise<void>((r) => sock.send(b, port, "127.0.0.1", () => r()));
    if (++sent % 30 === 0) await new Promise((r) => setTimeout(r, 2)); // don't flood the receiver
  };
  const me = 19, laps = 5;

  // Qualifying: three flying laps, each driven a little differently.
  const qUid = BigInt(Date.now()) * 10n;
  const withQ = (b: Uint8Array) => { new DataView(b.buffer).setBigUint64(6, qUid, true); return b; };
  await send(withQ(P.sessionPacket({ player: me, trackId: 25, sessionType: 7, totalLaps: 0, trackLength: Math.round(SAMPLE_TRACK_LENGTH) })));
  const styles = [{}, { brakeEarly: { 0: 25, 3: 15 }, apex: { 2: 0.93 } }, { lateThrottle: { 3: 40, 7: 30 } }];
  let last = 0;
  for (let n = 0; n < styles.length; n++) {
    const tr = syntheticLap(styles[n]);
    const a = Math.floor(tr.t.length / 3), b = Math.floor((2 * tr.t.length) / 3);
    for (let i = 0; i < tr.t.length; i += 2) {
      const s1 = i >= a ? Math.round(tr.t[a] * 1000) : 0;
      const s2 = i >= b ? Math.round((tr.t[b] - tr.t[a]) * 1000) : 0;
      await send(withQ(P.telemetryPacket(me, { speed: tr.v[i], throttle: tr.thr[i] / 100, brake: tr.brk[i] / 100, steer: tr.str[i] / 100, gear: tr.gear[i] })));
      await send(withQ(P.motionPacket(me, tr.x[i], tr.z[i])));
      const cars: import("@/lib/telemetry/packets.testutil").LapIn[] = [];
      cars[me] = { position: 1, lapNum: n + 1, lapDistance: i * tr.step, currentLapTime: tr.t[i], lastLapTime: last, s1, s2 };
      await send(withQ(P.lapPacket(me, cars)));
    }
    last = tr.t.at(-1)!;
  }
  const fin: import("@/lib/telemetry/packets.testutil").LapIn[] = [];
  fin[me] = { position: 1, lapNum: styles.length + 1, lapDistance: 5, currentLapTime: 0.1, lastLapTime: last };
  await send(withQ(P.lapPacket(me, fin)));
  say("Sent three pretend qualifying laps.");

  const uid = BigInt(Date.now());
  const withUid = (b: Uint8Array) => { new DataView(b.buffer).setBigUint64(6, uid, true); return b; };
  const grid = Array.from({ length: 20 }, (_, i) => ({ name: i === me ? "You" : `Demo driver ${i + 1}`, teamId: Math.floor(i / 2) }));
  await send(withUid(P.sessionPacket({ player: me, trackId: 25, sessionType: SESSION_TYPES.race, totalLaps: laps })));
  await send(withUid(P.participantsPacket(me, grid)));
  await send(withUid(P.carSetupsPacket(me)));
  for (let lap = 1; lap <= laps; lap++) {
    await send(withUid(P.lapPacket(me, grid.map((_, v) => ({ position: v === me ? 1 : v + 2, lapNum: lap })))));
  }
  const cars = grid.map((_, v) => ({ position: v === me ? 1 : v + 2, grid: v === me ? 1 : v + 2, laps, status: RESULT_STATUS.finished, best: v === me ? 79.9 : 80 + v / 10 }));
  await send(withUid(P.finalClassificationPacket(me, cars)));
  sock.close();
  say("Sent a pretend 5-lap win at Vietnam.");
}

async function main() {
  const [cmd] = process.argv.slice(2);
  const port = settings.get().port ?? DEFAULT_PORT;
  if (cmd === "logout") { await sb.auth.signOut(); say("Signed out."); return process.exit(0); }
  if (cmd === "demo") { await demo(port); return process.exit(0); }
  await ensureSignedIn();
  if (cmd === "login") return process.exit(0);
  const career = cmd === "career" ? await chooseCareer() : await currentCareer();
  await flushPending(career);
  await listen(port, career);
}

main().catch((e) => { console.error(`\nSomething went wrong: ${(e as Error).message}`); process.exit(1); });
