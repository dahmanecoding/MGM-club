-- Private journal records never grant campaign rewards or update a warscroll.
create table public.hero_campaign_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  hero_id uuid not null references public.custom_heroes(id) on delete cascade,
  match_id uuid references public.match_results(id) on delete set null,
  campaign text not null check (char_length(btrim(campaign)) between 1 and 100),
  renown_change integer check (renown_change between -999 and 999),
  ability text not null default '' check (char_length(ability) <= 180),
  battle_scar text not null default '' check (char_length(battle_scar) <= 180),
  notes text not null default '' check (char_length(notes) <= 1600),
  created_at timestamptz not null default now(),
  check (renown_change is not null or btrim(ability) <> '' or btrim(battle_scar) <> '' or btrim(notes) <> '')
);
create index hero_campaign_notes_hero_idx on public.hero_campaign_notes(hero_id, created_at desc, id);
create index hero_campaign_notes_match_idx on public.hero_campaign_notes(match_id, created_at desc, id) where match_id is not null;
create index hero_campaign_notes_owner_idx on public.hero_campaign_notes(user_id);
alter table public.hero_campaign_notes enable row level security;
revoke all on public.hero_campaign_notes from public, anon, authenticated;
grant select, delete on public.hero_campaign_notes to authenticated;
grant insert (hero_id, match_id, campaign, renown_change, ability, battle_scar, notes) on public.hero_campaign_notes to authenticated;
grant update (match_id, campaign, renown_change, ability, battle_scar, notes) on public.hero_campaign_notes to authenticated;
create policy hero_campaign_notes_select on public.hero_campaign_notes for select to authenticated
using (user_id = (select auth.uid()));
create policy hero_campaign_notes_delete on public.hero_campaign_notes for delete to authenticated
using (user_id = (select auth.uid()));
create policy hero_campaign_notes_insert on public.hero_campaign_notes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.custom_heroes h where h.id=hero_campaign_notes.hero_id and h.user_id=(select auth.uid()))
  and (match_id is null or exists (select 1 from public.match_results m where m.id=hero_campaign_notes.match_id
    and m.is_path_to_glory and (select auth.uid()) in (m.player_a,m.player_b)))
);
create policy hero_campaign_notes_update on public.hero_campaign_notes for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.custom_heroes h where h.id=hero_campaign_notes.hero_id and h.user_id=(select auth.uid()))
  and (match_id is null or exists (select 1 from public.match_results m where m.id=hero_campaign_notes.match_id
    and m.is_path_to_glory and (select auth.uid()) in (m.player_a,m.player_b)))
);

-- Serialize diary attachment and reclassification of matches. A member can
-- only lock a match that they could already see through match_results RLS.
create function private.lock_hero_diary_match()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op='UPDATE' and new.match_id is not distinct from old.match_id then return new; end if;
  if new.match_id is not null then
    perform 1 from public.match_results m where m.id=new.match_id and m.is_path_to_glory
      and new.user_id in (m.player_a,m.player_b) for share;
    if not found then raise exception 'La partita non è disponibile per questo diario.' using errcode='42501'; end if;
  end if;
  return new;
end;
$$;
revoke all on function private.lock_hero_diary_match() from public, anon, authenticated;
create trigger lock_hero_diary_match before insert or update of match_id on public.hero_campaign_notes
for each row execute function private.lock_hero_diary_match();

-- An existing note survives the removal or reclassification of its match.
create function private.detach_hero_diary_match()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.hero_campaign_notes n set match_id=null
  where n.match_id=new.id and (not new.is_path_to_glory or n.user_id not in (new.player_a,new.player_b));
  return new;
end;
$$;
revoke all on function private.detach_hero_diary_match() from public, anon, authenticated;
create trigger detach_hero_diary_match after update of is_path_to_glory,player_a,player_b on public.match_results
for each row when ((old.is_path_to_glory,old.player_a,old.player_b) is distinct from (new.is_path_to_glory,new.player_a,new.player_b))
execute function private.detach_hero_diary_match();
