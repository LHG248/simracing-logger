import type { Metadata } from "next";
import { TelemetryTabs } from "@/components/telemetry/tabs";

export const metadata: Metadata = { title: "Set up telemetry" };

const steps: [string, React.ReactNode][] = [
  ["Install Node.js", <>Download the LTS version from <a href="https://nodejs.org/">nodejs.org</a> and install it. You only do this once.</>],
  ["Get the telemetry app", <>Download the project from GitHub (Code, then Download ZIP) and unzip it. Open Terminal in that folder and run <code>npm install</code>.</>],
  ["Start it", <>Run <code>npm run telemetry</code>. The first time, it asks for your email, sends you a sign-in link, and asks which career your races should go to.</>],
  ["Turn on telemetry in F1 2020", <>In the game: Settings, Telemetry Settings. Set UDP Telemetry to On, UDP Format to 2020, and UDP Port to 20777. Leave the send rate at 20Hz or higher.</>],
  ["Drive", <>Leave the app running. It saves every lap you drive, in practice, qualifying, races and time trial, so you can compare them under My laps. At the chequered flag it also saves the race, with every car&apos;s result, to your career. The championships and milestones update by themselves.</>],
];

export default function TelemetrySetup() {
  return (
    <main className="band"><div className="wrap" style={{ maxWidth: 860 }}>
      <div className="top">
        <div>
          <h1>Telemetry</h1>
          <p className="sub">The telemetry app runs on your Mac or PC while you play. It records every lap and every race automatically, including the full grid, so your standings are complete.</p>
        </div>
        <TelemetryTabs current="setup" />
      </div>
      <ol className="tl" style={{ marginTop: 24 }}>
        {steps.map(([title, body], i) => (
          <li key={title} style={{ gridTemplateColumns: "52px minmax(0,1fr)" }}>
            <div className="pos">{i + 1}</div>
            <div><b>{title}</b><div className="meta" style={{ fontSize: 16 }}>{body}</div></div>
          </li>
        ))}
      </ol>
      <div className="cols" style={{ marginTop: 24 }}>
        <div className="card">
          <h2>Playing on PlayStation or Xbox</h2>
          <p className="meta" style={{ fontSize: 16 }}>Keep the console and your computer on the same home network. When the app starts, it shows your computer&apos;s address, for example 192.168.1.20. Type that into the game&apos;s UDP IP Address setting.</p>
        </div>
        <div className="card">
          <h2>Playing on PC</h2>
          <p className="meta" style={{ fontSize: 16 }}>Run the app on the same PC and leave UDP IP Address as 127.0.0.1. If Windows asks whether Node.js may use the network, allow it on private networks.</p>
        </div>
      </div>
      <div className="card" style={{ marginTop: 24 }}>
        <h2>Check it works without the game</h2>
        <p className="meta" style={{ fontSize: 16 }}>With the app running, open a second Terminal window in the same folder and run <code>npm run telemetry -- demo</code>. Three pretend qualifying laps should appear under My laps, and a pretend win at Vietnam in your career, within a few seconds. You can delete them afterwards.</p>
      </div>
      <p className="note">Supported now: F1 2020, on PC, PlayStation 4 and Xbox One. Later F1 games come next.</p>
    </div></main>
  );
}
