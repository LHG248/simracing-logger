"use client";

import Link from "next/link";
import { useCareer } from "@/components/career-context";
import { PosCell, RaceTags } from "@/components/race-bits";
import { GREATS } from "@/lib/domain/milestones";

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default function Overview() {
  const { career, g, races, stats: s } = useCareer();
  const recent = races.slice(-6).reverse();
  const recs: [string, string | number, number?][] = [
    ["Win rate", `${pct(s.wins, s.starts)}%`, pct(s.wins, s.starts)],
    ["Podium rate", `${pct(s.podiums, s.starts)}%`, pct(s.podiums, s.starts)],
    ["Drivers' titles", s.driversTitles],
    ["Constructors' titles", s.constructorsTitles],
    ["Longest win streak", s.longestWinStreak],
    ["Tracks won at", `${s.tracksWonAt.length} of ${g.calendar.length}`, pct(s.tracksWonAt.length, g.calendar.length)],
    ["Retirements", s.dnfs],
  ];
  return (
    <div className="cols">
      <div className="card">
        <h2>Recent races</h2>
        {recent.length === 0 ? (
          <p className="meta">No races yet. <Link href={`/career/${career.id}/log`}>Log your first one.</Link></p>
        ) : (
          <ul className="tl">
            {recent.map((r) => (
              <li key={r.id}>
                <PosCell r={r} />
                <div><b>{r.track}</b><div className="meta">Season {r.season} · {r.team} · started P{r.grid} · {r.source === "manual" ? "typed in" : "from telemetry"}</div></div>
                <RaceTags g={g} r={r} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card">
        <h2>Career records</h2>
        {recs.map(([l, v, p]) => (
          <div className="rec" key={l}><span>{l}</span><b>{v}</b>{p !== undefined && <div className="bar"><i style={{ width: `${p}%` }} /></div>}</div>
        ))}
        <h2 style={{ marginTop: 22 }}>Chasing the greats</h2>
        {GREATS.map(([n, w]) => (
          <div className="rec" key={n}>
            <span>{n}, {w} wins</span><b>{s.wins >= w ? "Passed" : `${w - s.wins} to go`}</b>
            <div className="bar"><i style={{ width: `${Math.min(100, pct(s.wins, w))}%`, background: "var(--gold)" }} /></div>
          </div>
        ))}
        <p className="note">Real-driver totals are approximate career figures, for comparison only.</p>
      </div>
    </div>
  );
}
