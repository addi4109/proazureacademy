import { firebaseAuth } from './firebase.js'
import { getAccountId } from './userData.js'

const caches = new Map()

function userKey(user = firebaseAuth.currentUser) {
  return user ? getAccountId(user) : ''
}

// Keeps tab data in memory for the signed-in account so returning to a tab
// shows what was already loaded instead of fetching it again.
export function readTabData(name, user = firebaseAuth.currentUser) {
  const key = userKey(user)
  if (!key) return null

  const store = caches.get(name)
  return store?.get(key) || null
}

export function writeTabData(name, value, user = firebaseAuth.currentUser) {
  const key = userKey(user)
  if (!key) return

  const store = caches.get(name) || new Map()
  store.set(key, value)
  caches.set(name, store)
}

export function clearTabData(name, user = firebaseAuth.currentUser) {
  const key = userKey(user)
  if (!key) return

  caches.get(name)?.delete(key)
}
