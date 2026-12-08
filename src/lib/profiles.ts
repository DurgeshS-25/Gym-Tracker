// Profiles: both of ours (for names/colors/goals) and updating my own.

import { supabase } from './supabase'
import type { Profile, TablesUpdate } from './database.types'
import { todayIn, type ISODate } from './dates'

/** Color for "together" days in charts and the calendar. */
export const TOGETHER_COLOR = '#8b5cf6'

export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at')
  if (error) throw new Error(`Couldn’t load profiles: ${error.message}`)
  return data
}

export async function updateMyProfile(id: string, patch: TablesUpdate<'profiles'>): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id)
  if (error) {
    if (error.message.includes('Unknown timezone')) throw new Error('That timezone isn’t valid.')
    if (error.message.includes('display_name_len')) throw new Error('Name must be 1–40 characters.')
    if (error.message.includes('weekly_goal_range')) throw new Error('Weekly goal must be 1–7.')
    throw new Error(`Couldn’t save: ${error.message}`)
  }
}

/** First day this person could have checked in (account creation, in their timezone). */
export function sinceFor(p: Profile): ISODate {
  return todayIn(p.timezone, new Date(p.created_at))
}
