import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { setPasswordUrl, supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/authErrors'

export default function SetupPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const addr = email.trim().toLowerCase()
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      options: { shouldCreateUser: true, emailRedirectTo: setPasswordUrl() },
    })
    setBusy(false)
    if (error) return setError(friendlyAuthError(error))
    setSentTo(addr)
  }

  if (sentTo) {
    return (
      <main className="auth-screen">
        <h1>Check your Gmail</h1>
        <div className="card">
          <p>
            We sent a sign-in link to <strong>{sentTo}</strong>. Open it on this device to create
            your password.
          </p>
          <p className="muted small">Not there? Check Spam/Promotions, or wait a minute and resend.</p>
          <button type="button" className="link" onClick={() => setSentTo(null)}>
            Use a different email / resend
          </button>
        </div>
        <Link to="/login" className="secondary-link">Back to log in</Link>
      </main>
    )
  }

  return (
    <main className="auth-screen">
      <h1>Set up your account</h1>
      <p className="muted">Enter your email and we’ll send you a link to create your password.</p>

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
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Email me a link'}
        </button>
      </form>

      <Link to="/login" className="secondary-link">Already have a password? Log in</Link>
    </main>
  )
}
