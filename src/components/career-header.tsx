"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCareer } from "./career-context";

export function CareerHeader() {
  const { career, g, races, stats: s } = useCareer();
  const path = usePathname();
  const base = `/career/${career.id}`;
  const tabs: [string, string][] = [["", "Overview"], ["/championship", "Championships"], ["/log", "Log a race"], ["/milestones", "Milestones"], ["/results", "All results"]];
  const hero: [string, number, string?][] = [
    ["Titles", s.driversTitles, "gold"], ["Starts", s.starts], ["Wins", s.wins, "gold"], ["Podiums", s.podiums],
    ["Poles", s.poles], ["Fastest laps", s.fastestLaps], ["Grand slams", s.grandSlams, "red"], ["Points", s.points],
  ];
  return (
    <header className="band career">
      <div className="wrap">
        <div className="top">
          <div>
            <h1>{career.driverName}</h1>
            <p className="sub">{g.name} career · <b>{races.at(-1)?.team ?? "No team yet"}</b> · {races.length} races logged</p>
          </div>
          <nav className="tabs">
            {tabs.map(([p, label]) => (
              <Link key={p} href={base + p} aria-current={path === base + p ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
        </div>
        <div className="hero">
          {hero.map(([l, n, c]) => <div key={l} className={`stat ${c ?? ""}`}><div className="n">{n}</div><div className="l">{l}</div></div>)}
        </div>
      </div>
    </header>
  );
}
