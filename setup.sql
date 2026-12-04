begin;
create table if not exists public.tombola_operators (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.tombola_games (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 status text not null default 'active' check(status in ('active','finished')),
 trial boolean not null default false,
 reusable boolean not null default true,
 prizes jsonb not null default '{"ambo":1,"terno":1,"quaterna":1,"cinquina":1,"tombola":1}',
 prize_index integer not null default 0,
 screen text not null default 'board' check(screen in ('board','number','verification','prizes','confirmed','rejected','finished')),
 screen_until timestamptz,
 revision bigint not null default 0
);
create unique index if not exists tombola_one_active on public.tombola_games(status) where status='active';
create table if not exists public.tombola_cards (
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null,
 rows jsonb not null check(jsonb_typeof(rows)='array' and jsonb_array_length(rows)=3),
 fingerprint text not null unique,
 created_at timestamptz not null default now(),
 retired boolean not null default false
);
create table if not exists public.tombola_draws (
 game_id uuid references public.tombola_games(id) on delete cascade,
 number integer check(number between 1 and 90),
 position integer not null check(position between 1 and 90),
 drawn_at timestamptz not null default now(),
 primary key(game_id,number), unique(game_id,position)
);
create table if not exists public.tombola_claims (
 id uuid primary key default gen_random_uuid(),
 game_id uuid not null references public.tombola_games(id),
 card_id uuid not null references public.tombola_cards(id),
 prize_index integer not null,
 prize_type text not null check(prize_type in ('ambo','terno','quaterna','cinquina','tombola')),
 row_number integer check(row_number between 1 and 3),
 status text not null default 'pending' check(status in ('pending','accepted','rejected')),
 created_at timestamptz not null default now()
);
create unique index if not exists tombola_row_once on public.tombola_claims(game_id,card_id,row_number) where status='accepted' and prize_type<>'tombola';
create or replace function public.tombola_is_operator() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.tombola_operators where user_id=auth.uid()) $$;
revoke all on function public.tombola_is_operator() from public;
grant execute on function public.tombola_is_operator() to authenticated;
do $$ declare t text; begin
foreach t in array array['tombola_games','tombola_cards','tombola_draws','tombola_claims'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon, authenticated',t);
execute format('grant select,insert,update,delete on public.%I to authenticated',t);
execute format('drop policy if exists operator_access on public.%I',t);
execute format('create policy operator_access on public.%I for all to authenticated using (public.tombola_is_operator()) with check (public.tombola_is_operator())',t);
end loop;
end $$;
alter table public.tombola_operators enable row level security;
revoke all on public.tombola_operators from anon, authenticated;
do $$ declare t text; begin
foreach t in array array['tombola_games','tombola_draws','tombola_claims'] loop
if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
execute format('alter publication supabase_realtime add table public.%I',t);
end if;
end loop;
end $$;
commit;