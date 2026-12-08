-- =============================================================================
-- Check-ins: one per person per day, with a photo as proof.
-- Run in Supabase → SQL Editor after 0003. Safe to re-run.
-- =============================================================================

create table if not exists public.checkins (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
               references public.profiles (id) on delete cascade,
  -- The LOCAL date in the user's timezone (an 11pm workout counts for that day).
  checkin_date date not null,
  photo_path   text not null,
  note         text check (note is null or char_length(note) <= 280),
  created_at   timestamptz not null default now(),
  unique (user_id, checkin_date)
);

-- Range queries ("all check-ins this month") filter by date across both users.
create index if not exists checkins_date_idx on public.checkins (checkin_date);

-- -----------------------------------------------------------------------------
-- Anti-cheat, enforced in the database so it can't be skipped by calling the
-- API directly:
--   1. checkin_date must be today or yesterday in the user's own timezone.
--   2. photo_path must be exactly "{user_id}/{checkin_date}.jpg".
--   3. That photo must already be uploaded (no photo = no check-in).
-- The client uploads the photo first, then inserts the row.
-- -----------------------------------------------------------------------------
create or replace function public.checkins_before_insert()
returns trigger
language plpgsql
security definer          -- needs to read profiles + storage.objects regardless of RLS
set search_path = ''
as $$
declare
  v_tz    text;
  v_today date;
begin
  select timezone into v_tz from public.profiles where id = new.user_id;
  if v_tz is null then
    raise exception 'No profile for this user' using errcode = '42501';
  end if;

  v_today := (now() at time zone v_tz)::date;

  if new.checkin_date not in (v_today, v_today - 1) then
    raise exception 'CHECKIN_DATE: you can only check in for today (%) or yesterday', v_today
      using errcode = '22023';
  end if;

  if new.photo_path <> new.user_id::text || '/' || to_char(new.checkin_date, 'YYYY-MM-DD') || '.jpg' then
    raise exception 'CHECKIN_PHOTO: photo_path must be {user_id}/{date}.jpg'
      using errcode = '22023';
  end if;

  if not exists (
    select 1 from storage.objects
    where bucket_id = 'checkin-photos' and name = new.photo_path
  ) then
    raise exception 'CHECKIN_PHOTO: photo not uploaded yet'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists checkins_before_insert on public.checkins;
create trigger checkins_before_insert
  before insert on public.checkins
  for each row execute function public.checkins_before_insert();

-- -----------------------------------------------------------------------------
-- RLS: both of us read everything; each of us writes only our own rows.
-- -----------------------------------------------------------------------------
alter table public.checkins enable row level security;

drop policy if exists "members read checkins" on public.checkins;
create policy "members read checkins" on public.checkins
  for select to authenticated
  using (public.is_member());

drop policy if exists "insert own checkin" on public.checkins;
create policy "insert own checkin" on public.checkins
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "update own checkin" on public.checkins;
create policy "update own checkin" on public.checkins
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "delete own checkin" on public.checkins;
create policy "delete own checkin" on public.checkins
  for delete to authenticated
  using (user_id = auth.uid());

-- Column grants: only the note can be edited after the fact. Changing the date
-- or photo would be a way around the today/yesterday rule.
revoke all on public.checkins from anon, authenticated;
grant select, delete on public.checkins to authenticated;
grant insert (user_id, checkin_date, photo_path, note) on public.checkins to authenticated;
grant update (note) on public.checkins to authenticated;
