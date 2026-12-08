-- =============================================================================
-- Profile settings: avatar color, weekly goal, timezone.
-- Run in Supabase → SQL Editor after 0002. Safe to re-run.
-- =============================================================================

alter table public.profiles
  add column if not exists avatar_color text,
  add column if not exists weekly_goal  int  not null default 5,
  add column if not exists timezone     text not null default 'America/Chicago';

-- Constraints (dropped first so the file can be re-run).
alter table public.profiles drop constraint if exists profiles_weekly_goal_range;
alter table public.profiles add constraint profiles_weekly_goal_range
  check (weekly_goal between 1 and 7);

alter table public.profiles drop constraint if exists profiles_avatar_color_hex;
alter table public.profiles add constraint profiles_avatar_color_hex
  check (avatar_color ~ '^#[0-9a-fA-F]{6}$');

alter table public.profiles drop constraint if exists profiles_display_name_len;
alter table public.profiles add constraint profiles_display_name_len
  check (char_length(trim(display_name)) between 1 and 40);

-- -----------------------------------------------------------------------------
-- Validation + defaults trigger.
-- * timezone must be a real IANA name ("America/Chicago"). A CHECK constraint
--   can't look up pg_timezone_names, so a trigger does it.
-- * avatar_color: if none is given, the first person gets green and the second
--   gets pink, so the two of us are told apart on charts without setup.
-- -----------------------------------------------------------------------------
create or replace function public.profiles_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown timezone: %', new.timezone using errcode = '22023';
  end if;

  if new.avatar_color is null then
    new.avatar_color := case
      when exists (select 1 from public.profiles
                   where id <> new.id and avatar_color = '#4ade80')
      then '#f472b6'
      else '#4ade80'
    end;
  end if;

  new.display_name := trim(new.display_name);
  return new;
end;
$$;

drop trigger if exists profiles_validate on public.profiles;
create trigger profiles_validate
  before insert or update on public.profiles
  for each row execute function public.profiles_validate();

-- Backfill colors for existing rows: oldest account green, the other pink.
update public.profiles p
set avatar_color = case when r.rn = 1 then '#4ade80' else '#f472b6' end
from (select id, row_number() over (order by created_at) as rn from public.profiles) r
where p.id = r.id and p.avatar_color is null;

alter table public.profiles alter column avatar_color set not null;

-- Let each user edit these on their own row (the "edit own profile" RLS policy
-- from 0001 already limits updates to id = auth.uid()).
grant update (display_name, avatar_color, weekly_goal, timezone)
  on public.profiles to authenticated;
