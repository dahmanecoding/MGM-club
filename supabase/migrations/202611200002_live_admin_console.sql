-- Backend operations used by the authenticated MGM admin console.

grant update (status) on public.requests to authenticated;

create or replace function public.submit_club_request(
  p_name text,
  p_email text,
  p_kind text,
  p_hero text,
  p_venue text,
  p_message text,
  p_privacy_consent boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_request_id uuid;
  clean_email text := lower(btrim(p_email));
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'Inserisci un nome valido.';
  end if;
  if clean_email is null or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(clean_email) >= 255 then
    raise exception 'Inserisci un indirizzo email valido.';
  end if;
  if p_kind is null or p_kind not in ('trial', 'membership') then
    raise exception 'Tipo di richiesta non valido.';
  end if;
  if p_hero is null or p_hero not in ('Tiratore', 'Stratega', 'Campione', 'Guardiano', 'Da scegliere') then
    raise exception 'Profilo di gioco non valido.';
  end if;
  if p_venue is null or p_venue not in ('Cappuccini', 'Franchi', 'Nessuna preferenza') then
    raise exception 'Sede non valida.';
  end if;
  if char_length(coalesce(p_message, '')) > 2000 then
    raise exception 'Il messaggio supera il limite consentito.';
  end if;
  if coalesce(p_privacy_consent, false) is not true then
    raise exception 'Devi accettare le informazioni sul trattamento dei dati.';
  end if;
  if exists (
    select 1 from public.requests r
    where lower(r.email) = clean_email and r.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'Hai già inviato una richiesta di recente. Riprova tra qualche minuto.';
  end if;

  insert into public.requests (name, email, kind, hero, venue, message)
  values (btrim(p_name), clean_email, p_kind, p_hero, p_venue, coalesce(p_message, ''))
  returning id into created_request_id;
  return created_request_id;
end;
$$;

revoke all on function public.submit_club_request(text, text, text, text, text, text, boolean) from public;
grant execute on function public.submit_club_request(text, text, text, text, text, text, boolean) to anon, authenticated;

create or replace function public.admin_list_members()
returns table (
  user_id uuid,
  email text,
  display_name text,
  decorative_role text,
  approved boolean,
  created_at timestamptz,
  staff_role text,
  manage_requests boolean,
  manage_events boolean,
  manage_members boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can('members') then
    raise exception 'Non hai i permessi per gestire i soci.' using errcode = '42501';
  end if;

  return query
    select p.id, u.email::text, p.display_name, p.decorative_role, p.approved, p.created_at,
           s.role, coalesce(s.manage_requests, false), coalesce(s.manage_events, false), coalesce(s.manage_members, false)
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.staff s on s.user_id = p.id
    order by p.created_at desc;
end;
$$;

create or replace function public.admin_set_member_approval(target_user_id uuid, is_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can('members') then
    raise exception 'Non hai i permessi per approvare i soci.' using errcode = '42501';
  end if;
  update public.profiles set approved = is_approved where id = target_user_id;
  if not found then raise exception 'Profilo non trovato.'; end if;
end;
$$;

create or replace function public.admin_set_staff_access(
  target_user_id uuid,
  target_role text,
  can_manage_requests boolean,
  can_manage_events boolean,
  can_manage_members boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can('admin') then
    raise exception 'Solo un amministratore può modificare i permessi dello staff.' using errcode = '42501';
  end if;
  if target_role is not null and target_role not in ('admin', 'subadmin') then
    raise exception 'Ruolo staff non valido.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then
    raise exception 'Profilo non trovato.';
  end if;
  if target_role is distinct from 'admin'
     and exists (select 1 from public.staff s where s.user_id = target_user_id and s.role = 'admin')
     and (select count(*) from public.staff s where s.role = 'admin') <= 1 then
    raise exception 'Non puoi rimuovere l’unico amministratore.';
  end if;

  if target_role is null then
    delete from public.staff where user_id = target_user_id;
  else
    insert into public.staff (user_id, role, manage_requests, manage_events, manage_members)
    values (
      target_user_id,
      target_role,
      target_role = 'admin' or coalesce(can_manage_requests, false),
      target_role = 'admin' or coalesce(can_manage_events, false),
      target_role = 'admin' or coalesce(can_manage_members, false)
    )
    on conflict (user_id) do update set
      role = excluded.role,
      manage_requests = excluded.manage_requests,
      manage_events = excluded.manage_events,
      manage_members = excluded.manage_members;
  end if;
end;
$$;

revoke all on function public.admin_list_members() from public;
revoke all on function public.admin_set_member_approval(uuid, boolean) from public;
revoke all on function public.admin_set_staff_access(uuid, text, boolean, boolean, boolean) from public;
grant execute on function public.admin_list_members() to authenticated;
grant execute on function public.admin_set_member_approval(uuid, boolean) to authenticated;
grant execute on function public.admin_set_staff_access(uuid, text, boolean, boolean, boolean) to authenticated;
