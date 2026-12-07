import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { initialUrlAuthError, supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/authErrors'
import { useAuth } from '../auth/AuthProvider'
import { FullScreenSpinner } from '../auth/guards'

const MIN_LENGTH = 8

export default function SetPasswordPage() {
  const { session, profile, loading, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <FullScreenSpinner />

  // Opened without a valid link (expired, already used, or just typed the URL).
  if (!session) {
    return (
      <main className="auth-screen">
        <h1>Link not valid</h1>
        <div className="card">
          <p>{initialUrlAuthError ?? 'Open the latest link from your Gmail to set your password.'}</p>
          <Link to="/setup" className="button">Send a new link</Link>
        </div>
        <Link to="/login" className="secondary-link">Back to log in</Link>
      </main>
    )
  }

  const isReset = profile?.password_set === true

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < MIN_LENGTH) {
      return setError(`Password must be at least ${MIN_LENGTH} characters.`)
    }
    if (password !== confirm) return setError('Passwords don’t match.')

    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setBusy(false)
      return setError(friendlyAuthError(error))
    }
    // profiles.password_set is flipped by a DB trigger when the password is saved;
    // re-read it so the route guard lets us through to Home.
    const updated = await refreshProfile()
    setBusy(false)
    if (!updated?.password_set) {
      return setError('Password saved, but your profile didn’t update. Refresh the page and try again.')
    }
    navigate('/', { replace: true })
  }

  return (
    <main className="auth-screen">
      <h1>{isReset ? 'Reset your password' : 'Create your password'}</h1>
      <p className="muted">
        {session.user.email} · at least {MIN_LENGTH} characters
      </p>

      <form onSubmit={onSubmit} className="card">
        {/* Hidden username field helps password managers save the right account. */}
        <input type="email" autoComplete="username" value={session.user.email ?? ''} readOnly hidden />
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </main>
  )
}
