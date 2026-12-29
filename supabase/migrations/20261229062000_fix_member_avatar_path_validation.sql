-- Correct avatar filename validation without fragile backslash escaping.
create or replace function public.qss_set_member_avatar(p_avatar_path text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_avatar_path is not null and
     p_avatar_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]+[.](jpg|jpeg|png|webp)$') then
    raise exception 'Invalid avatar path';
  end if;

  update public.users
     set avatar_path = p_avatar_path
   where user_id = auth.uid()
     and is_active = true
     and lower(coalesce(status, '')) = 'approved';

  if not found then
    raise exception 'Approved member profile not found';
  end if;
end;
$function$;
