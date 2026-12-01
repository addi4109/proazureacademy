import {
  APPROVAL_ROLES as SHARED_APPROVAL_ROLES,
  getDashboardPathForRole as sharedGetDashboardPathForRole,
  isApprovalRole as sharedIsApprovalRole,
  normalizeRole as sharedNormalizeRole,
} from '../../portal/vendor/proazure/shared-constants'

export const APPROVAL_ROLES = SHARED_APPROVAL_ROLES
export const normalizeRole = sharedNormalizeRole
export const getDashboardPathForRole = (role) =>
  sharedGetDashboardPathForRole(role) === '/' ? '/dashboard' : sharedGetDashboardPathForRole(role)
export const isApprovalRole = sharedIsApprovalRole

const ROLE_STORAGE_KEY = 'proazure-user-role'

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

  try {
    if (uid) {
      window.localStorage.setItem(getUidRoleKey(uid), normalizedRole)
    }

    const normalizedEmail = normalizeEmail(email)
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

  const uidRole = identity.uid ? window.localStorage.getItem(getUidRoleKey(identity.uid)) : ''
  if (uidRole) return normalizeRole(uidRole)

  const emailRole = identity.email
    ? window.localStorage.getItem(getEmailRoleKey(identity.email)) ||
      window.localStorage.getItem(getLegacyEmailRoleKey(identity.email))
    : ''
  if (emailRole) return normalizeRole(emailRole)

  return 'Student'
}

