create table if not exists public.member_armies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  faction text not null check (faction = any (array[
    'Cities of Sigmar','Daughters of Khaine','Idoneth Deepkin','Kharadron Overlords','Khazalite Holds','Lumineth Realm-lords','Seraphon','Stormcast Eternals','Sylvaneth',
    'Blades of Khorne','Disciples of Tzeentch','Hedonites of Slaanesh','Helsmiths of Hashut','Maggotkin of Nurgle','Skaven','Slaves to Darkness',
    'Flesh-eater Courts','Nighthaunt','Ossiarch Bonereapers','Soulblight Gravelords',
    'Gloomspite Gitz','Ironjawz','Kruleboyz','Ogor Mawtribes','Sons of Behemat'
  ])),
  army_name text not null check (char_length(army_name) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.member_armies enable row level security;
revoke all on public.member_armies from anon;
grant select, insert, update, delete on public.member_armies to authenticated;

create policy member_armies_read_own on public.member_armies
  for select to authenticated using ((select auth.uid()) = user_id);
create policy member_armies_add_own on public.member_armies
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy member_armies_edit_own on public.member_armies
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy member_armies_remove_own on public.member_armies
  for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.game_days add column if not exists army text;
alter table public.game_days drop constraint if exists game_days_army_check;
alter table public.game_days add constraint game_days_army_check check (army is null or army = any (array[
  'Cities of Sigmar','Daughters of Khaine','Idoneth Deepkin','Kharadron Overlords','Khazalite Holds','Lumineth Realm-lords','Seraphon','Stormcast Eternals','Sylvaneth',
  'Blades of Khorne','Disciples of Tzeentch','Hedonites of Slaanesh','Helsmiths of Hashut','Maggotkin of Nurgle','Skaven','Slaves to Darkness',
  'Flesh-eater Courts','Nighthaunt','Ossiarch Bonereapers','Soulblight Gravelords',
  'Gloomspite Gitz','Ironjawz','Kruleboyz','Ogor Mawtribes','Sons of Behemat'
]));

-- Let members edit their own display settings without granting self-approval.
revoke update on public.profiles from authenticated;
grant update (display_name, decorative_role) on public.profiles to authenticated;
