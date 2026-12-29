-- Restore the database RPC dependencies used by the member-phone-login Edge Function.
-- The existing private.qss_login_attempts table stores phone_hash and attempted_at.
create index if not exists qss_login_attempts_phone_time_idx
  on private.qss_login_attempts(phone_hash, attempted_at desc);
revoke all on private.qss_login_attempts from public, anon, authenticated, service_role;

create or replace function public.qss_login_guard(p_phone text, p_event text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, private
as $$
declare
  v_key text;
  v_lock bigint;
  v_count integer;
  v_oldest timestamptz;
  v_retry integer;
begin
  if p_event not in ('check','fail','success') then
    raise exception 'Invalid login guard event';
  end if;
  v_key := md5(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g'));
  v_lock := hashtextextended(v_key, 7919);
  perform pg_advisory_xact_lock(v_lock);
  if p_event = 'success' then
    delete from private.qss_login_attempts where phone_hash = v_key;
    return jsonb_build_object('allowed',true,'retry_after_seconds',0);
  end if;
  delete from private.qss_login_attempts where attempted_at < now() - interval '24 hours';
  if p_event = 'fail' then
    insert into private.qss_login_attempts(phone_hash,attempted_at) values(v_key,now());
  end if;
  select count(*), min(attempted_at)
    into v_count, v_oldest
    from private.qss_login_attempts
   where phone_hash = v_key and attempted_at >= now() - interval '15 minutes';
  if v_count >= 5 then
    v_retry := greatest(1, ceil(extract(epoch from (v_oldest + interval '15 minutes' - now())))::integer);
    return jsonb_build_object('allowed',false,'retry_after_seconds',v_retry);
  end if;
  return jsonb_build_object('allowed',true,'retry_after_seconds',0);
end;
$$;

create or replace function public.qss_lookup_member_login(p_phone text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_email text;
  v_count integer;
begin
  with normalized as (
    select u.user_id, au.email,
      case
        when left(regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g'),3) = '880'
          then '0' || substr(regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g'),4)
        when length(regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g')) = 10
          and left(regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g'),1) = '1'
          then '0' || regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g')
        else regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g')
      end as phone
    from public.users u
    join auth.users au on au.id = u.user_id
    where u.is_active is true
      and lower(coalesce(u.status,'')) = 'approved'
      and au.email is not null
  ), matches as (
    select distinct email from normalized
    where phone = regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')
  )
  select count(*), min(email) into v_count, v_email from matches;
  if v_count <> 1 then return null; end if;
  return v_email;
end;
$$;

revoke all on function public.qss_login_guard(text,text) from public, anon, authenticated;
revoke all on function public.qss_lookup_member_login(text) from public, anon, authenticated;
grant execute on function public.qss_login_guard(text,text) to service_role;
grant execute on function public.qss_lookup_member_login(text) to service_role;
notify pgrst, 'reload schema';
