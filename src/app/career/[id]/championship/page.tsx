"use client";

import { useState } from "react";
import { useCareer } from "@/components/career-context";
import { teamColor } from "@/lib/domain/games";
import { racePoints } from "@/lib/domain/scoring";
import { maxPointsLeft, seasonStandings, seasonsOf } from "@/lib/domain/standings";

export default function Championship() {
  const { career, g, races } = useCareer();
  const seasons = seasonsOf(races);
  const [picked, setPicked] = useState<number | null>(null);
  const season = picked && seasons.includes(picked) ? picked : seasons.at(-1);
  if (!season) return <p className="meta">Log a race to start a championship.</p>;

  const st = seasonStandings(g, races, season, career.driverName);
  const me = st.drivers[st.playerPosition - 1];
  const lead = st.drivers[0];
  const left = Math.max(0, g.calendar.length - st.races.length);
  const gap = st.playerPosition > 1 ? lead.points - me.points : (st.drivers[1] ? me.points - st.drivers[1].points : 0);
  let msg: React.ReactNode;
  if (st.complete) msg = st.playerPosition === 1 ? <><b>World champion</b> by {gap} points</> : <>Finished <b>P{st.playerPosition}</b> in the drivers&apos; standings</>;
  else if (st.playerPosition === 1) msg = <>Leading by <b>{gap} points</b> with {left} races to go</>;
  else msg = <><b>P{st.playerPosition}</b>, {gap} points behind {lead.driver} with {left} races to go{gap > maxPointsLeft(g, st) ? " · title out of reach" : ""}</>;
  const maxTeam = st.teams[0]?.points || 1;
  const maxRace = g.points[0] + (g.fastestLapBonus ? 1 : 0);

  return (
    <>
      <div className="toolbar">
        <label>Season
          <select id="season" value={season} onChange={(e) => setPicked(Number(e.target.value))}>
            {seasons.map((s) => <option key={s} value={s}>Season {s}</option>)}
          </select>
        </label>
      </div>
      <p className="status">
        <span>{msg}</span>
        <span>{st.playerTeam}: <b>P{st.playerTeamPosition}</b> in the constructors&apos;</span>
        <span className="meta">Round {st.races.length} of {g.calendar.length}</span>
      </p>
      {st.partial && <p className="note" style={{ marginBottom: 18 }}>Some races this season were typed in without the rest of the grid, so rivals&apos; totals are incomplete. Races recorded by telemetry include every car.</p>}
      <div className="cols">
        <div className="card">
          <h2>Drivers&apos; championship</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th className="num">Wins</th><th className="num">Pts</th></tr></thead>
              <tbody>
                {st.drivers.map((d, i) => (
                  <tr key={d.key} className={d.isPlayer ? "me" : ""}>
                    <td>{i + 1}</td><td>{d.driver}</td>
                    <td><span style={{ color: teamColor(g, d.team) }}>■</span> {d.team}</td>
                    <td className="num">{d.wins}</td><td className="num">{d.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h2>Constructors&apos; championship</h2>
          <div className="bars">
            {st.teams.map((t, i) => (
              <div key={t.team} className={`brow ${t.team === st.playerTeam ? "me" : ""}`}>
                <span>{i + 1}</span><span>{t.team}</span>
                <span className="trk"><i style={{ width: `${(t.points / maxTeam) * 100}%`, background: teamColor(g, t.team) }} /></span>
                <span className="v">{t.points}</span>
              </div>
            ))}
          </div>
          <h2 style={{ marginTop: 24 }}>Your points, race by race</h2>
          <div className="bars">
            {st.races.map((r) => (
              <div key={r.id} className="brow">
                <span>{r.round}</span><span>{r.track}</span>
                <span className="trk"><i style={{ width: `${(racePoints(g, r) / maxRace) * 100}%`, background: r.finish === 1 && !r.dnf ? "var(--gold)" : "var(--red)" }} /></span>
                <span className="v">{r.dnf ? "DNF" : racePoints(g, r)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
