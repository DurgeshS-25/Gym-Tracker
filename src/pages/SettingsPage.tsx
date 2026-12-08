import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { Card } from '../components/ui'
import { useMe } from '../hooks/useMembers'
import { listTimeZones } from '../lib/dates'
import { updateMyProfile } from '../lib/profiles'

// Display name, weekly goal, timezone, logout.

export default function SettingsPage() {
  const me = useMe()
  const { refreshProfile, signOut } = useAuth()

  const [name, setName] = useState(me.display_name)
  const [goal, setGoal] = useState(me.weekly_goal)
  const [timezone, setTimezone] = useState(me.timezone)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const zones = useMemo(() => {
    const all = listTimeZones()
    return all.includes(timezone) ? all : [timezone, ...all]
  }, [timezone])
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  const dirty = name.trim() !== me.display_name || goal !== me.weekly_goal || timezone !== me.timezone

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    if (!name.trim()) return setError('Name can’t be empty.')
    setSaving(true)
    try {
      await updateMyProfile(me.id, { display_name: name.trim(), weekly_goal: goal, timezone })
      await refreshProfile() // so every screen picks up the new values
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page">
      <h1>Settings</h1>

      <form onSubmit={onSubmit} className="card">
        <label>
          Display name
          <input value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} maxLength={40} required />
        </label>

        {/* Not a <label>: tapping a label containing buttons would press the first one. */}
        <div role="group" aria-labelledby="goal-label" className="flex flex-col gap-1.5 text-sm text-muted">
          <span id="goal-label">Weekly goal</span>
          <div className="flex items-center gap-3">
            <button type="button" className="size-12 p-0 text-xl" onClick={() => { setGoal(Math.max(1, goal - 1)); setSaved(false) }} disabled={goal <= 1} aria-label="Lower goal">−</button>
            <span className="min-w-24 text-center text-lg font-semibold text-text tabular-nums">{goal} {goal === 1 ? 'day' : 'days'} / week</span>
            <button type="button" className="size-12 p-0 text-xl" onClick={() => { setGoal(Math.min(7, goal + 1)); setSaved(false) }} disabled={goal >= 7} aria-label="Raise goal">+</button>
          </div>
        </div>

        <label>
          Timezone
          <select
            value={timezone}
            onChange={(e) => { setTimezone(e.target.value); setSaved(false) }}
            className="rounded-[10px] border border-border bg-bg p-3 text-base text-text"
          >
            {zones.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        {deviceZone && deviceZone !== timezone && (
          <button type="button" className="link -mt-2 self-start text-sm" onClick={() => { setTimezone(deviceZone); setSaved(false) }}>
            Use this device’s timezone ({deviceZone.replaceAll('_', ' ')})
          </button>
        )}
        <p className="muted small -mt-1">“Today” for check-ins is based on this timezone.</p>

        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="info" role="status">Saved ✓</p>}
        <button type="submit" disabled={saving || !dirty}>{saving ? 'Saving…' : 'Save'}</button>
      </form>

      <Card className="flex flex-col gap-3">
        <p className="text-sm text-muted">Signed in as <span className="text-text">{me.email}</span></p>
        <Link to="/set-password" className="secondary-link self-start p-0">Change password</Link>
        <button type="button" onClick={signOut} className="bg-transparent text-error ring-1 ring-error/40">Log out</button>
      </Card>
    </main>
  )
}
