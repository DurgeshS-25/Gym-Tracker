// Date helpers. Every date in the app is a plain 'YYYY-MM-DD' string (an ISO
// date): the same format as checkins.checkin_date in Postgres.
//
// Why strings and not Date objects: a JS Date is a moment in time, and turning
// it into a calendar day depends on the device's timezone. '2026-12-07' is just
// a day, so it sorts, compares and works as a map key with no timezone surprises.
// For arithmetic we parse it as midnight UTC and only ever read UTC fields, so
// daylight-saving changes can't shift a day.

export type ISODate = string // 'YYYY-MM-DD'
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

const DAY_MS = 24 * 60 * 60 * 1000

function toUTC(d: ISODate): Date {
  return new Date(`${d}T00:00:00Z`)
}

function fromUTC(date: Date): ISODate {
  return date.toISOString().slice(0, 10)
}

/**
 * Today's date in a timezone, e.g. todayIn('America/Chicago').
 * At 11pm in Chicago it's already tomorrow in UTC; this still returns today,
 * which is the same thing the database's check-in rule computes.
 */
export function todayIn(timeZone: string, now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromUTC(new Date(toUTC(d).getTime() + n * DAY_MS))
}

/** Whole days from a to b (b - a). diffDays('2026-12-01', '2026-12-08') === 7 */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / DAY_MS)
}

/** Every date from `from` to `to`, inclusive. */
export function dateRange(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

export function weekdayOf(d: ISODate): Weekday {
  // getUTCDay: 0 = Sunday ... 6 = Saturday. Shift so Monday is index 0.
  return WEEKDAYS[(toUTC(d).getUTCDay() + 6) % 7]
}

/** Monday of the week containing d. Weeks run Mon–Sun, matching the workout plan. */
export function startOfWeek(d: ISODate): ISODate {
  return addDays(d, -WEEKDAYS.indexOf(weekdayOf(d)))
}

export function startOfMonth(d: ISODate): ISODate {
  return `${d.slice(0, 7)}-01`
}

export function endOfMonth(d: ISODate): ISODate {
  const [y, m] = d.split('-').map(Number)
  // Day 0 of next month = last day of this month.
  return fromUTC(new Date(Date.UTC(y, m, 0)))
}

export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m] = d.split('-').map(Number)
  return fromUTC(new Date(Date.UTC(y, m - 1 + n, 1)))
}

/** Display a date, e.g. formatDate('2026-12-07', { weekday: 'short', day: 'numeric' }). */
export function formatDate(d: ISODate, options: Intl.DateTimeFormatOptions): string {
  return toUTC(d).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' })
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** All IANA timezone names the browser knows, for the Settings picker. */
export function listTimeZones(): string[] {
  return Intl.supportedValuesOf?.('timeZone') ?? ['America/Chicago']
}
