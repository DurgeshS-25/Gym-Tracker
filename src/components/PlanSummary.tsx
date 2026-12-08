import { formatSetsReps, type Day } from '../data/workoutPlan'

// Read-only view of one plan day (used by the calendar day sheet and Week screen).

export default function PlanSummary({ day }: { day: Day }) {
  if (day.type === 'rest') {
    return <p className="text-sm text-muted">Rest day. A check-in still counts.</p>
  }
  return (
    <div className="flex flex-col gap-3">
      {day.blocks.map((block, bi) => (
        <div key={block.name + bi}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{block.name}</h4>
          {block.format && <p className="text-xs text-muted">{block.format}</p>}
          <ul className="mt-1 flex flex-col gap-1 text-sm">
            {block.exercises.map((ex) => (
              <li key={ex.name} className="flex justify-between gap-3">
                <span>{ex.name}</span>
                <span className="shrink-0 tabular-nums text-muted">{formatSetsReps(ex)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {day.finisher && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Finisher</h4>
          <p className="mt-1 text-sm">{day.finisher}</p>
        </div>
      )}
    </div>
  )
}
