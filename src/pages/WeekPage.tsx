import PlanSummary from '../components/PlanSummary'
import { PLAN_WEEK } from '../data/workoutPlan'
import { useMe } from '../hooks/useMembers'
import { useToday } from '../hooks/useToday'
import { weekdayOf } from '../lib/dates'

// The 7-day plan, Monday → Sunday, with today highlighted.
// Static data from src/data/workoutPlan.ts, so no loading/error states needed.

const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }

export default function WeekPage() {
  const me = useMe()
  const todayWeekday = weekdayOf(useToday(me.timezone))

  return (
    <main className="page">
      <h1>Weekly plan</h1>
      <p className="muted -mt-2 text-sm">A guide. Any check-in counts, rest days included.</p>

      {PLAN_WEEK.map((day) => {
        const isToday = day.weekday === todayWeekday
        return (
          <section
            key={day.weekday}
            aria-current={isToday ? 'date' : undefined}
            className={`rounded-2xl border bg-card p-5 ${isToday ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-border'}`}
          >
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <div>
                <p className={`text-sm ${isToday ? 'font-semibold text-accent' : 'text-muted'}`}>
                  {DAY_NAMES[day.weekday]}
                  {isToday && ' · Today'}
                </p>
                <h2 className="text-lg font-semibold">{day.type === 'rest' ? 'Rest 😌' : day.title}</h2>
              </div>
            </div>
            <PlanSummary day={day} />
          </section>
        )
      })}
    </main>
  )
}
