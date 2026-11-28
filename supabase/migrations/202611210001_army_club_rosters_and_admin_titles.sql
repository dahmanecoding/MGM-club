-- Roster reads retain the attendance and profile row policies of the caller.
create or replace function public.game_day_roster(event_ids uuid[])
returns table(event_id uuid, user_id uuid, display_name text)
language sql stable security invoker set search_path = ''
as $$
  select a.event_id, a.user_id, coalesce(p.display_name, 'Socio MGM')
  from public.attendance a left join public.profiles p on p.id = a.user_id
  where a.event_id = any(event_ids)
  order by a.event_id, a.created_at, a.user_id;
$$;
revoke all on function public.game_day_roster(uuid[]) from public, anon;
grant execute on function public.game_day_roster(uuid[]) to authenticated;

alter table public.profiles alter column decorative_role drop default,
  alter column decorative_role drop not null;
update public.profiles p set decorative_role = null where decorative_role is not null
and not exists (select 1 from public.staff s where s.user_id = p.id and s.role = 'admin');

create or replace function private.require_admin_title() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.decorative_role is not null and not exists
    (select 1 from public.staff where user_id = new.id and role = 'admin') then
    raise exception 'Il titolo è riservato agli amministratori.';
  end if;
  return new;
end;
$$;
create trigger require_admin_title before insert or update of decorative_role on public.profiles
for each row execute function private.require_admin_title();

create or replace function private.clear_former_admin_title() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and not exists (select 1 from public.staff where user_id = old.user_id and role = 'admin') then
    update public.profiles set decorative_role = null where id = old.user_id;
  end if;
  return null;
end;
$$;
create trigger clear_former_admin_title after update or delete on public.staff
for each row execute function private.clear_former_admin_title();
