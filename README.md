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
2. Open **SQL Editor**, paste `supabase/migrations/0001_init.sql`, and run it.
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
| `src/lib/store` | Where data is saved: `local.ts` (browser) or `cloud.ts` (Supabase). |
| `src/app` | The pages: careers, overview, championships, log a race, milestones, results, setups. |
| `supabase/migrations` | Database tables and the security rules that keep careers private. |

Races have an optional `classification`: every car's finishing position. The telemetry
app will fill it from the game's end-of-race classification packet, which is what makes the
drivers' and constructors' standings complete. Races typed in by hand may leave it empty.

## Next steps

1. F1 2020 telemetry collector: listen for the game's UDP packets (Session, Participants,
   Final Classification, Car Setups) and save each race automatically.
2. Lap analysis: where time is gained and lost, corner by corner.
3. More F1 years (2021 to 25), each as a small adapter.
