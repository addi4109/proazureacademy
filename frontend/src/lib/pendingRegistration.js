import { firebaseAuth } from './firebase.js'

const PENDING_REGISTRATION_KEY = 'proazure-pending-registration'

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function readStore() {
  try {
    const stored = window.localStorage.getItem(PENDING_REGISTRATION_KEY)
    const parsed = stored ? JSON.parse(stored) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(store) {
  try {
    window.localStorage.setItem(PENDING_REGISTRATION_KEY, JSON.stringify(store))
  } catch {
    return undefined
  }
}

function storageKeys(user) {
  const keys = []
  const uid = String(user?.uid || '').trim()
  const email = normalizeEmail(user?.email)
  if (uid) keys.push(`uid:${uid}`)
  if (email) keys.push(`email:${email}`)
  return keys
}

// Registration details are held on the device until the email is verified, so
// they are not written to the database or the Firebase profile before activation.
export function savePendingRegistration(payload, user = firebaseAuth.currentUser) {
  const email = normalizeEmail(payload?.email || user?.email)
  if (!payload || !email) return

  const uid = String(user?.uid || payload.firebaseUid || '').trim()
  const record = {
    name: String(payload.name || '').trim(),
    email,
    role: String(payload.role || '').trim(),
    instituteId: String(payload.instituteId || '').trim(),
    instituteName: String(payload.instituteName || '').trim(),
    firebaseUid: uid,
    createdAt: new Date().toISOString(),
  }
  const store = readStore()
  storageKeys({ ...user, email, uid }).forEach((key) => {
    store[key] = record
  })
  writeStore(store)
}

export function loadPendingRegistration(user = firebaseAuth.currentUser) {
  const store = readStore()
  const keys = storageKeys(user)
  for (const key of keys) {
    if (store[key]) return store[key]
  }

  const email = normalizeEmail(user?.email)
  if (!email) return null

  return (
    Object.values(store).find(
      (record) => normalizeEmail(record?.email) === email,
    ) || null
  )
}

export function clearPendingRegistration(user = firebaseAuth.currentUser) {
  const store = readStore()
  const keys = new Set(storageKeys(user))
  const email = normalizeEmail(user?.email)
  if (email) {
    Object.entries(store)
      .filter(([, record]) => normalizeEmail(record?.email) === email)
      .forEach(([key]) => keys.add(key))
  }

  keys.forEach((key) => {
    delete store[key]
  })
  writeStore(store)
}
