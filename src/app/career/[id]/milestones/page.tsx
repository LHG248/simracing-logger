"use client";

import { useCareer } from "@/components/career-context";
import { BadgeIcon } from "@/components/race-bits";
import { MILESTONES } from "@/lib/domain/milestones";

export default function Milestones() {
  const { stats: s } = useCareer();
  return (
    <>
      <h2>Milestones</h2>
      <div className="badges">
        {MILESTONES.map((m) => {
          const [a, b] = m.progress(s);
          const on = a >= b;
          const first = m.firstRace?.(s);
          return (
            <div key={m.id} className={`badge ${on ? "" : "lock"}`}>
              <BadgeIcon on={on} />
              <div>
                <h3>{m.name}</h3>
                <p>{on ? (first ? `Unlocked at ${first.track}, season ${first.season}` : "Unlocked") : `${m.description} · ${Math.min(a, b)} of ${b}`}</p>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
