-- Private, JPEG-only photos. One reservation per chronicle; the text and
-- photo are reviewed independently. No object is eligible for signed URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('mgm-battle-photos','mgm-battle-photos',false,4194304,array['image/jpeg']);

create table private.battle_photos (
  match_id uuid primary key references public.battle_chronicles(match_id) on delete cascade,
  uploader uuid not null references public.profiles(id),
  asset_id uuid unique not null default gen_random_uuid(),
  revision uuid not null default gen_random_uuid(),
  state text not null default 'uploading' check (state in ('uploading','pending','confirmed','declined','removed')),
  updated_at timestamptz not null default now()
);
alter table private.battle_photos enable row level security;
revoke all on table private.battle_photos from public, anon, authenticated;

create function private.battle_photo_path(p_asset uuid)
returns text language sql immutable strict set search_path = '' as $$
  select p_asset::text||'.jpg';
$$;

-- Check the route being executed, not just possession of a filename.
-- Regular SELECT cannot be used to list files or create unauthenticated URLs.
create function private.may_download_battle_photo(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select private.is_member()) and exists (
    select 1 from private.battle_photos p
    join public.battle_chronicles c on c.match_id=p.match_id
    join public.match_results m on m.id=c.match_id
    join public.game_days g on g.id=m.event_id
    where p.asset_id = case when p_path ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jpg$'
      then left(p_path,-4)::uuid end
      and m.is_path_to_glory and not g.cancelled
      and ((p.state in ('pending','confirmed','declined') and (select auth.uid()) in (m.player_a,m.player_b))
       or (p.state='confirmed' and c.state='confirmed'))
  );
$$;

create function private.may_upload_battle_photo(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select private.is_member()) and exists (
    select 1 from private.battle_photos p
    join public.match_results m on m.id=p.match_id
    join public.game_days g on g.id=m.event_id
    where p.asset_id = case when p_path ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jpg$'
      then left(p_path,-4)::uuid end
      and p.uploader=(select auth.uid()) and p.state='uploading'
      and m.is_path_to_glory and not g.cancelled
      and (select auth.uid()) in (m.player_a,m.player_b)
  );
$$;

revoke all on function private.battle_photo_path(uuid) from public, anon, authenticated;
revoke all on function private.may_download_battle_photo(text), private.may_upload_battle_photo(text) from public, anon;
grant execute on function private.may_download_battle_photo(text),private.may_upload_battle_photo(text) to authenticated;

create policy mgm_battle_photo_read on storage.objects for select to authenticated using (
  bucket_id='mgm-battle-photos' and (
    (storage.allow_only_operation('storage.object.get_authenticated') and private.may_download_battle_photo(name))
    or (storage.allow_any_operation(array['storage.object.delete','storage.object.delete_many'])
        and owner_id=(select auth.uid())::text)
  )
);
create policy mgm_battle_photo_upload on storage.objects for insert to authenticated with check (
  bucket_id='mgm-battle-photos' and storage.allow_only_operation('storage.object.upload') and private.may_upload_battle_photo(name)
);
create policy mgm_battle_photo_delete on storage.objects for delete to authenticated using (
  bucket_id='mgm-battle-photos' and owner_id=(select auth.uid())::text
    and storage.allow_any_operation(array['storage.object.delete','storage.object.delete_many'])
);

-- The detail endpoint returns the controls and image path only to members who
-- participated in the battle. No browser can write directly to the table.
create function public.get_battle_photo(p_match_id uuid)
returns table(revision uuid,state text,object_path text,mine boolean,army_a text,army_b text,
  points_a integer,points_b integer,location_id text,chronicle_state text)
language sql stable security definer set search_path = '' as $$
  select p.revision,p.state,private.battle_photo_path(p.asset_id),
    coalesce(p.uploader=(select auth.uid()),false),m.army_a,m.army_b,m.points_a,m.points_b,c.location_id,c.state
  from public.battle_chronicles c join public.match_results m on m.id=c.match_id
  join public.game_days g on g.id=m.event_id
  left join private.battle_photos p on p.match_id=c.match_id
  where c.match_id=p_match_id and (select private.is_member())
    and (select auth.uid()) in (m.player_a,m.player_b) and m.is_path_to_glory and not g.cancelled;
$$;

create function public.change_battle_photo(p_match_id uuid,p_action text,p_expected uuid)
returns table(revision uuid,state text,object_path text)
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  m public.match_results%rowtype;
  c public.battle_chronicles%rowtype;
  p private.battle_photos%rowtype;
  path text;
