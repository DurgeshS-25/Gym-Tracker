-- =============================================================================
-- Deeper default avatar colors.
-- The 0003 defaults (#4ade80 green, #f472b6 pink) are too light to read as chart
-- colors on the dark background. These shades keep the same green/pink identity
-- and pass contrast + colorblind-separation checks on the #181b22 card surface
-- (together with violet #8b5cf6, used in the app for "together" days).
-- Run in Supabase → SQL Editor after 0006. Safe to re-run.
-- =============================================================================

update public.profiles set avatar_color = '#1fb257' where avatar_color = '#4ade80';
update public.profiles set avatar_color = '#ec4899' where avatar_color = '#f472b6';

-- Same trigger as 0003, with the new default colors.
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
                   where id <> new.id and avatar_color = '#1fb257')
      then '#ec4899'
      else '#1fb257'
    end;
  end if;

  new.display_name := trim(new.display_name);
  return new;
end;
$$;
