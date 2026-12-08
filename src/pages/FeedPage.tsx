import { useCallback, useEffect, useState } from 'react'
import CheckinPhoto from '../components/CheckinPhoto'
import { Empty, ErrorBox, Loading, PersonDot } from '../components/ui'
import { useMembers } from '../hooks/useMembers'
import { usePhotoUrls } from '../hooks/usePhotoUrls'
import { fetchFeedPage } from '../lib/checkins'
import type { Checkin } from '../lib/database.types'
import { formatDate } from '../lib/dates'

// Reverse-chronological photo feed of both of our check-ins, 20 at a time.

const PAGE_SIZE = 20

export default function FeedPage() {
  const { me, byId } = useMembers()
  const [items, setItems] = useState<Checkin[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (p: number) => {
    setLoading(true)
    setError(null)
    try {
      const rows = await fetchFeedPage(p, PAGE_SIZE)
      setItems((prev) => (p === 0 ? rows : [...prev, ...rows]))
      setHasMore(rows.length === PAGE_SIZE)
      setPage(p)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(0)
  }, [load])

  const { urls, error: photoError } = usePhotoUrls(items.map((c) => c.photo_path))

  // Same date for both of us = together. Both rows sit next to each other in this ordering.
  const dates = new Map<string, number>()
  for (const c of items) dates.set(c.checkin_date, (dates.get(c.checkin_date) ?? 0) + 1)

  return (
    <main className="page">
      <h1>Feed</h1>

      {photoError && <p className="error">{photoError}</p>}

      {items.length === 0 && loading ? (
        <Loading />
      ) : items.length === 0 && error ? (
        <ErrorBox message={error} onRetry={() => load(0)} />
      ) : items.length === 0 ? (
        <Empty>No check-ins yet. Be the first 📸</Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {items.map((c) => {
              const person = byId[c.user_id]
              const name = c.user_id === me.id ? 'You' : (person?.display_name ?? 'Partner')
              return (
                <li key={c.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <div className="flex items-center gap-2 px-4 py-3">
                    <PersonDot color={person?.avatar_color ?? '#9aa3b2'} size={12} />
                    <span className="font-medium">{name}</span>
                    <span className="ml-auto text-sm text-muted">
                      {formatDate(c.checkin_date, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div className="px-2">
                    <CheckinPhoto url={urls[c.photo_path]} alt={`${name} at the gym`} />
                  </div>
                  <div className="flex flex-col gap-1 px-4 py-3">
                    {(dates.get(c.checkin_date) ?? 0) > 1 && (
                      <p className="text-xs font-semibold text-[#a78bfa]">Went together 🔥</p>
                    )}
                    {c.note && <p className="text-sm">{c.note}</p>}
                  </div>
                </li>
              )
            })}
          </ul>

          {error && <ErrorBox message={error} onRetry={() => load(page + 1)} />}
          {hasMore && !error && (
            <button type="button" onClick={() => load(page + 1)} disabled={loading} className="bg-card text-text">
              {loading ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </main>
  )
}
