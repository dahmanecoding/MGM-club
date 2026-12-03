-- Campaign chronicles are distinct from glory_choices. Nothing here changes
-- which results qualify for a branch or mutates any existing match on migration.
create table public.battle_chronicles (
  match_id uuid primary key references public.match_results(id) on delete cascade,
  location_id text not null references public.glory_locations(id),
  recap text not null default '' check (char_length(recap) <= 500),
  state text not null default 'pending' check (state in ('pending','changes','confirmed')),
  proposed_by uuid not null references public.profiles(id),
  revision uuid not null default gen_random_uuid(),
  correction text not null default '' check (char_length(correction) <= 240),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  check ((state = 'confirmed') = (confirmed_at is not null))
);
create index battle_chronicles_confirmed on public.battle_chronicles(location_id,match_id)
  where state = 'confirmed';
alter table public.battle_chronicles enable row level security;
revoke all on table public.battle_chronicles from public, anon, authenticated;
grant select on table public.battle_chronicles to authenticated;
create policy read_participant_chronicles on public.battle_chronicles for select to authenticated
using ((select private.is_member()) and exists (
  select 1 from public.match_results m
  where m.id = match_id and (select auth.uid()) in (m.player_a,m.player_b)
));

-- All mutations lock the match before the chronicle. The expected revision
-- prevents a stale page from accepting or replacing somebody else's edits.
create function public.set_match_chronicle(p_match_id uuid, p_location_id text, p_recap text, p_expected uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  m public.match_results%rowtype;
  c public.battle_chronicles%rowtype;
  location_value text := nullif(pg_catalog.btrim(p_location_id),'');
  recap_value text := pg_catalog.btrim(coalesce(p_recap,''));
begin
  if actor is null or not coalesce(private.is_member(),false) then
    raise exception 'Serve un account socio approvato.' using errcode = '42501';
  end if;
  select * into m from public.match_results where id = p_match_id for update;
  if not found or actor not in (m.player_a,m.player_b) then
    raise exception 'Partita non disponibile.' using errcode = '42501';
  end if;
  select * into c from public.battle_chronicles where match_id = m.id for update;
  if c.revision is distinct from p_expected then
    raise exception 'Cronaca aggiornata: ricarica la pagina.' using errcode = 'CR001';
  end if;
  if location_value is null then
    if recap_value <> '' then raise exception 'Scegli un luogo per aggiungere il racconto.' using errcode = 'CR002'; end if;
    delete from public.battle_chronicles where match_id = m.id;
    return;
  end if;
  if not m.is_path_to_glory then
    raise exception 'La cronaca è disponibile solo per Path to Glory.' using errcode = 'CR002';
  end if;
  if char_length(recap_value)>500 or not exists (select 1 from public.glory_locations l where l.id = location_value) then
    raise exception 'Luogo o racconto non valido.' using errcode = 'CR002';
  end if;
  if c.revision is not null and (c.location_id,c.recap) is not distinct from (location_value,recap_value) and c.state <> 'changes' then
    return;
  end if;
  insert into public.battle_chronicles (match_id,location_id,recap,proposed_by)
    values (m.id,location_value,recap_value,actor)
  on conflict (match_id) do update set
    location_id=excluded.location_id, recap=excluded.recap, proposed_by=actor, state='pending',
    revision=gen_random_uuid(), correction='', updated_at=now(), confirmed_at=null;
end;
$$;

create function public.invalidate_match_chronicle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not new.is_path_to_glory or (new.player_a,new.player_b) is distinct from (old.player_a,old.player_b) then
    delete from public.battle_chronicles where match_id = new.id;
  elsif (new.event_id,new.army_a,new.army_b,new.points_a,new.points_b,new.winner)
      is distinct from (old.event_id,old.army_a,old.army_b,old.points_a,old.points_b,old.winner) then
    update public.battle_chronicles set
      state=case when actor in (new.player_a,new.player_b) then 'pending' else 'changes' end,
      proposed_by=case when actor in (new.player_a,new.player_b) then actor else proposed_by end,
      correction='',revision=gen_random_uuid(),updated_at=now(),confirmed_at=null
    where match_id=new.id;
  end if;
  return new;
end;
$$;
create trigger invalidate_match_chronicle after update on public.match_results
for each row execute function public.invalidate_match_chronicle();

-- Run the original match write under the caller's existing match permissions
-- and include the chronicle update in the same transaction.
create function public.save_chronicle_match(
  p_match_id uuid,p_event_id uuid,p_opponent uuid,p_game_number integer,
  p_army_a text,p_army_b text,p_points_a integer,p_points_b integer,p_winner uuid,
  p_glory boolean,p_location_id text,p_recap text,p_expected uuid
)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_revision uuid;
begin
  if p_match_id is null then
    if p_expected is not null then raise exception 'Ricarica il referto.' using errcode = 'CR001'; end if;
    insert into public.match_results(event_id,player_a,player_b,game_number,army_a,army_b,points_a,points_b,winner,is_path_to_glory)
      values (p_event_id,auth.uid(),p_opponent,p_game_number,p_army_a,p_army_b,p_points_a,p_points_b,p_winner,p_glory)
      returning id into v_id;
  else
    select m.id into v_id from public.match_results m where m.id=p_match_id for update;
    if not found then raise exception 'Partita non disponibile.' using errcode = '42501'; end if;
    select c.revision into v_revision from public.battle_chronicles c where c.match_id = v_id;
    if v_revision is distinct from p_expected then
      raise exception 'Cronaca aggiornata: ricarica la pagina.' using errcode = 'CR001';
    end if;
    update public.match_results set army_a=p_army_a,army_b=p_army_b,points_a=p_points_a,points_b=p_points_b,
      winner=p_winner,is_path_to_glory=p_glory where id=v_id;
  end if;
  -- A score edit may have invalidated the previous revision inside this same transaction.
  select c.revision into v_revision from public.battle_chronicles c where c.match_id = v_id;
  perform public.set_match_chronicle(v_id,p_location_id,p_recap,v_revision);
  return v_id;
end;
$$;

create function public.review_match_chronicle(p_match_id uuid,p_revision uuid,p_confirm boolean,p_correction text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  m public.match_results%rowtype;
  c public.battle_chronicles%rowtype;
  note text := pg_catalog.btrim(coalesce(p_correction,''));
begin
  if actor is null or not coalesce(private.is_member(),false) then
    raise exception 'Serve un account socio approvato.' using errcode = '42501';
  end if;
  select * into m from public.match_results where id=p_match_id for update;
  if not found or actor not in (m.player_a,m.player_b) or not m.is_path_to_glory then
    raise exception 'Partita non disponibile.' using errcode = '42501';
  end if;
  select * into c from public.battle_chronicles where match_id=m.id for update;
  if not found or c.revision is distinct from p_revision or c.state <> 'pending' then
    raise exception 'Cronaca aggiornata: ricarica la pagina.' using errcode = 'CR001';
  end if;
  if actor = c.proposed_by or c.proposed_by not in (m.player_a,m.player_b) then
    raise exception 'Deve rispondere l’altro giocatore.' using errcode = '42501';
  end if;
  if p_confirm is null or char_length(note)>240 then
    raise exception 'Risposta non valida.' using errcode = 'CR002';
  end if;
  update public.battle_chronicles set state=case when p_confirm then 'confirmed' else 'changes' end,
    correction=case when p_confirm then '' else note end, revision=gen_random_uuid(),
    updated_at=now(),confirmed_at=case when p_confirm then now() else null end
  where match_id=m.id;
end;
$$;

-- Approved members see only this narrow, confirmed projection. Full match
-- results and correction notes stay private to the participants.
create function public.club_chronicle_feed(p_location_id text default null,p_mine boolean default false)
returns table(location_id text, recap text, army_a text, army_b text, points_a integer,points_b integer,
  outcome text, venue text, played_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.location_id,c.recap,m.army_a,m.army_b,m.points_a,m.points_b,
    case when m.winner is null then 'draw' when m.winner=m.player_a then 'a' else 'b' end,
    g.venue::text,g.starts_at
  from public.battle_chronicles c
  join public.match_results m on m.id=c.match_id
  join public.game_days g on g.id=m.event_id
  where (select private.is_member()) and c.state='confirmed' and m.is_path_to_glory and not g.cancelled
    and (p_location_id is null or c.location_id=p_location_id)
    and (not coalesce(p_mine,false) or (select auth.uid()) in (m.player_a,m.player_b))
  order by g.starts_at desc,c.match_id desc;
$$;

revoke all on function public.invalidate_match_chronicle() from public, anon, authenticated;
revoke all on function public.set_match_chronicle(uuid,text,text,uuid) from public, anon;
revoke all on function public.save_chronicle_match(uuid,uuid,uuid,integer,text,text,integer,integer,uuid,boolean,text,text,uuid) from public, anon;
revoke all on function public.review_match_chronicle(uuid,uuid,boolean,text) from public, anon;
revoke all on function public.club_chronicle_feed(text,boolean) from public, anon;
grant execute on function public.set_match_chronicle(uuid,text,text,uuid) to authenticated;
grant execute on function public.save_chronicle_match(uuid,uuid,uuid,integer,text,text,integer,integer,uuid,boolean,text,text,uuid) to authenticated;
grant execute on function public.review_match_chronicle(uuid,uuid,boolean,text) to authenticated;
grant execute on function public.club_chronicle_feed(text,boolean) to authenticated;
