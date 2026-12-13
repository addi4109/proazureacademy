import {
  APPROVAL_ROLES as SHARED_APPROVAL_ROLES,
  getDashboardPathForRole as sharedGetDashboardPathForRole,
  isApprovalRole as sharedIsApprovalRole,
  normalizeRole as sharedNormalizeRole,
} from '../../vendor/proazure/shared-constants.js'

export const APPROVAL_ROLES = SHARED_APPROVAL_ROLES
export const normalizeRole = sharedNormalizeRole
export const getDashboardPathForRole = (role) =>
  sharedGetDashboardPathForRole(role) === '/' ? '/dashboard' : sharedGetDashboardPathForRole(role)
export const isApprovalRole = sharedIsApprovalRole

const ROLE_STORAGE_KEY = 'proazure-user-role'

// In-memory role cache populated only by trusted backend/Firebase-backed
// role resolution. localStorage values are retained only as display hints and
// are never treated as authorization data.
const trustedRoles = new Map()

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function getIdentity(userOrEmail, uid) {
  if (typeof userOrEmail === 'object') {
    return {
      email: normalizeEmail(userOrEmail?.email),
      uid: userOrEmail?.uid || '',
    }
  }

  return {
    email: normalizeEmail(userOrEmail),
    uid: uid || '',
  }
}

function getUidRoleKey(uid) {
  return `${ROLE_STORAGE_KEY}:uid:${uid}`
}

function getEmailRoleKey(email) {
  return `${ROLE_STORAGE_KEY}:email:${email}`
}

function getLegacyEmailRoleKey(email) {
  return `${ROLE_STORAGE_KEY}:${email}`
}

export function clearUserSessionStorage() {
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      const keys = []
      for (let index = 0; index < store.length; index += 1) {
        const key = store.key(index)
        if (key) keys.push(key)
      }
      for (const key of keys) {
        if (key.startsWith('proazure-') || key.startsWith('firebase:')) store.removeItem(key)
      }
    }
  } catch {
    return undefined
  }
  return undefined
}

export function saveUserRole(email, role, uid = '') {
  const normalizedRole = normalizeRole(role)
  if (!normalizedRole) return

  const normalizedEmail = normalizeEmail(email)
  const normalizedUid = String(uid || '').trim()
  if (normalizedUid) trustedRoles.set(`uid:${normalizedUid}`, normalizedRole)
  if (normalizedEmail) trustedRoles.set(`email:${normalizedEmail}`, normalizedRole)

  try {
    if (uid) {
      window.localStorage.setItem(getUidRoleKey(uid), normalizedRole)
    }

    if (normalizedEmail) {
      window.localStorage.setItem(getEmailRoleKey(normalizedEmail), normalizedRole)
      window.localStorage.setItem(getLegacyEmailRoleKey(normalizedEmail), normalizedRole)
    }

    window.localStorage.removeItem(ROLE_STORAGE_KEY)
  } catch {
    // Role persistence is best-effort; backend remains authoritative.
  }
}

export function getUserRole(userOrEmail, uid = '') {
  const identity = getIdentity(userOrEmail, uid)

  const trustedUidRole = identity.uid ? trustedRoles.get(`uid:${identity.uid}`) : ''
  if (trustedUidRole) return normalizeRole(trustedUidRole)

  const trustedEmailRole = identity.email ? trustedRoles.get(`email:${identity.email}`) : ''
  if (trustedEmailRole) return normalizeRole(trustedEmailRole)

  try {
    if (identity.uid) {
      const storedUidRole = window.localStorage.getItem(getUidRoleKey(identity.uid))
      if (storedUidRole) return normalizeRole(storedUidRole)
    }
    if (identity.email) {
      const storedEmailRole = window.localStorage.getItem(getEmailRoleKey(identity.email))
      if (storedEmailRole) return normalizeRole(storedEmailRole)
      const storedLegacyRole = window.localStorage.getItem(getLegacyEmailRoleKey(identity.email))
      if (storedLegacyRole) return normalizeRole(storedLegacyRole)
    }
  } catch {
    // localStorage may be unavailable; ignore.
  }

  return 'Student'
}

