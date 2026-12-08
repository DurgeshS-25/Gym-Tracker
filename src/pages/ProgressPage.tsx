import { useMemo } from 'react'
import ProgressRing from '../components/ProgressRing'
import WeeklyBarChart from '../components/WeeklyBarChart'
import { Card, CardTitle, ErrorBox, Loading, PersonDot } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useMembers } from '../hooks/useMembers'
import { useToday } from '../hooks/useToday'
import { fetchCheckins } from '../lib/checkins'
import type { Profile } from '../lib/database.types'
import { addDays, startOfWeek } from '../lib/dates'
import { sinceFor, TOGETHER_COLOR } from '../lib/profiles'
import {
  consistency,
  dailyStreak,
  togetherSplit,
  togetherWeekStreak,
  toDateSets,
  weeklyGoalStreak,
  weeklyTrend,
  type DateSet,
} from '../lib/stats'

// Progress: the screen that answers "are we being consistent?".
// All numbers come from the pure functions in lib/stats.ts (see the comments
// there for exact definitions).

const TREND_WEEKS = 12

export default function ProgressPage() {
  const { me, partner, loading: membersLoading, error: membersError, reload: reloadMembers } = useMembers()
  const today = useToday(me.timezone)

  // Fetch from whichever is earlier: the first account's creation, or 12 weeks ago.
  const trendStart = addDays(startOfWeek(today), -7 * (TREND_WEEKS - 1))
  const sinces = [sinceFor(me), ...(partner ? [sinceFor(partner)] : [])]
  const from = [trendStart, ...sinces].sort()[0]
  const checkins = useAsync(() => fetchCheckins(from, today), [from, today])

  const sets = useMemo(() => toDateSets(checkins.data ?? [], me.id), [checkins.data, me.id])

  const error = membersError ?? checkins.error
  if (error) {
    return (
      <main className="page">
        <h1>Progress</h1>
        <ErrorBox message={error} onRetry={() => { reloadMembers(); checkins.reload() }} />
      </main>
    )
  }
  if (membersLoading || (checkins.loading && !checkins.data)) {
    return (
      <main className="page">
        <h1>Progress</h1>
        <Loading />
      </main>
    )
  }

  const people: { p: Profile; label: string; dates: DateSet }[] = [
    { p: me, label: 'You', dates: sets.me },
    ...(partner ? [{ p: partner, label: partner.display_name, dates: sets.partner }] : []),
  ]
  const stats = people.map(({ p, label, dates }) => {
    const since = sinceFor(p)
    return {
      p,
      label,
      weekly: weeklyGoalStreak(dates, p.weekly_goal, today, since),
      daily: dailyStreak(dates, today),
      c4: consistency(dates, p.weekly_goal, today, 4, since),
      c12: consistency(dates, p.weekly_goal, today, 12, since),
    }
  })

  const trend = weeklyTrend(sets.me, sets.partner, today, TREND_WEEKS)
  const split = togetherSplit(sets.me, sets.partner, trendStart, today)
  // Together only became possible once both accounts existed.
  const togetherSince = [...sinces].sort()[sinces.length - 1]
  const togetherStreak = togetherWeekStreak(sets.me, sets.partner, today, togetherSince)

  return (
    <main className="page">
      <h1>Progress</h1>

      {/* This week */}
      <Card>
        <CardTitle>This week</CardTitle>
        <div className="mt-4 flex justify-around gap-4">
          {stats.map((s) => (
            <ProgressRing key={s.p.id} count={s.weekly.thisWeekCount} goal={s.p.weekly_goal} color={s.p.avatar_color} label={s.label} />
          ))}
        </div>
      </Card>

      {/* Main metric */}
      <Card>
        <CardTitle>Weekly-goal streak</CardTitle>
        <p className="mt-1 text-xs text-muted">Weeks in a row hitting your goal. This week counts once you hit it.</p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {stats.map((s) => (
            <div key={s.p.id}>
              <p className="flex items-center gap-2 text-sm font-medium"><PersonDot color={s.p.avatar_color} />{s.label}</p>
              <p className="mt-1 text-4xl font-bold tabular-nums">
                {s.weekly.current}
                <span className="ml-1 text-base font-medium text-muted">{s.weekly.current === 1 ? 'week' : 'weeks'}</span>
              </p>
              <p className="text-xs text-muted">Best: {s.weekly.best}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Consistency */}
      <Card>
        <CardTitle>Consistency</CardTitle>
        <p className="mt-1 text-xs text-muted">Check-ins ÷ goal over finished weeks (each week capped at your goal).</p>
        <div className="mt-3 flex flex-col gap-3">
          {stats.map((s) => (
            <div key={s.p.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4">
              <p className="flex min-w-0 items-center gap-2 truncate text-sm font-medium"><PersonDot color={s.p.avatar_color} />{s.label}</p>
              <Percent label="4 wk" value={s.c4?.percent} />
              <Percent label="12 wk" value={s.c12?.percent} />
            </div>
          ))}
        </div>
      </Card>

      {/* Daily streaks (secondary) */}
      <Card>
        <CardTitle>Daily streak</CardTitle>
        <div className="mt-3 grid grid-cols-2 gap-4">
          {stats.map((s) => (
            <div key={s.p.id}>
              <p className="flex items-center gap-2 text-sm font-medium"><PersonDot color={s.p.avatar_color} />{s.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{s.daily.current} <span className="text-sm font-medium text-muted">days</span></p>
              <p className="text-xs text-muted">Best: {s.daily.best}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Together vs solo */}
      {partner && (
        <Card>
          <CardTitle>Together vs solo · last {TREND_WEEKS} weeks</CardTitle>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Tile color={TOGETHER_COLOR} value={split.together} label="Together" />
            <Tile color={me.avatar_color} value={split.meSolo} label="You solo" />
            <Tile color={partner.avatar_color} value={split.partnerSolo} label={`${partner.display_name} solo`} />
          </div>
          <p className="mt-3 text-sm">
            Together streak: <strong className="tabular-nums">{togetherStreak.current}</strong>{' '}
            {togetherStreak.current === 1 ? 'week' : 'weeks'} <span className="text-muted">(best {togetherStreak.best})</span>
          </p>
          <p className="text-xs text-muted">Weeks in a row with at least one day you both went.</p>
          <div className="mt-4">
            <WeeklyBarChart
              title="Together and solo days per week, last 12 weeks"
              mode="stacked"
              series={[
                { key: 'together', label: 'Together', color: TOGETHER_COLOR },
                { key: 'me', label: 'You solo', color: me.avatar_color },
                { key: 'partner', label: `${partner.display_name} solo`, color: partner.avatar_color },
              ]}
              rows={trend.map((t) => ({
                weekStart: t.weekStart,
                values: { together: t.together, me: t.me - t.together, partner: t.partner - t.together },
              }))}
            />
          </div>
        </Card>
      )}

      {/* Sessions per week trend */}
      <Card>
        <CardTitle>Sessions per week</CardTitle>
        <div className="mt-3">
          <WeeklyBarChart
            title="Sessions per week, last 12 weeks"
            mode="grouped"
            series={people.map(({ p, label }) => ({ key: p.id, label, color: p.avatar_color }))}
            rows={trend.map((t) => ({
              weekStart: t.weekStart,
              values: { [me.id]: t.me, ...(partner ? { [partner.id]: t.partner } : {}) },
            }))}
          />
        </div>
      </Card>
    </main>
  )
}

function Percent({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="text-right">
      <p className="text-xl font-bold tabular-nums">{value === undefined ? '–' : `${value}%`}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}

function Tile({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 flex items-center justify-center gap-1.5 truncate text-xs text-muted">
        <PersonDot color={color} size={8} />
        {label}
      </p>
    </div>
  )
}

