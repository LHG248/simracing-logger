-- Career logger: initial schema.
-- Run in the Supabase SQL editor, or with `supabase db push`.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique check (char_length(username) between 3 and 24),
  created_at timestamptz not null default now()
);

create table public.careers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  driver_name text not null check (char_length(driver_name) between 1 and 48),
  game_id text not null,
  created_at timestamptz not null default now()
);
create index careers_user_idx on public.careers (user_id);

create table public.races (
  id uuid primary key default gen_random_uuid(),
  career_id uuid not null references public.careers on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  season int not null check (season > 0),
  round int not null check (round > 0),
  track text not null,
  team text not null,
  grid int not null check (grid between 1 and 30),
  finish int not null check (finish between 1 and 30),
  dnf boolean not null default false,
  laps_led text not null default 'none' check (laps_led in ('all', 'some', 'none')),
  fastest_lap boolean not null default false,
  source text not null default 'manual' check (source in ('telemetry', 'manual')),
  -- Whole grid's final classification: [{driver, team, position, dnf, fastestLap, isPlayer}]
  classification jsonb,
  created_at timestamptz not null default now()
);
create index races_career_idx on public.races (career_id, season, round);

create table public.setups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  game_id text not null,
  track text not null,
  conditions text not null check (conditions in ('dry', 'wet')),
  lap_time text,
  -- {frontWing, rearWing, diffOn, diffOff, brakeBias, frontTyrePsi, rearTyrePsi}
  setup_values jsonb not null,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);
create index setups_track_idx on public.setups (game_id, track);

create table public.setup_likes (
  setup_id uuid not null references public.setups on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  primary key (setup_id, user_id)
);

-- Setups with like counts and author names, for the public library.
create view public.setups_feed with (security_invoker = true) as
select s.*,
  coalesce(p.username, 'driver') as author,
  (select count(*) from public.setup_likes l where l.setup_id = s.id)::int as likes,
  exists (select 1 from public.setup_likes l where l.setup_id = s.id and l.user_id = auth.uid()) as liked_by_me
from public.setups s
left join public.profiles p on p.id = s.user_id;

-- Row level security: careers and races are private; setups are public to read.
alter table public.profiles enable row level security;
alter table public.careers enable row level security;
alter table public.races enable row level security;
alter table public.setups enable row level security;
alter table public.setup_likes enable row level security;

create policy "profiles are readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update using (id = (select auth.uid()));

create policy "own careers" on public.careers for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own races" on public.races for all
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.careers c where c.id = career_id and c.user_id = (select auth.uid()))
  );

create policy "setups are readable" on public.setups for select using (true);
create policy "own setups insert" on public.setups for insert with check (user_id = (select auth.uid()));
create policy "own setups update" on public.setups for update using (user_id = (select auth.uid()));
create policy "own setups delete" on public.setups for delete using (user_id = (select auth.uid()));

create policy "likes are readable" on public.setup_likes for select using (true);
create policy "own likes insert" on public.setup_likes for insert with check (user_id = (select auth.uid()));
create policy "own likes delete" on public.setup_likes for delete using (user_id = (select auth.uid()));

-- Indexes for foreign keys used by the policies above.
create index races_user_idx on public.races (user_id);
create index setups_user_idx on public.setups (user_id);
create index setup_likes_user_idx on public.setup_likes (user_id);
