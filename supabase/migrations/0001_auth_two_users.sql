-- =============================================================================
-- Gym Tracker auth: only two people can ever have an account.
-- Run this in Supabase → SQL Editor (or `supabase db push`).
-- BEFORE RUNNING: replace the two emails in the INSERT below.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Allow-list
-- -----------------------------------------------------------------------------
create table if not exists public.allowed_emails (
  email text primary key check (email = lower(email))
);

-- RLS on with NO policies, so the API (anon/authenticated) can never read or
-- change this table. Only the security-definer functions below use it.
alter table public.allowed_emails enable row level security;

insert into public.allowed_emails (email) values
  ('xyz@gmail.com'),   -- TODO: replace
  ('lmnop@gmail.com')   -- TODO: replace
on conflict do nothing;

create or replace function public.is_email_allowed(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.allowed_emails where email = lower(trim(p_email))
  );
$$;
revoke all on function public.is_email_allowed(text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2a. Primary lock: "Before User Created" auth hook
--     Enable it in Dashboard → Authentication → Hooks → Before User Created
--     → Postgres function → public.hook_before_user_created
-- -----------------------------------------------------------------------------
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_email_allowed(event -> 'user' ->> 'email') then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'NOT_ALLOWED: This gym tracker is private. That email is not allowed to sign up.'
    )
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.is_email_allowed(text) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2b. Backup lock: trigger on auth.users.
--     Fires even if the hook is disabled or was never turned on, so the
--     allow-list is enforced no matter what. (With the hook on, a blocked
--     email never reaches this point.)
-- -----------------------------------------------------------------------------
create or replace function public.block_non_allowed_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_email_allowed(new.email) then
    raise exception 'NOT_ALLOWED: % is not allowed to sign up', new.email
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists block_non_allowed_signup on auth.users;
create trigger block_non_allowed_signup
  before insert on auth.users
  for each row execute function public.block_non_allowed_signup();

-- -----------------------------------------------------------------------------
-- 3. Profiles (auto-created for every new auth user)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  display_name  text not null,
  password_set  boolean not null default false,
  created_at    timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, password_set)
  values (
    new.id,
    lower(new.email),
    -- "first.person@gmail.com" -> "First.person"
    initcap(split_part(new.email, '@', 1)),
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- password_set is flipped server-side the moment a password is actually saved
-- (by supabase.auth.updateUser({ password })), so the client can't fake it.
create or replace function public.handle_password_set()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.encrypted_password is not null
     and new.encrypted_password <> ''
     and new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles set password_set = true where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_password_set on auth.users;
create trigger on_auth_user_password_set
  after update of encrypted_password on auth.users
  for each row execute function public.handle_password_set();

-- -----------------------------------------------------------------------------
-- 4. RLS: only users who have a profiles row get in.
-- -----------------------------------------------------------------------------
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;
grant execute on function public.is_member() to authenticated;

alter table public.profiles enable row level security;

-- Both of us can see both profiles (handy for showing each other's names).
drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles
  for select to authenticated
  using (public.is_member());

-- You can only edit your own row, and only display_name (see column grant).
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- For every future table (workouts, sets, ...), use the same gate, e.g.:
--   create policy "members only" on public.workouts
--     for all to authenticated
--     using (public.is_member()) with check (public.is_member());

-- -----------------------------------------------------------------------------
-- 5. Backfill: profiles for any auth users created before this script ran.
--    Safe to re-run.
-- -----------------------------------------------------------------------------
insert into public.profiles (id, email, display_name, password_set)
select u.id,
       lower(u.email),
       initcap(split_part(u.email, '@', 1)),
       (u.encrypted_password is not null and u.encrypted_password <> '')
from auth.users u
on conflict (id) do nothing;
