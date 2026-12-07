import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { initialUrlAuthError, setPasswordUrl, supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/authErrors'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(initialUrlAuthError)
  const [info, setInfo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    setBusy(false)
    if (error) return setError(friendlyAuthError(error))
    navigate(from, { replace: true })
  }

  async function onForgot() {
    setError(null)
    setInfo(null)
    const addr = email.trim().toLowerCase()
    if (!addr) return setError('Type your email above first, then tap “Forgot password?”.')
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(addr, {
      redirectTo: setPasswordUrl(),
    })
    setBusy(false)
    if (error) return setError(friendlyAuthError(error))
    setInfo(`If ${addr} has an account, a reset link is on its way. Check your Gmail.`)
  }

  return (
    <main className="auth-screen">
      <h1>Gym Tracker</h1>
      <p className="muted">Log in to continue</p>

      <form onSubmit={onSubmit} className="card">
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        {info && <p className="info" role="status">{info}</p>}

        <button type="submit" disabled={busy}>
          {busy ? 'Please wait…' : 'Log in'}
        </button>
        <button type="button" className="link" onClick={onForgot} disabled={busy}>
          Forgot password?
        </button>
      </form>

      <Link to="/setup" className="secondary-link">
        First time? Set up your account
      </Link>
    </main>
  )
}
