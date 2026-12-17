import type { GameDef } from "@/lib/domain/games";
import { raceFlags, racePoints } from "@/lib/domain/scoring";
import type { Race } from "@/lib/domain/types";

export function PosCell({ r }: { r: Race }) {
  if (r.dnf) return <div className="pos dnf">DNF</div>;
  return <div className={`pos ${r.finish <= 3 ? `p${r.finish}` : ""}`}>P{r.finish}</div>;
}

export function RaceTags({ g, r }: { g: GameDef; r: Race }) {
  const f = raceFlags(r);
  return (
    <div className="tags">
      {f.grandSlam ? <span className="tag r">Grand slam</span> : f.hatTrick ? <span className="tag r">Hat-trick</span> : (
        <>
          {f.pole && <span className="tag g">Pole</span>}
          {f.fastestLap && <span className="tag t">Fastest lap</span>}
        </>
      )}
      <span className="tag">+{racePoints(g, r)} pts</span>
    </div>
  );
}

export function BadgeIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={on ? "#e8322b" : "#262a31"} />
      <circle cx="24" cy="24" r="16" fill="none" stroke={on ? "#f5c542" : "#3a3f48"} strokeWidth="3" />
      <path d="M17 15v18M17 15h14l-3 4 3 4H17" fill={on ? "#fff" : "#4a505a"} stroke={on ? "#fff" : "#4a505a"} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
