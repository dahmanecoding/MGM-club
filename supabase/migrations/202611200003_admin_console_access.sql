-- Keep admin-only SECURITY DEFINER RPCs unavailable to anonymous clients.
revoke all on function public.admin_list_members() from public, anon;
revoke all on function public.admin_set_member_approval(uuid, boolean) from public, anon;
revoke all on function public.admin_set_staff_access(uuid, text, boolean, boolean, boolean) from public, anon;

grant execute on function public.admin_list_members() to authenticated;
grant execute on function public.admin_set_member_approval(uuid, boolean) to authenticated;
grant execute on function public.admin_set_staff_access(uuid, text, boolean, boolean, boolean) to authenticated;
