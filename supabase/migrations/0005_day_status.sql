-- =============================================================================
-- Day status: for each date in a range, who checked in.
--   'both'    = we both have a check-in that date ("together", derived, never marked)
--   'me'      = only the caller
--   'partner' = only the other person
--   'none'    = nobody
-- "me" is whoever calls it (auth.uid()), so the same function works for both of us.
-- Run in Supabase → SQL Editor after 0004. Safe to re-run.
-- =============================================================================

create or replace function public.day_status(p_from date, p_to date)
returns table (
  day        date,
  me         boolean,
  partner    boolean,
  status     text
)
language plpgsql
stable
security invoker   -- runs as the caller, so the checkins RLS still applies
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_to < p_from then
    raise exception 'p_to must be on or after p_from' using errcode = '22023';
  end if;
  if p_to - p_from > 400 then
    raise exception 'Range too large (max 400 days)' using errcode = '22023';
  end if;

  return query
  with days as (
    select d::date as day
    from generate_series(p_from, p_to, interval '1 day') as d
  ),
  flags as (
    select
      days.day,
      exists (select 1 from public.checkins c
              where c.checkin_date = days.day and c.user_id = auth.uid())  as me,
      exists (select 1 from public.checkins c
              where c.checkin_date = days.day and c.user_id <> auth.uid()) as partner
    from days
  )
  select
    flags.day,
    flags.me,
    flags.partner,
    case
      when flags.me and flags.partner then 'both'
      when flags.me                   then 'me'
      when flags.partner              then 'partner'
      else                                 'none'
    end
  from flags
  order by flags.day;
end;
$$;

revoke all on function public.day_status(date, date) from public, anon;
grant execute on function public.day_status(date, date) to authenticated;
