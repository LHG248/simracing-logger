-- Telemetry races carry the game's session id, so an upload retried after a
-- dropped connection can't create the same race twice. (NULLs, from races typed in, never clash.)
alter table public.races add column session_uid text;
create unique index races_user_session_uid_key on public.races (user_id, session_uid);
