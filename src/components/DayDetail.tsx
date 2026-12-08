import { useEffect } from 'react'
import { planFor } from '../data/workoutPlan'
import type { Checkin, Profile } from '../lib/database.types'
import { formatDate, type ISODate } from '../lib/dates'
import { usePhotoUrls } from '../hooks/usePhotoUrls'
import CheckinPhoto from './CheckinPhoto'
import PlanSummary from './PlanSummary'
import { PersonDot } from './ui'

// Bottom sheet for one calendar day: each person's photo (if any) + the plan.

type Props = {
  date: ISODate
  people: Profile[] // me first, then partner
  checkins: Checkin[] // check-ins on this date
  onClose: () => void
}

export default function DayDetail({ date, people, checkins, onClose }: Props) {
  const { urls, error } = usePhotoUrls(checkins.map((c) => c.photo_path))
  const plan = planFor(date)
  const together = people.length === 2 && people.every((p) => checkins.some((c) => c.user_id === p.id))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border border-border bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
            {together && <p className="mt-1 text-sm font-semibold text-[#a78bfa]">You went together 🔥</p>}
          </div>
          <button type="button" className="link" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {error && <p className="error mt-3">{error}</p>}

        <div className="mt-4 grid grid-cols-2 gap-3">
          {people.map((p, i) => {
            const c = checkins.find((x) => x.user_id === p.id)
            return (
              <div key={p.id} className="flex min-w-0 flex-col gap-2">
                <p className="flex items-center gap-2 truncate text-sm font-medium">
                  <PersonDot color={p.avatar_color} />
                  {i === 0 ? 'You' : p.display_name}
                </p>
                {c ? (
                  <>
                    <CheckinPhoto url={urls[c.photo_path]} alt={`${p.display_name}’s check-in photo`} />
                    {c.note && <p className="text-sm text-muted">“{c.note}”</p>}
                  </>
                ) : (
                  <div className="grid aspect-[4/5] place-items-center rounded-xl border border-dashed border-border text-sm text-muted">
                    No check-in
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <h3 className="mb-2 font-semibold">Planned: {plan.title}</h3>
          <PlanSummary day={plan} />
        </div>
      </div>
    </div>
  )
}
