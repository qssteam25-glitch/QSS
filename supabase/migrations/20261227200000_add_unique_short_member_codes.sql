-- Assign each approved QSS member a permanent, unique 10-digit numeric display code.
-- Existing UUIDs and the existing permanent member ID (users.code) remain unchanged.

alter table public.users add column if not exists member_code text;

create sequence if not exists private.qss_short_member_code_seq
  as bigint minvalue 1000000000 maxvalue 9999999999
  start with 1000000000 increment by 1 no cycle;

do $$
declare
  r record;
  v bigint;
begin
  for r in
    select user_id
    from public.users
    where code is not null and member_code is null
    order by approved_at nulls last, created_date nulls last, user_id
  loop
    v := nextval('private.qss_short_member_code_seq'::regclass);
    update public.users
       set member_code = lpad(v::text, 10, '0')
     where user_id = r.user_id;
  end loop;
end;
$$;

create unique index if not exists users_member_code_unique
  on public.users(member_code)
  where member_code is not null;

create or replace function private.assign_qss_short_member_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_serial bigint;
begin
  if tg_op = 'UPDATE' and old.member_code is not null then
    if new.member_code is distinct from old.member_code then
      raise exception 'QSS short member code is permanent and cannot be changed';
    end if;
  elsif new.member_code is not null then
    raise exception 'QSS short member code is generated automatically after approval';
  end if;

  if new.status = 'approved' and new.is_active is true and new.member_code is null then
    v_serial := pg_catalog.nextval('private.qss_short_member_code_seq'::regclass);
    if v_serial > 9999999999 then
      raise exception 'QSS short member code serial limit reached';
    end if;
    new.member_code := pg_catalog.lpad(v_serial::text, 10, '0');
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_assign_qss_short_member_code on public.users;
create trigger trg_assign_qss_short_member_code
before insert or update of status, is_active, member_code
on public.users
for each row execute function private.assign_qss_short_member_code();
