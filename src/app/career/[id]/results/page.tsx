"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCareer } from "@/components/career-context";
import { raceFlags, racePoints } from "@/lib/domain/scoring";

export default function Results() {
  const { g, races, deleteRace, deleteCareer } = useCareer();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="card">
      <h2>All results</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>Season</th><th>Rd</th><th>Track</th><th>Team</th><th>Grid</th><th>Finish</th><th className="num">Pts</th><th>Notes</th><th>Source</th><th /></tr></thead>
          <tbody>
            {[...races].reverse().map((r) => {
              const f = raceFlags(r);
              return (
                <tr key={r.id}>
                  <td>{r.season}</td><td>{r.round}</td><td>{r.track}</td><td>{r.team}</td><td>P{r.grid}</td>
                  <td>{r.dnf ? "DNF" : `P${r.finish}`}</td><td className="num">{racePoints(g, r)}</td>
                  <td>{[f.grandSlam ? "Grand slam" : f.hatTrick ? "Hat-trick" : "", r.fastestLap && !f.hatTrick ? "Fastest lap" : ""].filter(Boolean).join(", ")}</td>
                  <td>{r.source === "manual" ? "Typed in" : "Telemetry"}</td>
                  <td><button type="button" onClick={() => deleteRace(r.id)}>Delete</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="actions" style={{ marginTop: 16 }}>
        {confirm ? (
          <>
            <span>Delete this career and all {races.length} races? This can&apos;t be undone.</span>
            <button className="btn" type="button" onClick={async () => { await deleteCareer(); router.push("/"); }}>Delete career</button>
            <button className="btn ghost" type="button" onClick={() => setConfirm(false)}>Keep it</button>
          </>
        ) : (
          <button className="btn ghost" type="button" onClick={() => setConfirm(true)}>Delete this career</button>
        )}
      </div>
    </div>
  );
}
