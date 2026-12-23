import { useEffect, useRef, useState } from 'react'
import { readCacheEntry, writeCacheEntry } from './sessionCache.js'

const DEFAULT_MAX_AGE_MS = 60 * 1000

// Show cached data at once. If the cache is older than maxAgeMs, fetch new
// data in the background and update the page when it arrives.
export function useCachedFetch(key, loader, { maxAgeMs = DEFAULT_MAX_AGE_MS, enabled = true } = {}) {
  const loaderRef = useRef(loader)
  useEffect(() => {
    loaderRef.current = loader
  })

  const [state, setState] = useState(() => {
    const entry = enabled && key ? readCacheEntry(key) : null
    return entry
      ? { data: entry.value, loading: false, error: '' }
      : { data: null, loading: Boolean(enabled && key), error: '' }
  })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!enabled || !key) return undefined

    let active = true
    const entry = readCacheEntry(key)
    const isFresh = entry && Date.now() - Number(entry.savedAt || 0) <= maxAgeMs

    if (entry) {
      setState({ data: entry.value, loading: false, error: '' })
      if (isFresh) return undefined
    } else {
      setState({ data: null, loading: true, error: '' })
    }

    Promise.resolve()
      .then(() => loaderRef.current())
      .then((value) => {
        if (!active) return
        writeCacheEntry(key, value)
        setState({ data: value, loading: false, error: '' })
      })
      .catch((error) => {
        if (!active) return
        setState((current) => ({
          data: current.data,
          loading: false,
          error: current.data ? '' : error?.message || 'Could not load data. Please try again.',
        }))
      })

    return () => {
      active = false
    }
  }, [key, enabled, maxAgeMs, reloadToken])

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    refresh: () => setReloadToken((token) => token + 1),
  }
}
