import { signedPhotoUrls } from '../lib/checkins'
import { useAsync } from './useAsync'

/** Signed URLs for a list of photo paths (batched + cached in lib/checkins). */
export function usePhotoUrls(paths: string[]) {
  const key = paths.join('|')
  const { data, error, loading } = useAsync(
    () => (paths.length ? signedPhotoUrls(paths) : Promise.resolve({} as Record<string, string>)),
    [key],
  )
  return { urls: data ?? {}, error, loading }
}
