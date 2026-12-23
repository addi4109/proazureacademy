// Short-lived cache in sessionStorage. It lives until the browser tab closes.
// Each entry keeps the save time so callers can decide when to refresh.
const PREFIX = 'proazure:cache:'

function getStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null
  } catch {
    return null
  }
}

export function readCacheEntry(key) {
  const store = getStorage()
  if (!store || !key) return null

  try {
    const raw = store.getItem(PREFIX + key)
    if (!raw) return null
    const entry = JSON.parse(raw)
    if (!entry || typeof entry !== 'object' || !('value' in entry)) return null
    return entry
  } catch {
    return null
  }
}

export function writeCacheEntry(key, value) {
  const store = getStorage()
  if (!store || !key) return

  try {
    store.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), value }))
  } catch {
    // Storage can be full or blocked. Skip the cache and keep the data.
  }
}

export function clearCacheEntry(key) {
  const store = getStorage()
  if (!store || !key) return

  try {
    store.removeItem(PREFIX + key)
  } catch {
    // Ignore storage access errors.
  }
}
