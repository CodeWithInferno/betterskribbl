-- Live rooms. One server owns a room at a time (owner + lease), so two servers can never
-- run two different copies of the same room during a deploy.
create table rooms (
  code text primary key,
  is_public boolean not null,
  phase text not null,
  players integer not null,
  state jsonb not null,
  owner uuid,
  lease_until timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rooms_owner_idx on rooms (owner);
create index rooms_updated_at_idx on rooms (updated_at);

-- Finished games.
create table matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  is_public boolean not null,
  language text not null,
  mode text not null,
  rounds integer not null,
  draw_seconds integer not null,
  started_at timestamptz not null,
  ended_at timestamptz not null default now()
);
create index matches_ended_at_idx on matches (ended_at);

create table match_players (
  match_id uuid not null references matches (id) on delete cascade,
  place integer not null,
  name text not null,
  score integer not null,
  primary key (match_id, place)
);

-- The word lists. Add, or switch off with enabled = false; servers pick changes up within 10 minutes.
create table words (
  language text not null,
  word text not null check (char_length(word) between 1 and 32),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (language, word)
);

-- Player reports, with what was said just before.
create table reports (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  reported_name text not null,
  reporter_name text not null,
  reason text not null check (reason in ('chat', 'spam', 'drawing', 'name', 'cheating')),
  chat jsonb not null,
  drawing jsonb,
  created_at timestamptz not null default now()
);
create index reports_created_at_idx on reports (created_at);

-- Supabase exposes public tables over its web API. RLS with no policy closes that door;
-- only the game server, which connects as the table owner, can read or write.
alter table rooms enable row level security;
alter table matches enable row level security;
alter table match_players enable row level security;
alter table words enable row level security;
alter table reports enable row level security;
