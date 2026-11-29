-- A Path to Glory victory earns one forward move on the campaign map.
alter table public.match_results add column if not exists is_path_to_glory boolean not null default false;
grant insert (is_path_to_glory) on public.match_results to authenticated;
grant update (is_path_to_glory) on public.match_results to authenticated;

create table public.glory_locations (
  id text primary key,
  tier smallint not null check (tier between 0 and 5)
);
insert into public.glory_locations (id, tier) values
  ('treasures',0),('forest_fortress',0),
  ('maze',1),('cursed_seed',1),('spring',1),
  ('tainted_vessels',2),('treacherous_crossing',2),
  ('emergency_supplies',3),('sacrifice',3),
  ('life_alignment',4),('creeping_roots',4),('purity_or_decay',5);

create table public.glory_connections (
  from_id text not null references public.glory_locations(id),
  to_id text not null references public.glory_locations(id),
  primary key (from_id,to_id)
);
insert into public.glory_connections values
  ('treasures','maze'),('treasures','cursed_seed'),
  ('forest_fortress','cursed_seed'),('forest_fortress','spring'),
  ('maze','tainted_vessels'),('cursed_seed','tainted_vessels'),
  ('cursed_seed','treacherous_crossing'),('spring','treacherous_crossing'),
  ('tainted_vessels','emergency_supplies'),('tainted_vessels','sacrifice'),
  ('treacherous_crossing','emergency_supplies'),('treacherous_crossing','sacrifice'),
  ('emergency_supplies','life_alignment'),('sacrifice','creeping_roots'),
  ('life_alignment','purity_or_decay'),('creeping_roots','purity_or_decay');

create table public.glory_choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  location_id text not null references public.glory_locations(id),
  tier smallint not null check (tier between 0 and 5),
  match_id uuid not null unique references public.match_results(id) on delete restrict,
  chosen_at timestamptz not null default now(),
  unique (user_id,tier),
  unique (user_id,location_id)
);
create index glory_choices_location on public.glory_choices(location_id,chosen_at);

alter table public.glory_locations enable row level security;
alter table public.glory_connections enable row level security;
alter table public.glory_choices enable row level security;
revoke all on public.glory_locations, public.glory_connections, public.glory_choices from anon, authenticated;
grant select on public.glory_choices to authenticated;
create policy own_glory_choices on public.glory_choices for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.claim_glory_location(p_location_id text, p_match_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  target_tier smallint;
  previous_tier smallint;
  previous_location text;
begin
  if member_id is null then raise exception 'Accedi per continuare il percorso.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member_id::text, 0));

  select tier into target_tier from public.glory_locations where id = p_location_id;
  if not found then raise exception 'Luogo non valido.'; end if;
  if not exists (
    select 1 from public.match_results m
    where m.id = p_match_id and m.winner = member_id and m.is_path_to_glory
  ) then raise exception 'Serve una vittoria Path to Glory non ancora usata.'; end if;
  if exists (select 1 from public.glory_choices where match_id = p_match_id) then
    raise exception 'Questa vittoria è già stata usata.';
  end if;

  select c.tier, c.location_id into previous_tier, previous_location
    from public.glory_choices c where c.user_id = member_id
    order by c.tier desc limit 1;
  if target_tier <> coalesce(previous_tier + 1, 0) then
    raise exception 'Il percorso prosegue solo verso il livello successivo.';
  end if;
  if target_tier > 0 and not exists (
    select 1 from public.glory_connections e
    where e.from_id = previous_location and e.to_id = p_location_id
  ) then raise exception 'Scegli un luogo collegato al percorso precedente.'; end if;

  insert into public.glory_choices(user_id,location_id,tier,match_id)
  values (member_id,p_location_id,target_tier,p_match_id);
end;
$$;
revoke all on function public.claim_glory_location(text,uuid) from public;
revoke all on function public.claim_glory_location(text,uuid) from anon;
grant execute on function public.claim_glory_location(text,uuid) to authenticated;

create or replace function public.glory_map_players()
returns table(location_id text, display_name text)
language sql stable security definer set search_path = '' as $$
  select c.location_id, coalesce(nullif(p.display_name,''), 'Socio MGM')::text
  from public.glory_choices c join public.profiles p on p.id = c.user_id
  order by c.chosen_at, c.id;
$$;
revoke all on function public.glory_map_players() from public;
grant execute on function public.glory_map_players() to anon, authenticated;

create or replace function public.protect_claimed_glory_result()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.glory_choices where match_id = old.id) and
     (new.winner, new.points_a, new.points_b, new.is_path_to_glory)
       is distinct from (old.winner, old.points_a, old.points_b, old.is_path_to_glory) then
    raise exception 'Risultato già usato nel percorso: contatta un amministratore per correggerlo.';
  end if;
  return new;
end;
$$;
create trigger protect_claimed_glory_result before update on public.match_results
for each row execute function public.protect_claimed_glory_result();
