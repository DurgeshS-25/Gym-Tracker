// Ring that fills as the week's check-ins approach the goal.

type Props = { count: number; goal: number; color: string; label: string }

export default function ProgressRing({ count, goal, color, label }: Props) {
  const size = 112
  const stroke = 10
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const fraction = Math.min(1, count / goal)
  const hit = count >= goal

  return (
    <figure className="flex min-w-0 flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${count} of ${goal} this week`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 600ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-bold tabular-nums leading-none">
              {count}<span className="text-base font-medium text-muted">/{goal}</span>
            </p>
            {hit && <p className="mt-1 text-xs">🎉</p>}
          </div>
        </div>
      </div>
      <figcaption className="max-w-full truncate text-sm font-medium">{label}</figcaption>
    </figure>
  )
}
