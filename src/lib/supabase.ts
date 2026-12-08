import { createClient } from '@supabase/supabase-js'
import { readUrlAuthError } from './authErrors'
import type { Database } from './database.types'

// Keep only the origin: a pasted ".../rest/v1/" breaks auth with "Invalid path specified in request URL".
const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const url = rawUrl ? new URL(rawUrl.trim()).origin : undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!url || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local.')
}

// Read before createClient(): Supabase strips the URL hash while it starts up.
export const initialUrlAuthError = readUrlAuthError()

export const supabase = createClient<Database>(url, anonKey, {
  auth: {
    // Keep us logged in on our phones: session lives in localStorage and refreshes itself.
    persistSession: true,
    autoRefreshToken: true,
    // Pick up the session from the email link when it lands on /set-password.
    detectSessionInUrl: true,
    // Implicit flow: the email link works even when Gmail opens it in a different
    // browser than the one that requested it (PKCE would fail in that case).
    flowType: 'implicit',
  },
})

/** Where email links (first-time and forgot-password) should land. */
export const setPasswordUrl = () => `${window.location.origin}/set-password`
