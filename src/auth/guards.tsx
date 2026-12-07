import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthProvider'

export function FullScreenSpinner() {
  return (
    <div className="center-screen">
      <div className="spinner" aria-label="Loading" />
    </div>
  )
}

/** Signed in, but no profiles row came back. Say why instead of bouncing to /login. */
function NoProfile() {
  const { session, profileError, signOut } = useAuth()
  return (
    <main className="auth-screen">
      <h1>Account not ready</h1>
      <div className="card">
        <p>
          You’re signed in as <strong>{session?.user.email}</strong>, but no profile was found for
          this account.
        </p>
        <p className="muted small">
          {profileError
            ? `Profile query failed: ${profileError}`
            : 'The profiles row is missing. Run the backfill at the bottom of the migration SQL in Supabase, then reload.'}
        </p>
        <button type="button" onClick={() => window.location.reload()}>Reload</button>
        <button type="button" className="link" onClick={signOut}>Log out</button>
      </div>
    </main>
  )
}

/**
 * Logged-in pages. No session → /login.
 * Logged in but password not set yet → always /set-password.
 */
export function RequireAuth() {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!profile) return <NoProfile />
  if (!profile.password_set) return <Navigate to="/set-password" replace />
  return <Outlet />
}

/** /login and /setup: if already fully logged in, go home. */
export function PublicOnly() {
  const { session, profile, loading } = useAuth()
  if (loading) return <FullScreenSpinner />
  if (session && profile) {
    return <Navigate to={profile.password_set ? '/' : '/set-password'} replace />
  }
  return <Outlet />
}
