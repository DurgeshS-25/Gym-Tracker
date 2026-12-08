import { useCallback, useEffect, useState } from 'react'
import { formatSetsReps, exerciseKey, planFor, tickKeys } from '../data/workoutPlan'
import { formatDate, type ISODate } from '../lib/dates'

// Today's planned workout with exercises you can tick off, or a rest-day card.
// Ticks are only a session checklist: they live in localStorage for that date,
// never in the DB, and don't affect check-ins or stats.

const PREFIX = 'gymduo:ticks:'

/** Ticked exercise keys for one date, persisted in localStorage. */
function useDailyTicks(date: ISODate) {
  const storageKey = PREFIX + date
  const [ticked, setTicked] = useState<Set<string>>(() => read(storageKey))

  // New day (or date prop changed): load that day's ticks and drop older days.
  useEffect(() => {
    setTicked(read(storageKey))
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX) && k !== storageKey) localStorage.removeItem(k)
    }
  }, [storageKey])

  const toggle = useCallback(
    (key: string) => {
      setTicked((prev) => {
        const next = new Set(prev)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        try {
          localStorage.setItem(storageKey, JSON.stringify([...next]))
        } catch {
          // Storage full or blocked (private mode): ticks just won't survive a reload.
        }
        return next
      })
    },
    [storageKey],
  )

  return { ticked, toggle }
}

function read(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

export default function TodayWorkoutCard({ date }: { date: ISODate }) {
  const day = planFor(date)
  const { ticked, toggle } = useDailyTicks(date)
  const weekdayLabel = formatDate(date, { weekday: 'long' })

  if (day.type === 'rest') {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm text-muted">{weekdayLabel}</p>
        <h2 className="mt-1 text-xl font-semibold">Rest day 😌</h2>
        <p className="mt-2 text-sm text-muted">
          Nothing planned. If you go anyway, check in: it still counts.
        </p>
      </section>
    )
  }

  const keys = tickKeys(day)
  const done = keys.filter((k) => ticked.has(k)).length
  const allDone = done === keys.length

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{weekdayLabel}</p>
          <h2 className="mt-1 text-xl font-semibold">{day.title}</h2>
        </div>
        <span className={`text-sm font-medium tabular-nums ${allDone ? 'text-accent' : 'text-muted'}`}>
          {allDone ? 'All done ✓' : `${done}/${keys.length}`}
        </span>
      </div>

      {day.blocks.map((block, bi) => (
        <div key={block.name + bi} className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{block.name}</h3>
          {block.format && <p className="mt-0.5 text-xs text-muted">{block.format}</p>}
          <ul className="mt-2 flex flex-col gap-1">
            {block.exercises.map((ex, ei) => {
              const key = exerciseKey(bi, ei)
              return (
                <li key={key}>
                  <TickRow
                    checked={ticked.has(key)}
                    onToggle={() => toggle(key)}
                    label={ex.name}
                    detail={formatSetsReps(ex)}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {day.finisher && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Finisher</h3>
          <div className="mt-2">
            <TickRow
              checked={ticked.has('finisher')}
              onToggle={() => toggle('finisher')}
              label={day.finisher}
            />
          </div>
        </div>
      )}
    </section>
  )
}

function TickRow(props: { checked: boolean; onToggle: () => void; label: string; detail?: string }) {
  const { checked, onToggle, label, detail } = props
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-transparent px-2 py-2 text-left font-normal text-text hover:bg-white/5"
    >
      <span
        aria-hidden="true"
        className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold transition-colors ${
          checked ? 'border-accent bg-accent text-accent-text' : 'border-border'
        }`}
      >
        {checked && '✓'}
      </span>
      <span className={`flex-1 ${checked ? 'text-muted line-through' : ''}`}>{label}</span>
      {detail && <span className="shrink-0 text-sm tabular-nums text-muted">{detail}</span>}
    </button>
  )
}
