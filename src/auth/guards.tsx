import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthProvider'

export function FullScreenSpinner() {
  return (
    <div className="center-screen">
      <div className="spinner" aria-label="Loading" />
    </div>
  )
}

/** A session exists but there's no profiles row: not one of us. Sign out. */
function NotAMember() {
  const { signOut } = useAuth()
  useEffect(() => {
    signOut()
  }, [signOut])
  return <FullScreenSpinner />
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
  if (!profile) return <NotAMember />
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
