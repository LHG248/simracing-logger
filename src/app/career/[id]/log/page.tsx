"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useCareer } from "@/components/career-context";
import { Toast } from "@/components/toast";
import { MILESTONES, isUnlocked } from "@/lib/domain/milestones";
import { pointsFor, raceFlags } from "@/lib/domain/scoring";
import { careerStats } from "@/lib/domain/stats";
import { seasonStandings } from "@/lib/domain/standings";
import type { LapsLed, NewRace, Race } from "@/lib/domain/types";

export default function LogRace() {
  const { career, g, races, addRace } = useCareer();
  const router = useRouter();
  const last = races.at(-1);
  const next = useMemo(() => {
    if (!last) return { season: 1, round: 1 };
    return last.round >= g.calendar.length ? { season: last.season + 1, round: 1 } : { season: last.season, round: last.round + 1 };
  }, [last, g]);

  const [season, setSeason] = useState(next.season);
  const [track, setTrack] = useState(g.calendar[next.round - 1]);
  const [team, setTeam] = useState(last?.team ?? g.teams.at(-1)!.name);
  const [grid, setGrid] = useState(1);
  const [finish, setFinish] = useState(1);
  const [lapsLed, setLapsLed] = useState<LapsLed>("none");
  const [fastestLap, setFastestLap] = useState(false);
  const [dnf, setDnf] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const draft: NewRace = {
    careerId: career.id, season, round: g.calendar.indexOf(track) + 1, track, team,
    grid, finish, dnf, lapsLed, fastestLap, source: "manual", classification: null,
  };
  const pts = pointsFor(g, finish, dnf, fastestLap);
  const f = raceFlags({ ...draft, id: "", createdAt: "" } as Race);
  const label = f.grandSlam ? "a grand slam" : f.hatTrick ? "a hat-trick" : f.win ? "a win" : f.podium ? "a podium" : "";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const before = careerStats(g, races, career.driverName);
      const saved = await addRace(draft);
      const all = [...races, saved];
      const after = careerStats(g, all, career.driverName);
      const fresh = MILESTONES.filter((m) => isUnlocked(m, after) && !isUnlocked(m, before)).map((m) => m.name);
      const pos = seasonStandings(g, all, season, career.driverName).playerPosition;
      setToast(`${fresh.length ? `Milestone unlocked: ${fresh.join(", ")}. ` : ""}Saved ${track}: ${dnf ? "DNF" : `P${finish}`}, +${pts} pts. You're P${pos} in the championship.`);
      setTimeout(() => router.push(`/career/${career.id}/championship`), 1500);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="card">
      <h2>Log a race</h2>
      <p className="note" style={{ marginTop: 0, marginBottom: 16 }}>For games or races without telemetry. Races recorded by the telemetry app arrive on their own, with the whole grid&apos;s result.</p>
      <form className="grid" onSubmit={save}>
        <label>Season <input id="season" type="number" min={1} max={50} value={season} onChange={(e) => setSeason(Number(e.target.value) || 1)} /></label>
        <label>Track
          <select id="track" value={track} onChange={(e) => setTrack(e.target.value)}>
            {g.calendar.map((t, i) => <option key={t} value={t}>Round {i + 1}: {t}</option>)}
          </select>
        </label>
        <label>Team
          <select id="team" value={team} onChange={(e) => setTeam(e.target.value)}>
            {g.teams.map((t) => <option key={t.name}>{t.name}</option>)}
          </select>
        </label>
        <label>Grid position <input id="grid" type="number" min={1} max={g.gridSize} value={grid} onChange={(e) => setGrid(Math.min(g.gridSize, Math.max(1, Number(e.target.value) || 1)))} /></label>
        <label>Finish position <input id="finish" type="number" min={1} max={g.gridSize} value={finish} onChange={(e) => setFinish(Math.min(g.gridSize, Math.max(1, Number(e.target.value) || 1)))} /></label>
        <label>Laps led
          <select id="lapsLed" value={lapsLed} onChange={(e) => setLapsLed(e.target.value as LapsLed)}>
            <option value="all">Every lap</option><option value="some">Some laps</option><option value="none">None</option>
          </select>
        </label>
        <div className="checks">
          <label><input id="fastestLap" type="checkbox" checked={fastestLap} onChange={(e) => setFastestLap(e.target.checked)} /> Fastest lap</label>
          <label><input id="dnf" type="checkbox" checked={dnf} onChange={(e) => setDnf(e.target.checked)} /> Did not finish</label>
        </div>
        <p className="full meta" style={{ margin: 0 }}>This race scores <b>{pts} points</b>{label && <> and counts as <b>{label}</b></>}.</p>
        <div className="actions">
          <button className="btn" disabled={busy}>Save race</button>
          {err && <span className="error">{err}</span>}
        </div>
      </form>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
