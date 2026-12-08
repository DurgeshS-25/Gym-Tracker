import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type Profile = {
  id: string
  email: string
  display_name: string
  password_set: boolean
}

type AuthState = {
  session: Session | null
  profile: Profile | null
  /** True until we know whether there's a session (and its profile). */
  loading: boolean
  /** Set when the profiles query itself failed (RLS, grants, network). */
  profileError: string | null
  refreshProfile: () => Promise<Profile | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoaded, setSessionLoaded] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoadedFor, setProfileLoadedFor] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  const userId = session?.user.id ?? null

  useEffect(() => {
    // getSession() waits for the email-link tokens in the URL to be processed.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoaded(true)
    })
    // Don't await Supabase calls inside this callback (it can deadlock);
    // the profile is loaded by the effect below instead.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setSessionLoaded(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const fetchProfile = useCallback(async (id: string) => {
    const query = () =>
      supabase
        .from('profiles')
        .select('id, email, display_name, password_set')
        .eq('id', id)
        .maybeSingle()

    let { data, error } = await query()

    // No row (signup trigger didn't run): ask the DB to create it, then retry.
    if (!error && !data) {
      const { error: rpcError } = await supabase.rpc('ensure_my_profile')
      if (rpcError) {
        console.error('ensure_my_profile failed', rpcError)
        setProfileError(`Could not create profile: ${rpcError.message}`)
        return null
      }
      ;({ data, error } = await query())
    }

    if (error) console.error('Failed to load profile', error)
    setProfileError(error ? error.message : null)
    return (data as Profile | null) ?? null
  }, [])

  useEffect(() => {
    if (!userId) {
      setProfile(null)
      setProfileLoadedFor(null)
      return
    }
    let cancelled = false
    fetchProfile(userId).then((p) => {
      if (cancelled) return
      setProfile(p)
      setProfileLoadedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId, fetchProfile])

  const refreshProfile = useCallback(async () => {
    if (!userId) return null
    const p = await fetchProfile(userId)
    setProfile(p)
    setProfileLoadedFor(userId)
    return p
  }, [userId, fetchProfile])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const loading = !sessionLoaded || (userId !== null && profileLoadedFor !== userId)

  return (
    <AuthContext.Provider value={{ session, profile, loading, profileError, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
