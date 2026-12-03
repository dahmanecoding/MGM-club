-- Private warscrolls are independent of match results and campaign map progress.
create table public.custom_heroes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  army_id uuid references public.member_armies(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  faction text not null check (char_length(btrim(faction)) between 1 and 100),
  source text not null default '' check (char_length(source) <= 180),
  army_points integer check (army_points between 0 and 9999),
  destiny_points integer check (destiny_points between 0 and 9999),
  stats jsonb not null check (
    jsonb_typeof(stats) = 'object'
    and stats ?& array['move','save','control','health','ward']
    and not jsonb_path_exists(stats, '$.keyvalue() ? (@.value.type() != "string")')
    and char_length(btrim(stats->>'move')) between 1 and 20
    and char_length(btrim(stats->>'save')) between 1 and 20
    and char_length(btrim(stats->>'control')) between 1 and 20
    and char_length(btrim(stats->>'health')) between 1 and 20
    and char_length(stats->>'ward') <= 20
    and octet_length(stats::text) <= 900
  ),
  keywords jsonb not null default '[]'::jsonb check (
    jsonb_typeof(keywords) = 'array'
    and jsonb_array_length(case when jsonb_typeof(keywords)='array' then keywords else '[]'::jsonb end) <= 30
    and not jsonb_path_exists(keywords, '$[*] ? (@.type() != "string")')
    and octet_length(keywords::text) <= 8000
  ),
  weapons jsonb not null default '[]'::jsonb check (
    jsonb_typeof(weapons) = 'array'
    and jsonb_array_length(case when jsonb_typeof(weapons)='array' then weapons else '[]'::jsonb end) <= 30
    and not jsonb_path_exists(weapons, '$[*] ? (@.type() != "object" || @.name.type() != "string" || @.kind.type() != "string")')
    and octet_length(weapons::text) <= 60000
  ),
  abilities jsonb not null default '[]'::jsonb check (
    jsonb_typeof(abilities) = 'array'
    and jsonb_array_length(case when jsonb_typeof(abilities)='array' then abilities else '[]'::jsonb end) <= 50
    and not jsonb_path_exists(abilities, '$[*] ? (@.type() != "object" || @.name.type() != "string" || @.phase.type() != "string" || @.effect.type() != "string")')
    and octet_length(abilities::text) <= 260000
  ),
  created_at timestamptz not null default now()
);

create index custom_heroes_owner_order_idx on public.custom_heroes(user_id, created_at desc, id);
create index custom_heroes_army_idx on public.custom_heroes(army_id) where army_id is not null;

alter table public.custom_heroes enable row level security;
revoke all on public.custom_heroes from public, anon, authenticated;
grant select, delete on public.custom_heroes to authenticated;
grant insert (user_id, army_id, name, faction, source, army_points, destiny_points, stats, keywords, weapons, abilities)
  on public.custom_heroes to authenticated;
grant update (army_id, name, faction, source, army_points, destiny_points, stats, keywords, weapons, abilities)
  on public.custom_heroes to authenticated;

create policy custom_heroes_select_own on public.custom_heroes
  for select to authenticated using (user_id = (select auth.uid()));
create policy custom_heroes_insert_own on public.custom_heroes
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (army_id is null or exists(select 1 from public.member_armies a
      where a.id = custom_heroes.army_id and a.user_id = (select auth.uid())))
  );
create policy custom_heroes_update_own on public.custom_heroes
  for update to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (army_id is null or exists(select 1 from public.member_armies a
      where a.id = custom_heroes.army_id and a.user_id = (select auth.uid())))
  );
create policy custom_heroes_delete_own on public.custom_heroes
  for delete to authenticated using (user_id = (select auth.uid()));
