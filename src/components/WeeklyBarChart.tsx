import { useState } from 'react'
import { formatDate, type ISODate } from '../lib/dates'

// Bar chart of per-week values, hand-drawn in SVG (no chart library).
//   grouped: one bar per series side by side (sessions per week, each of us)
//   stacked: series stacked in one bar (together / you solo / partner solo)
// Y axis is fixed 0–7 (days in a week), so weeks compare at a glance.
// Hover or tap a week for exact numbers; a table view is under the chart.

export type Series = { key: string; label: string; color: string }
export type WeekRow = { weekStart: ISODate; values: Record<string, number> }

type Props = {
  title: string
  series: Series[]
  rows: WeekRow[]
  mode: 'grouped' | 'stacked'
}

const W = 340
const H = 170
const M = { top: 8, right: 4, bottom: 22, left: 20 }
const PLOT_W = W - M.left - M.right
const PLOT_H = H - M.top - M.bottom
const Y_MAX = 7
const GAP = 2 // surface gap between adjacent fills
const y = (v: number) => M.top + PLOT_H - (v / Y_MAX) * PLOT_H

/** Rect with only the top corners rounded (data end), flat on the baseline. */
function topRounded(x: number, top: number, w: number, h: number, r = 4): string {
  const rr = Math.min(r, h, w / 2)
  return `M${x},${top + h}V${top + rr}Q${x},${top} ${x + rr},${top}H${x + w - rr}Q${x + w},${top} ${x + w},${top + rr}V${top + h}Z`
}

export default function WeeklyBarChart({ title, series, rows, mode }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const slot = PLOT_W / rows.length
  const barArea = slot * 0.7
  const weekLabel = (w: ISODate, i: number) => (i === rows.length - 1 ? 'This week' : `Week of ${formatDate(w, { month: 'short', day: 'numeric' })}`)

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{title}</figcaption>

      {/* Legend: always present for 2+ series */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title} onMouseLeave={() => setActive(null)}>
          {/* Recessive grid + y labels */}
          {[0, 2, 4, 6].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={t === 0 ? 1 : 0.5} />
              <text x={M.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="9" fill="var(--muted)">{t}</text>
            </g>
          ))}

          {rows.map((row, i) => {
            const x0 = M.left + i * slot + (slot - barArea) / 2
            const dim = active !== null && active !== i
            return (
              <g key={row.weekStart} opacity={dim ? 0.45 : 1}>
                {mode === 'grouped'
                  ? series.map((s, si) => {
                      const v = row.values[s.key] ?? 0
                      const bw = (barArea - GAP * (series.length - 1)) / series.length
                      const bx = x0 + si * (bw + GAP)
                      return v > 0 ? <path key={s.key} d={topRounded(bx, y(v), bw, y(0) - y(v))} fill={s.color} /> : null
                    })
                  : (() => {
                      // Stack bottom → top; only the topmost non-zero segment gets rounded ends.
                      const nonZero = series.filter((s) => (row.values[s.key] ?? 0) > 0)
                      let acc = 0
                      return nonZero.map((s, si) => {
                        const v = row.values[s.key]
                        const bottom = y(acc)
                        acc += v
                        const top = y(acc)
                        const h = bottom - top - (si > 0 ? GAP : 0) // gap above the segment below
                        const isTop = si === nonZero.length - 1
                        return isTop ? (
                          <path key={s.key} d={topRounded(x0, top, barArea, h)} fill={s.color} />
                        ) : (
                          <rect key={s.key} x={x0} y={top} width={barArea} height={h} fill={s.color} />
                        )
                      })
                    })()}
                {/* Hit target: the full column, much bigger than the bars */}
                <rect
                  x={M.left + i * slot}
                  y={M.top}
                  width={slot}
                  height={PLOT_H}
                  fill="transparent"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => setActive(active === i ? null : i)}
                />
              </g>
            )
          })}

          {/* X labels: first, middle, last */}
          {rows.map((row, i) =>
            i === 0 || i === Math.floor(rows.length / 2) || i === rows.length - 1 ? (
              <text
                key={row.weekStart}
                x={M.left + i * slot + slot / 2}
                y={H - 6}
                textAnchor={i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle'}
                fontSize="9"
                fill="var(--muted)"
              >
                {i === rows.length - 1 ? 'This wk' : formatDate(row.weekStart, { month: 'short', day: 'numeric' })}
              </text>
            ) : null,
          )}
        </svg>

        {active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-border bg-bg px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${((M.left + active * slot + slot / 2) / W) * 100}%`,
              transform: `translateX(${active > rows.length / 2 ? '-100%' : '0'})`,
            }}
          >
            <p className="mb-1 font-semibold">{weekLabel(rows[active].weekStart, active)}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
                <span className="inline-block size-2 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
                <span className="text-muted">{s.label}</span>
                <span className="ml-auto pl-2 font-semibold tabular-nums">{rows[active].values[s.key] ?? 0}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="text-xs text-muted">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr>
              <th className="py-1 font-medium">Week of</th>
              {series.map((s) => <th key={s.key} className="py-1 text-right font-medium">{s.label}</th>)}
            </tr>
          </thead>
          <tbody className="text-text">
            {rows.map((row) => (
              <tr key={row.weekStart} className="border-t border-border">
                <td className="py-1">{formatDate(row.weekStart, { month: 'short', day: 'numeric' })}</td>
                {series.map((s) => <td key={s.key} className="py-1 text-right">{row.values[s.key] ?? 0}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