begin
  if actor is null or not coalesce(private.is_member(),false) then
    raise exception 'Serve un account socio approvato.' using errcode='42501';
  end if;
  -- Same lock order as V1; an edit to the report never races publication.
  select x.* into m from public.match_results x where x.id=p_match_id for update;
  if not found or actor not in (m.player_a,m.player_b) or not m.is_path_to_glory then
    raise exception 'Partita non disponibile.' using errcode='42501';
  end if;
  select x.* into c from public.battle_chronicles x where x.match_id=m.id for update;
  if not found or not exists(select 1 from public.game_days g where g.id=m.event_id and not g.cancelled) then
    raise exception 'Cronaca non disponibile.' using errcode='42501';
  end if;
  select x.* into p from private.battle_photos x where x.match_id=m.id for update;
  if p.revision is distinct from p_expected then
    raise exception 'Foto aggiornata: ricarica la pagina.' using errcode='CP001';
  end if;
  path := private.battle_photo_path(p.asset_id);
  if p_action='reserve' then
    if p.state is not null and p.state <> 'removed' then
      raise exception 'La cronaca ha già una foto.' using errcode='CP002';
    end if;
    if path is not null and exists(select 1 from storage.objects o where o.bucket_id='mgm-battle-photos' and o.name=path) then
      raise exception 'Completa la rimozione della foto precedente.' using errcode='CP002';
    end if;
    insert into private.battle_photos(match_id,uploader) values (m.id,actor)
    on conflict (match_id) do update set uploader=actor,asset_id=gen_random_uuid(),
      revision=gen_random_uuid(),state='uploading',updated_at=now()
    returning * into p;
  elsif p_action='submit' then
    if p.state is distinct from 'uploading' or p.uploader is distinct from actor then
      raise exception 'Caricamento non disponibile.' using errcode='42501';
    end if;
    if not exists(
      select 1 from storage.objects o where o.bucket_id='mgm-battle-photos' and o.name=path
       and o.owner_id=actor::text and o.metadata->>'mimetype'='image/jpeg'
       and case when o.metadata->>'size' ~ '^[0-9]{1,10}$' then (o.metadata->>'size')::bigint between 1 and 4194304 else false end
    ) then raise exception 'Carica un JPEG valido prima di inviarlo.' using errcode='CP002'; end if;
    update private.battle_photos x set state='pending',revision=gen_random_uuid(),updated_at=now()
      where x.match_id=m.id returning * into p;
  elsif p_action in ('confirm','decline') then
    if p.state is distinct from 'pending' or p.uploader=actor or p.uploader not in (m.player_a,m.player_b) then
      raise exception 'Deve rispondere l’altro giocatore.' using errcode='42501';
    end if;
    if not exists(select 1 from storage.objects o where o.bucket_id='mgm-battle-photos' and o.name=path) then
      raise exception 'Foto non disponibile.' using errcode='CP002';
    end if;
    update private.battle_photos x set state=case when p_action='confirm' then 'confirmed' else 'declined' end,
      revision=gen_random_uuid(),updated_at=now() where x.match_id=m.id returning * into p;
  elsif p_action='remove' then
    if p.uploader is distinct from actor then
      raise exception 'Solo chi ha caricato la foto può rimuoverla.' using errcode='42501';
    end if;
    if p.state <> 'removed' then
      update private.battle_photos x set state='removed',revision=gen_random_uuid(),updated_at=now()
        where x.match_id=m.id returning * into p;
    end if;
  else
    raise exception 'Azione non valida.' using errcode='CP002';
  end if;
  return query select p.revision,p.state,private.battle_photo_path(p.asset_id);
end;
$$;

create function public.battle_photo_inbox()
returns table(match_id uuid,location_id text,army_a text,army_b text)
language sql stable security definer set search_path = '' as $$
  select p.match_id,c.location_id,m.army_a,m.army_b
  from private.battle_photos p join public.battle_chronicles c on c.match_id=p.match_id
  join public.match_results m on m.id=c.match_id join public.game_days g on g.id=m.event_id
  where (select private.is_member()) and p.state='pending' and p.uploader<>(select auth.uid())
    and (select auth.uid()) in (m.player_a,m.player_b) and m.is_path_to_glory and not g.cancelled
  order by p.updated_at desc,p.match_id;
$$;

-- Leave the V1 feed in place for old clients.
create function public.club_chronicle_photo_feed(p_location_id text default null,p_mine boolean default false)
returns table(location_id text,recap text,army_a text,army_b text,points_a integer,points_b integer,outcome text,
  venue text,played_at timestamptz,photo_path text)
language sql stable security definer set search_path = '' as $$
  select c.location_id,c.recap,m.army_a,m.army_b,m.points_a,m.points_b,
    case when m.winner is null then 'draw' when m.winner=m.player_a then 'a' else 'b' end,
    g.venue::text,g.starts_at,private.battle_photo_path(p.asset_id)
  from public.battle_chronicles c join public.match_results m on m.id=c.match_id
  join public.game_days g on g.id=m.event_id left join private.battle_photos p on p.match_id=c.match_id and p.state='confirmed'
  where (select private.is_member()) and c.state='confirmed' and m.is_path_to_glory and not g.cancelled
    and (p_location_id is null or c.location_id=p_location_id)
    and (not coalesce(p_mine,false) or (select auth.uid()) in (m.player_a,m.player_b))
  order by g.starts_at desc,c.match_id desc;
$$;

revoke all on function public.get_battle_photo(uuid),public.change_battle_photo(uuid,text,uuid),public.battle_photo_inbox(),
  public.club_chronicle_photo_feed(text,boolean) from public, anon;
grant execute on function public.get_battle_photo(uuid),public.change_battle_photo(uuid,text,uuid),public.battle_photo_inbox(),
  public.club_chronicle_photo_feed(text,boolean) to authenticated;
