import { useAuth } from '../auth/AuthProvider'
import type { Profile } from '../lib/database.types'
import { fetchProfiles } from '../lib/profiles'
import { useAsync } from './useAsync'

/** My profile. Only use on pages inside <RequireAuth />, where it always exists. */
export function useMe(): Profile {
  const { profile } = useAuth()
  if (!profile) throw new Error('useMe() used outside <RequireAuth />')
  return profile
}

/**
 * Me + my partner. `me` comes from auth (kept fresh after Settings saves);
 * `partner` is the other profiles row, or null until they have an account.
 */
export function useMembers() {
  const me = useMe()
  const { data, error, loading, reload } = useAsync(fetchProfiles, [me.id])
  const partner = data?.find((p) => p.id !== me.id) ?? null

  const byId: Record<string, Profile> = { [me.id]: me }
  if (partner) byId[partner.id] = partner

  return { me, partner, byId, loading, error, reload }
}
