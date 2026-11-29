-- Project default privileges grant anon direct execute on new functions.
revoke all on function public.claim_glory_location(text,uuid) from anon;
