-- Each player keeps an independent, editable character ledger per Path to Glory match.
-- Private entries never alter a warscroll, a result, or the campaign map.
create function private.match_fame_spending_total(items jsonb)
returns integer language plpgsql immutable security invoker set search_path = '' as $$
declare item jsonb; points numeric; target text; total integer := 0;
begin
  if jsonb_typeof(items) is distinct from 'array' then return null; end if;
  if jsonb_array_length(items)>32 then return null; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object' or
       jsonb_typeof(item->'points') is distinct from 'number' or
       jsonb_typeof(item->'target') is distinct from 'string' then return null; end if;
    points := (item->>'points')::numeric;
    target := btrim(item->>'target');
    if points<1 or points>9999 or trunc(points)<>points or char_length(target) not between 1 and 180
      or (item - 'points' - 'target') <> '{}'::jsonb then return null; end if;
    total := total + points::integer;
  end loop;
  return total;
end;
$$;
revoke all on function private.match_fame_spending_total(jsonb) from public, anon, authenticated;
grant execute on function private.match_fame_spending_total(jsonb) to authenticated;

create table public.match_fame_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  match_id uuid not null references public.match_results(id) on delete cascade,
  character_key text not null check (
    character_key ~ '^hero:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    or (left(character_key,5)='name:' and char_length(character_key) between 6 and 100)),
  character_name text not null check (char_length(btrim(character_name)) between 1 and 80),
  earned integer not null check (earned between 0 and 9999),
  spending jsonb not null default '[]'::jsonb,
  spent integer generated always as (private.match_fame_spending_total(spending)) stored not null,
  created_at timestamptz not null default now(),
  unique (user_id,match_id,character_key)
);
create index match_fame_ledger_match_idx on public.match_fame_ledger(match_id);
create index match_fame_ledger_character_idx on public.match_fame_ledger(user_id,character_key);
alter table public.match_fame_ledger enable row level security;
revoke all on public.match_fame_ledger from public, anon, authenticated;
grant select, delete on public.match_fame_ledger to authenticated;
grant insert (match_id,character_key,character_name,earned,spending) on public.match_fame_ledger to authenticated;
grant update (earned,spending) on public.match_fame_ledger to authenticated;

create policy match_fame_select on public.match_fame_ledger for select to authenticated
using (user_id=(select auth.uid()) and exists (
  select 1 from public.match_results m where m.id=match_fame_ledger.match_id and m.is_path_to_glory
  and (select auth.uid()) in (m.player_a,m.player_b)
));
create policy match_fame_insert on public.match_fame_ledger for insert to authenticated
with check (user_id=(select auth.uid()) and exists (
  select 1 from public.match_results m where m.id=match_fame_ledger.match_id and m.is_path_to_glory
  and (select auth.uid()) in (m.player_a,m.player_b)
) and (left(character_key,5)='name:' or exists (
  select 1 from public.custom_heroes h where h.id::text=substring(match_fame_ledger.character_key from 6)
    and h.user_id=(select auth.uid())
)));
create policy match_fame_update on public.match_fame_ledger for update to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()) and exists (
  select 1 from public.match_results m where m.id=match_fame_ledger.match_id and m.is_path_to_glory
  and (select auth.uid()) in (m.player_a,m.player_b)
));
create policy match_fame_delete on public.match_fame_ledger for delete to authenticated
using (user_id=(select auth.uid()));

create function private.lock_match_fame()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.match_results m where m.id=new.match_id and m.is_path_to_glory
    and new.user_id in (m.player_a,m.player_b) for share;
  if not found then raise exception 'La partita non è disponibile per i Punti Fama.' using errcode='42501'; end if;
  return new;
end;
$$;
revoke all on function private.lock_match_fame() from public, anon, authenticated;
create trigger lock_match_fame before insert or update on public.match_fame_ledger
for each row execute function private.lock_match_fame();

-- Invoker view inherits the owner's ledger RLS. Reclassified ordinary matches
-- are excluded from counters by the underlying policy.
create view public.match_fame_totals with (security_invoker=true) as
select user_id, character_key, max(character_name) as character_name,
       sum(earned) as earned, sum(spent) as spent
from public.match_fame_ledger
group by user_id,character_key;
revoke all on public.match_fame_totals from public, anon, authenticated;
grant select on public.match_fame_totals to authenticated;
