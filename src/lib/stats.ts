// Consistency math. Pure functions: dates in, numbers out. No Supabase, no React.
//
// Inputs are Sets of 'YYYY-MM-DD' dates on which a person checked in. Any day
// counts (rest days too); the plan doesn't matter here.
//
// Weeks run Monday–Sunday (see startOfWeek). The CURRENT week is still in
// progress, so the rules are:
//   * a current week that has already hit its goal counts as a hit;
//   * a current week that hasn't hit it yet is "pending": it neither counts
//     nor breaks a streak. You have until Sunday night.
//
// `since` = the first day the person could have used the app (their profile's
// created_at). Weeks before it are ignored, so a brand-new account isn't
// penalized for the months before it existed.

import type { Checkin } from './database.types'
import { addDays, dateRange, diffDays, startOfWeek, type ISODate } from './dates'

export type DateSet = Set<ISODate>

/** Split check-ins into my dates and my partner's dates. */
export function toDateSets(checkins: Checkin[], myId: string): { me: DateSet; partner: DateSet } {
  const me: DateSet = new Set()
  const partner: DateSet = new Set()
  for (const c of checkins) (c.user_id === myId ? me : partner).add(c.checkin_date)
  return { me, partner }
}

/** Check-ins in the Mon–Sun week starting at weekStart. */
export function countInWeek(dates: DateSet, weekStart: ISODate): number {
  let n = 0
  for (let i = 0; i < 7; i++) if (dates.has(addDays(weekStart, i))) n++
  return n
}

/** Week starts (Mondays) from the week of `since` to the week of `today`, oldest first. */
function weekStarts(since: ISODate, today: ISODate): ISODate[] {
  const out: ISODate[] = []
  for (let w = startOfWeek(since); w <= today; w = addDays(w, 7)) out.push(w)
  return out
}

/**
 * Generic "consecutive weeks where X happened" streak.
 *   current: hit weeks in a row ending now (current week included only if already hit)
 *   best:    longest run ever
 */
function weekStreak(
  isHit: (weekStart: ISODate) => boolean,
  today: ISODate,
  since: ISODate,
): { current: number; best: number } {
  const weeks = weekStarts(since, today)
  const thisWeek = startOfWeek(today)

  let best = 0
  let run = 0
  for (const w of weeks) {
    if (isHit(w)) {
      run++
      best = Math.max(best, run)
    } else if (w !== thisWeek) {
      run = 0 // a finished week that missed breaks the run
    }
    // a pending current week leaves `run` as is
  }
  return { current: run, best }
}

// ---- Weekly goal (the main metric) -----------------------------------------

/**
 * Weekly-goal streak: consecutive weeks with at least `goal` check-ins.
 * Example (goal 3): finished weeks of 3, 4, 1, 3 and this week 1 so far.
 *   best = 2 (the first two weeks); current = 1 (last week; this week is pending).
 *   Two more check-ins this week → this week hits → current = 2.
 * Note: uses today's goal for past weeks too, since we don't store goal history.
 */
export function weeklyGoalStreak(dates: DateSet, goal: number, today: ISODate, since: ISODate) {
  const thisWeekCount = countInWeek(dates, startOfWeek(today))
  return {
    ...weekStreak((w) => countInWeek(dates, w) >= goal, today, since),
    thisWeekCount,
    thisWeekHit: thisWeekCount >= goal,
  }
}

// ---- Daily streak (secondary) -----------------------------------------------

/**
 * Consecutive days with a check-in.
 *   current: run ending today, or ending yesterday if today isn't done yet
 *            (same "pending" idea: today isn't over).
 *   best:    longest run ever.
 * With rest days in the plan these stay short; that's why it's secondary.
 */
export function dailyStreak(dates: DateSet, today: ISODate): { current: number; best: number } {
  let current = 0
  let d = dates.has(today) ? today : addDays(today, -1)
  while (dates.has(d)) {
    current++
    d = addDays(d, -1)
  }

  let best = 0
  let run = 0
  let prev: ISODate | null = null
  for (const day of [...dates].sort()) {
    run = prev && diffDays(prev, day) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = day
  }
  return { current, best }
}

// ---- Consistency % -----------------------------------------------------------

/**
 * Consistency over the last `weeks` FINISHED weeks (current week excluded, since
 * it would drag the number down every Monday).
 *
 *   percent = Σ min(check-ins that week, goal)  ÷  (goal × weeks counted)
 *
 * Each week is capped at the goal, so 7 sessions one week can't hide 0 the next:
 * the number answers "how often did I hit my target?". Weeks before `since`
 * aren't counted. Returns null when no finished weeks exist yet.
 */
export function consistency(dates: DateSet, goal: number, today: ISODate, weeks: number, since: ISODate) {
  const lastFinished = addDays(startOfWeek(today), -7)
  const firstAllowed = startOfWeek(since)
  let attended = 0
  let counted = 0
  for (let i = 0; i < weeks; i++) {
    const w = addDays(lastFinished, -7 * i)
    if (w < firstAllowed) break
    attended += Math.min(countInWeek(dates, w), goal)
    counted++
  }
  if (counted === 0) return null
  const target = goal * counted
  return { percent: Math.round((attended / target) * 100), attended, target, weeksCounted: counted }
}

// ---- Together vs solo --------------------------------------------------------

/** Days in [from, to] we both went, only I went, only my partner went. */
export function togetherSplit(me: DateSet, partner: DateSet, from: ISODate, to: ISODate) {
  let together = 0
  let meSolo = 0
  let partnerSolo = 0
  for (const d of dateRange(from, to)) {
    const a = me.has(d)
    const b = partner.has(d)
    if (a && b) together++
    else if (a) meSolo++
    else if (b) partnerSolo++
  }
  return { together, meSolo, partnerSolo }
}

/**
 * Together streak: consecutive weeks with at least one day we BOTH checked in.
 * Weekly rather than daily because rest days would reset a daily one constantly.
 */
export function togetherWeekStreak(me: DateSet, partner: DateSet, today: ISODate, since: ISODate) {
  const together = new Set([...me].filter((d) => partner.has(d)))
  return weekStreak((w) => countInWeek(together, w) > 0, today, since)
}

// ---- Trends for charts -------------------------------------------------------

export type WeekPoint = {
  weekStart: ISODate
  me: number
  partner: number
  together: number
}

/** Per-week counts for the last `weeks` weeks (current week last, partial). */
export function weeklyTrend(me: DateSet, partner: DateSet, today: ISODate, weeks = 12): WeekPoint[] {
  const thisWeek = startOfWeek(today)
  const out: WeekPoint[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const w = addDays(thisWeek, -7 * i)
    const { together } = togetherSplit(me, partner, w, addDays(w, 6))
    out.push({ weekStart: w, me: countInWeek(me, w), partner: countInWeek(partner, w), together })
  }
  return out
}
