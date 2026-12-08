import { useCallback, useMemo, useState } from 'react'
import DayDetail from '../components/DayDetail'
import { Card, ErrorBox, Loading, PersonDot } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useMembers } from '../hooks/useMembers'
import { useToday } from '../hooks/useToday'
import { fetchCheckins, fetchDayStatus } from '../lib/checkins'
import type { DayStatus } from '../lib/database.types'
import { addMonths, endOfMonth, formatDate, startOfMonth, WEEKDAYS, weekdayOf, type ISODate } from '../lib/dates'
import { TOGETHER_COLOR } from '../lib/profiles'

// Month view. Each day is colored by who checked in (from the day_status SQL
// function): me only / partner only / together / nobody. Tap a day for details.

export default function CalendarPage() {
  const { me, partner, error: membersError, reload: reloadMembers } = useMembers()
  const today = useToday(me.timezone)
  const [month, setMonth] = useState(() => startOfMonth(today))
  const [selected, setSelected] = useState<ISODate | null>(null)
  const closeDetail = useCallback(() => setSelected(null), [])

  const monthEnd = endOfMonth(month)
  const data = useAsync(
    () => Promise.all([fetchDayStatus(month, monthEnd), fetchCheckins(month, monthEnd)]),
    [month, monthEnd],
  )
  const [statuses, checkins] = data.data ?? [[], []]

  const counts = useMemo(() => {
    const c = { both: 0, me: 0, partner: 0 }
    for (const s of statuses) if (s.status !== 'none' && s.day <= today) c[s.status]++
    return c
  }, [statuses, today])

  const leadingBlanks = WEEKDAYS.indexOf(weekdayOf(month))
  const isCurrentMonth = month === startOfMonth(today)
  const people = partner ? [me, partner] : [me]

  function cellStyle(s: DayStatus): React.CSSProperties | undefined {
    if (s.status === 'both') return { backgroundColor: TOGETHER_COLOR }
    if (s.status === 'me') return { backgroundColor: me.avatar_color }
    if (s.status === 'partner' && partner) return { backgroundColor: partner.avatar_color }
    return undefined
  }

  const error = membersError ?? data.error

  return (
    <main className="page">
      <div className="flex items-center justify-between">
        <button type="button" className="link px-3 text-xl" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
          ‹
        </button>
        <h1 className="text-xl">{formatDate(month, { month: 'long', year: 'numeric' })}</h1>
        <button
          type="button"
          className="link px-3 text-xl"
          onClick={() => setMonth(addMonths(month, 1))}
          disabled={isCurrentMonth}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      {error ? (
        <ErrorBox message={error} onRetry={() => { reloadMembers(); data.reload() }} />
      ) : data.loading && !data.data ? (
        <Loading />
      ) : (
        <>
          <Card className="p-3">
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
              {WEEKDAYS.map((w) => (
                <span key={w} className="py-1 uppercase">{w.slice(0, 2)}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingBlanks }, (_, i) => <span key={`b${i}`} />)}
              {statuses.map((s) => {
                const future = s.day > today
                const filled = s.status !== 'none'
                return (
                  <button
                    key={s.day}
                    type="button"
                    disabled={future}
                    onClick={() => setSelected(s.day)}
                    style={cellStyle(s)}
                    aria-label={`${formatDate(s.day, { month: 'long', day: 'numeric' })}: ${label(s, partner?.display_name)}`}
                    className={`relative aspect-square rounded-xl p-0 text-sm font-semibold tabular-nums ${
                      filled ? 'text-[#0f1115]' : 'bg-white/5 font-normal text-text'
                    } ${future ? 'opacity-30' : ''} ${s.day === today ? 'ring-2 ring-text ring-offset-2 ring-offset-card' : ''}`}
                  >
                    {Number(s.day.slice(8))}
                    {s.status === 'both' && <span className="absolute right-0.5 top-0 text-[0.6rem]" aria-hidden="true">🔥</span>}
                  </button>
                )
              })}
            </div>
          </Card>

          <Card className="flex flex-col gap-2 text-sm">
            <Legend color={TOGETHER_COLOR} label="Together" count={counts.both} />
            <Legend color={me.avatar_color} label="You solo" count={counts.me} />
            {partner && <Legend color={partner.avatar_color} label={`${partner.display_name} solo`} count={counts.partner} />}
          </Card>
        </>
      )}

      {selected && (
        <DayDetail
          date={selected}
          people={people}
          checkins={checkins.filter((c) => c.checkin_date === selected)}
          onClose={closeDetail}
        />
      )}
    </main>
  )
}

function label(s: DayStatus, partnerName = 'Partner'): string {
  return { both: 'together', me: 'you went', partner: `${partnerName} went`, none: 'nobody' }[s.status]
}

function Legend({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center gap-3">
      <PersonDot color={color} size={14} />
      <span className="flex-1">{label}</span>
      <span className="tabular-nums text-muted">{count} {count === 1 ? 'day' : 'days'}</span>
    </div>
  )
}
