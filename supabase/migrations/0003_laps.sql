-- Every lap the telemetry app records, with a trace for lap analysis.
create table public.laps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  career_id uuid references public.careers on delete set null,
  game_id text not null,
  track text not null,
  session_uid text not null,
  session_kind text not null check (session_kind in ('practice', 'qualifying', 'race', 'time-trial', 'other')),
  lap_number int not null check (lap_number > 0),
  lap_time_ms int not null check (lap_time_ms > 0),
  s1_ms int not null default 0,
  s2_ms int not null default 0,
  s3_ms int not null default 0,
  valid boolean not null default true,
  pit boolean not null default false,
  -- {step, t[], v[], thr[], brk[], str[], gear[], x[], z[]}: one point every `step` metres
  trace jsonb check (trace is null or octet_length(trace::text) < 400000),
  created_at timestamptz not null default now()
);
create unique index laps_user_session_lap_key on public.laps (user_id, session_uid, lap_number);
create index laps_user_created_idx on public.laps (user_id, created_at desc);
create index laps_career_idx on public.laps (career_id);

alter table public.laps enable row level security;

create policy "own laps" on public.laps for all
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (career_id is null or exists (
      select 1 from public.careers c where c.id = career_id and c.user_id = (select auth.uid())
    ))
  );
