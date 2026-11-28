create or replace function public.club_calendar(archived boolean default false)
returns setof public.game_days language sql stable security invoker set search_path = '' as $$
  select g.* from public.game_days g
  where not g.cancelled and
    ((g.starts_at < (date_trunc('day', now() at time zone 'Europe/Rome') at time zone 'Europe/Rome')) = archived)
  order by case when archived then g.starts_at end desc,
           case when not archived then g.starts_at end asc, g.id;
$$;
revoke all on function public.club_calendar(boolean) from public;
grant execute on function public.club_calendar(boolean) to anon, authenticated;

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.game_days(id) on delete restrict,
  player_a uuid not null references public.profiles(id),
  player_b uuid not null references public.profiles(id),
  army_a text not null check(length(trim(army_a)) between 1 and 180),
  army_b text not null check(length(trim(army_b)) between 1 and 180),
  points_a integer not null check(points_a >= 0),
  points_b integer not null check(points_b >= 0),
  winner uuid check(winner is null or winner in (player_a,player_b)),
  game_number integer not null default 1 check(game_number > 0),
  created_at timestamptz not null default now(),
  check(player_a <> player_b)
);
create unique index match_results_pair_game on public.match_results
(event_id,least(player_a,player_b),greatest(player_a,player_b),game_number);
create index match_results_a on public.match_results(player_a,created_at desc);
create index match_results_b on public.match_results(player_b,created_at desc);
alter table public.match_results enable row level security;
grant select on public.match_results to authenticated;
grant insert(event_id,player_a,player_b,army_a,army_b,points_a,points_b,winner,game_number)
on public.match_results to authenticated;
grant update(army_a,army_b,points_a,points_b,winner) on public.match_results to authenticated;
create policy read_own_matches on public.match_results for select to authenticated
using ((select auth.uid()) in (player_a,player_b));
create policy record_own_match on public.match_results for insert to authenticated
with check (player_a=(select auth.uid()) and (private.is_member() or private.can('events'))
 and exists(select 1 from public.profiles p where p.id=player_b and p.approved)
 and exists(select 1 from public.game_days g where g.id=event_id and not g.cancelled and g.starts_at<=now()));
create policy correct_own_match on public.match_results for update to authenticated
using ((select auth.uid()) in (player_a,player_b)) with check ((select auth.uid()) in (player_a,player_b));
