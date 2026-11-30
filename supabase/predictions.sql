-- CFB Central: Predictions module
-- Run in Supabase SQL editor. Uses auth.users for logins (already set up in CFB Central).

create table if not exists teams (
  id text primary key,            -- ESPN team id
  name text not null,
  abbreviation text,
  logo text,
  color text
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player'
);

create table if not exists leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  season int not null,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz default now()
);

create table if not exists league_members (
  league_id uuid references leagues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (league_id, user_id)
);

-- One row per poll week. lock_at = first kickoff of that week; picks close then.
create table if not exists weeks (
  season int not null,
  week int not null,
  label text not null,
  lock_at timestamptz not null,
  primary key (season, week)
);

-- Official AP poll (or CFP committee rankings) once published.
create table if not exists official_rankings (
  season int not null,
  week int not null,
  rank int not null check (rank between 1 and 25),
  team_id text not null references teams(id),
  primary key (season, week, rank)
);

create table if not exists top25_picks (
  league_id uuid references leagues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  season int not null,
  week int not null,
  rank int not null check (rank between 1 and 25),
  team_id text not null references teams(id),
  primary key (league_id, user_id, season, week, rank),
  unique (league_id, user_id, season, week, team_id)
);

-- CFP picks. round: 'first' | 'quarter' | 'semi' | 'final'. slot is the game number inside the round.
create table if not exists cfp_picks (
  league_id uuid references leagues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  season int not null,
  round text not null,
  slot int not null,
  winner_team_id text not null references teams(id),
  primary key (league_id, user_id, season, round, slot)
);

create table if not exists cfp_results (
  season int not null,
  round text not null,
  slot int not null,
  winner_team_id text not null references teams(id),
  primary key (season, round, slot)
);

-- ---------- Row level security ----------
alter table teams enable row level security;
alter table profiles enable row level security;
alter table leagues enable row level security;
alter table league_members enable row level security;
alter table weeks enable row level security;
alter table official_rankings enable row level security;
alter table top25_picks enable row level security;
alter table cfp_picks enable row level security;
alter table cfp_results enable row level security;

create or replace function is_member(l uuid) returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from league_members where league_id = l and user_id = auth.uid());
$$;

create policy "read reference data" on teams for select using (true);
create policy "read weeks" on weeks for select using (true);
create policy "read official" on official_rankings for select using (true);
create policy "read cfp results" on cfp_results for select using (true);

create policy "read profiles" on profiles for select using (true);
create policy "write own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());

create policy "members read league" on leagues for select using (is_member(id) or owner_id = auth.uid());
create policy "anyone creates league" on leagues for insert with check (owner_id = auth.uid());

create policy "members read members" on league_members for select using (is_member(league_id));
create policy "join as self" on league_members for insert with check (user_id = auth.uid());
create policy "leave as self" on league_members for delete using (user_id = auth.uid());

-- Picks: you can always see your own. Others' picks only appear after lock (no copying).
create policy "own picks" on top25_picks for all
  using (user_id = auth.uid() and is_member(league_id))
  with check (
    user_id = auth.uid() and is_member(league_id)
    and now() < (select lock_at from weeks w where w.season = top25_picks.season and w.week = top25_picks.week)
  );
create policy "see others after lock" on top25_picks for select
  using (
    is_member(league_id)
    and now() >= (select lock_at from weeks w where w.season = top25_picks.season and w.week = top25_picks.week)
  );

create policy "own cfp picks" on cfp_picks for all
  using (user_id = auth.uid() and is_member(league_id))
  with check (user_id = auth.uid() and is_member(league_id));
create policy "see cfp picks of league" on cfp_picks for select using (is_member(league_id));

-- Join by invite code without exposing all leagues.
create or replace function join_league(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare lid uuid;
begin
  select id into lid from leagues where invite_code = code;
  if lid is null then raise exception 'Invalid invite code'; end if;
  insert into league_members(league_id, user_id) values (lid, auth.uid()) on conflict do nothing;
  return lid;
end $$;

-- Owner auto-joins own league.
create or replace function add_owner_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into league_members(league_id, user_id) values (new.id, new.owner_id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists leagues_add_owner on leagues;
create trigger leagues_add_owner after insert on leagues for each row execute function add_owner_member();
