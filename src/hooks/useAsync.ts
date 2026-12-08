import { useCallback, useEffect, useState, type DependencyList } from 'react'

// Run an async function when deps change and track loading / error / data.
// Every screen uses this so loading and error states look and behave the same.

type State<T> = { data: T | undefined; error: string | null; loading: boolean }

export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<State<T>>({ data: undefined, error: null, loading: true })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    fn().then(
      (data) => !cancelled && setState({ data, error: null, loading: false }),
      (err: unknown) =>
        !cancelled &&
        setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : String(err) })),
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  /** Update data locally (e.g. add a check-in we just saved) without refetching. */
  const setData = useCallback((update: (prev: T | undefined) => T) => {
    setState((s) => ({ ...s, data: update(s.data) }))
  }, [])

  return { ...state, reload, setData }
}
