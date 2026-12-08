// Check-ins + photos: all Supabase calls for them live here.
//
// Saving a check-in is two steps, in this order:
//   1. upload the photo to checkin-photos/{user_id}/{date}.jpg
//   2. insert the checkins row (the DB refuses it if the photo isn't there)
// If step 2 fails we delete the photo again, and either way the caller gets a
// thrown CheckinError. A failed save can never look like a success.

import type { PostgrestError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Checkin, DayStatus } from './database.types'
import type { ISODate } from './dates'

const BUCKET = 'checkin-photos'
const SIGNED_URL_TTL = 30 * 60 // seconds: links stop working after 30 min

export class CheckinError extends Error {}

export function photoPathFor(userId: string, date: ISODate): string {
  return `${userId}/${date}.jpg`
}

// ---- Create -----------------------------------------------------------------

export async function createCheckin(args: {
  userId: string
  date: ISODate
  photo: Blob // JPEG from preparePhoto()
  note?: string
}): Promise<Checkin> {
  const { userId, date, photo } = args
  const note = args.note?.trim() || null
  const path = photoPathFor(userId, date)

  // Check first, so we don't upload a photo for a day that's already done.
  const { data: existing, error: existingError } = await supabase
    .from('checkins')
    .select('id')
    .eq('user_id', userId)
    .eq('checkin_date', date)
    .maybeSingle()
  if (existingError) throw new CheckinError(friendly(existingError))
  if (existing) throw new CheckinError('You’ve already checked in for this day.')

  // upsert: a leftover photo from an earlier failed attempt is simply replaced.
  // (Storage policies only allow that while no check-in uses the photo.)
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: 'image/jpeg', upsert: true })
  if (uploadError) {
    throw new CheckinError(`Photo upload failed: ${uploadError.message}. Nothing was saved, so try again.`)
  }

  const { data, error } = await supabase
    .from('checkins')
    .insert({ user_id: userId, checkin_date: date, photo_path: path, note })
    .select()
    .single()

  if (error || !data) {
    // Don't delete if the row exists after all (a double tap that raced us):
    // that photo is now the proof for it. Storage policies would refuse anyway.
    if (error?.code !== '23505') {
      await supabase.storage.from(BUCKET).remove([path]) // best effort
    }
    throw new CheckinError(error ? friendly(error) : 'Check-in wasn’t saved. Try again.')
  }
  return data
}

/** Turn database errors into something we can show on screen. */
function friendly(error: PostgrestError): string {
  if (error.code === '23505') return 'You’ve already checked in for this day.'
  if (error.message.includes('CHECKIN_DATE')) return 'You can only check in for today or yesterday.'
  if (error.message.includes('CHECKIN_PHOTO')) return 'The photo didn’t make it. Try again.'
  if (error.code === '42501') return 'You don’t have permission to do that.'
  return `Couldn’t save the check-in: ${error.message}`
}

// ---- Read -------------------------------------------------------------------

/** Both users' check-ins between two dates (inclusive), newest first. */
export async function fetchCheckins(from: ISODate, to: ISODate): Promise<Checkin[]> {
  // Supabase returns at most 1000 rows per request, so page through. (Two people
  // → ~730 rows a year, so this only loops for multi-year history.)
  const PAGE = 1000
  const all: Checkin[] = []
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase
      .from('checkins')
      .select('*')
      .gte('checkin_date', from)
      .lte('checkin_date', to)
      .order('checkin_date', { ascending: false })
      .order('id')
      .range(start, start + PAGE - 1)
    if (error) throw new CheckinError(`Couldn’t load check-ins: ${error.message}`)
    all.push(...data)
    if (data.length < PAGE) return all
  }
}

/** Per-day me / partner / both / none for a range (max 400 days). */
export async function fetchDayStatus(from: ISODate, to: ISODate): Promise<DayStatus[]> {
  const { data, error } = await supabase.rpc('day_status', { p_from: from, p_to: to })
  if (error) throw new CheckinError(`Couldn’t load days: ${error.message}`)
  return data
}

/** One page of the photo feed, newest first. page 0 = most recent. */
export async function fetchFeedPage(page: number, pageSize = 20): Promise<Checkin[]> {
  const start = page * pageSize
  const { data, error } = await supabase
    .from('checkins')
    .select('*')
    .order('checkin_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(start, start + pageSize - 1)
  if (error) throw new CheckinError(`Couldn’t load the feed: ${error.message}`)
  return data
}

// ---- Photo URLs -------------------------------------------------------------
// The bucket is private, so each photo needs a signed URL that expires.
// We cache them for a bit less than their lifetime so scrolling back and forth
// doesn't re-request them, and never hand out one that's about to expire.

const urlCache = new Map<string, { url: string; expires: number }>()

export async function signedPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now()
  const result: Record<string, string> = {}
  const missing: string[] = []

  for (const p of new Set(paths)) {
    const hit = urlCache.get(p)
    if (hit && hit.expires > now) result[p] = hit.url
    else missing.push(p)
  }

  if (missing.length) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(missing, SIGNED_URL_TTL)
    if (error) throw new CheckinError(`Couldn’t load photos: ${error.message}`)
    const expires = now + (SIGNED_URL_TTL - 5 * 60) * 1000 // refresh 5 min early
    for (const item of data) {
      if (item.path && item.signedUrl) {
        result[item.path] = item.signedUrl
        urlCache.set(item.path, { url: item.signedUrl, expires })
      }
    }
  }
  return result
}
