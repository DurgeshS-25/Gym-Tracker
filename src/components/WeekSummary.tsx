import type { Profile } from '../lib/database.types'
import { addDays, dateRange, formatDate, startOfWeek, type ISODate } from '../lib/dates'
import { countInWeek, type DateSet } from '../lib/stats'

// "This week" card: for each of us, X / weekly_goal plus Mon–Sun dots.
// Each person is measured against their OWN weekly goal.

type Props = {
  today: ISODate
  me: Profile
  partner: Profile | null
  meDates: DateSet
  partnerDates: DateSet
}

export default function WeekSummary({ today, me, partner, meDates, partnerDates }: Props) {
  const weekStart = startOfWeek(today)
  const days = dateRange(weekStart, addDays(weekStart, 6))

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">This week</h2>

      {/* Weekday initials, aligned with the dots below */}
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-x-3">
        <span />
        <div className="grid grid-cols-7 gap-1.5 text-center text-[0.65rem] text-muted">
          {days.map((d) => (
            <span key={d} className={d === today ? 'font-bold text-text' : ''}>
              {formatDate(d, { weekday: 'narrow' })}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-1 flex flex-col gap-3">
        <PersonRow label="You" profile={me} dates={meDates} days={days} today={today} weekStart={weekStart} />
        {partner && (
          <PersonRow
            label={partner.display_name}
            profile={partner}
            dates={partnerDates}
            days={days}
            today={today}
            weekStart={weekStart}
          />
        )}
      </div>
    </section>
  )
}

function PersonRow(props: {
  label: string
  profile: Profile
  dates: DateSet
  days: ISODate[]
  today: ISODate
  weekStart: ISODate
}) {
  const { label, profile, dates, days, today, weekStart } = props
  const count = countInWeek(dates, weekStart)
  const goal = profile.weekly_goal
  const hit = count >= goal

  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{label}</p>
        <p className={`text-sm tabular-nums ${hit ? 'font-semibold text-accent' : 'text-muted'}`}>
          {count} / {goal}
          {hit && ' · goal hit 🎉'}
        </p>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const went = dates.has(d)
          const future = d > today
          return (
            <span
              key={d}
              title={`${formatDate(d, { weekday: 'long' })}${went ? ': checked in' : ''}`}
              className={`size-6 rounded-full border-2 ${d === today ? 'ring-2 ring-text/60 ring-offset-2 ring-offset-card' : ''} ${
                future ? 'border-border/50' : 'border-border'
              }`}
              style={went ? { backgroundColor: profile.avatar_color, borderColor: profile.avatar_color } : undefined}
            />
          )
        })}
      </div>
    </div>
  )
}
