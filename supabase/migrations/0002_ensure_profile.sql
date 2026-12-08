-- =============================================================================
-- Self-healing profiles.
-- If the on_auth_user_created trigger didn't create a profiles row (trigger
-- missing, user created before 0001 ran, row deleted...), the signed-in user
-- can create their own row by calling this function. It only works for an
-- allow-listed email. Safe to re-run.
-- Run in Supabase → SQL Editor after 0001.
-- =============================================================================

create or replace function public.ensure_my_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_pw    boolean;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select lower(u.email),
         (u.encrypted_password is not null and u.encrypted_password <> '')
    into v_email, v_pw
  from auth.users u
  where u.id = v_uid;

  if v_email is null then
    raise exception 'No auth user for %', v_uid using errcode = '42501';
  end if;

  if not public.is_email_allowed(v_email) then
    raise exception 'NOT_ALLOWED: % is not on the allow-list', v_email
      using errcode = '42501';
  end if;

  insert into public.profiles (id, email, display_name, password_set)
  values (v_uid, v_email, initcap(split_part(v_email, '@', 1)), v_pw)
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;

-- Re-create the signup trigger in case it was never installed.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill any users who are already missing a profile.
insert into public.profiles (id, email, display_name, password_set)
select u.id,
       lower(u.email),
       initcap(split_part(u.email, '@', 1)),
       (u.encrypted_password is not null and u.encrypted_password <> '')
from auth.users u
on conflict (id) do nothing;
