# Sim-Racing Manager

A website for tracking your racing game career: wins, poles, podiums, grand slams,
both championships, milestones, and a shared library of car setups.

Supported games so far: F1 2020 and F1 25. Add more in `src/lib/domain/games.ts`.

## Run it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without Supabase keys the app saves everything in your browser,
which is fine for trying it out.

```bash
npm test        # milestone, points and championship rules
npm run build   # production build
```

## Turn on accounts (Supabase)

1. In Supabase, create a project.
2. Open **SQL Editor** and run each file in `supabase/migrations`, in order (0001, 0002, 0003).
3. In **Authentication > URL Configuration**, set the Site URL to your website's address
   (for example your Vercel URL), and add `http://localhost:3000` to the redirect URLs.
4. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key
   from **Project Settings > API**.

Sign-in is by emailed link, so there are no passwords to store.

## Put it online (Vercel)

Import the GitHub repository in Vercel, add the same two `NEXT_PUBLIC_SUPABASE_*`
environment variables, and deploy. Every push to `main` then goes live by itself.

## How it's organised

| Folder | What's in it |
|---|---|
| `src/lib/domain` | The rules: points, hat-tricks, grand slams, standings, titles, milestones. No UI. |
| `src/lib/telemetry` | Reads F1 2020 UDP packets: `race-recorder.ts` turns a finished race into a career race, `lap-tracer.ts` records every lap. |
| `src/lib/analysis` | Lap analysis: resampling laps onto a 5 m grid, the gap between two laps, corners, tips, the track map colours, and sample laps. |
| `collector` | The telemetry app you run while playing. |
| `src/lib/store` | Where data is saved: `local.ts` (browser) or `cloud.ts` (Supabase). |
| `src/app` | The pages: careers, overview, championships, log a race, milestones, results, setups, telemetry (laps, compare, setup). |
| `supabase/migrations` | Database tables and the security rules that keep careers private. |

Races have an optional `classification`: every car's finishing position. The telemetry
app will fill it from the game's end-of-race classification packet, which is what makes the
drivers' and constructors' standings complete. Races typed in by hand may leave it empty.

## Telemetry app (F1 2020)

```bash
npm run telemetry            # listen for the game; save every lap and each finished race
npm run telemetry -- demo    # in a second window: send pretend laps and a pretend race, to test the setup
npm run telemetry -- career  # switch which career races go to
npm run telemetry -- logout
```

It listens on UDP port 20777 and reads the game's Session, Participants, Lap Data, Car Setups,
Car Telemetry, Motion and Final Classification packets (`src/lib/telemetry`). Every lap is
saved with its sector times and a trace (speed, throttle, brake, steering, gear and track
position every 5 m), which the website's Telemetry page compares. Each finished race is saved
to the career with the whole grid's result. Sign-in, the chosen career and a backup of every
race are kept in `~/.sim-racing-manager`. Anything that fails to upload is retried every minute.

In the game: Settings > Telemetry Settings > UDP Telemetry On, UDP Format 2020, port 20777.
On a console, set UDP IP Address to the computer's address, which the app prints at start.

## Next steps

1. More F1 years (2021 to 25), each as a small adapter beside `f1-2020.ts`.
2. Package the telemetry app so players don't need Node.js.
3. Compare against other drivers' laps, and keep an eye on storage: a lap trace is about 40 KB.
