import { useMemo } from 'react'
import CheckInFlow from '../components/CheckInFlow'
import PartnerStatus from '../components/PartnerStatus'
import TodayWorkoutCard from '../components/TodayWorkoutCard'
import WeekSummary from '../components/WeekSummary'
import { ErrorBox, Loading } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useMembers } from '../hooks/useMembers'
import { useToday } from '../hooks/useToday'
import { fetchCheckins } from '../lib/checkins'
import { confetti } from '../lib/confetti'
import type { Checkin } from '../lib/database.types'
import { addDays, startOfWeek } from '../lib/dates'
import { countInWeek, toDateSets } from '../lib/stats'

// Today screen: partner status, check-in button, today's workout, this week.

export default function HomePage() {
  const { me, partner, loading: membersLoading, error: membersError, reload: reloadMembers } = useMembers()
  const today = useToday(me.timezone)

  // Need this week (for the summary) and yesterday (for "forgot yesterday?"),
  // which is last week on Mondays.
  const weekStart = startOfWeek(today)
  const yesterday = addDays(today, -1)
  const from = yesterday < weekStart ? yesterday : weekStart
  const checkins = useAsync(() => fetchCheckins(from, today), [from, today])

  const { me: myDates, partner: partnerDates } = useMemo(
    () => toDateSets(checkins.data ?? [], me.id),
    [checkins.data, me.id],
  )

  function onSaved(c: Checkin) {
    checkins.setData((prev) => [c, ...(prev ?? [])])
    // Celebrate the check-in that reaches this week's goal (not every one after it).
    if (c.checkin_date >= weekStart) {
      const after = new Set(myDates).add(c.checkin_date)
      if (countInWeek(after, weekStart) === me.weekly_goal) confetti()
    }
  }

  const error = membersError ?? checkins.error
  const loading = membersLoading || (checkins.loading && !checkins.data)

  return (
    <main className="page">
      <h1>Hi, {me.display_name}</h1>

      {error ? (
        <ErrorBox
          message={error}
          onRetry={() => {
            reloadMembers()
            checkins.reload()
          }}
        />
      ) : loading ? (
        <Loading />
      ) : (
        <>
          <PartnerStatus partner={partner} meToday={myDates.has(today)} partnerToday={partnerDates.has(today)} />
          <CheckInFlow
            userId={me.id}
            today={today}
            checkedInToday={myDates.has(today)}
            checkedInYesterday={myDates.has(yesterday)}
            onSaved={onSaved}
          />
          <TodayWorkoutCard date={today} />
          <WeekSummary today={today} me={me} partner={partner} meDates={myDates} partnerDates={partnerDates} />
        </>
      )}
    </main>
  )
}
