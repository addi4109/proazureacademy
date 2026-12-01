import { database } from '../mongo.js'

export const adminAccounts = database.collection('adminAccounts')
export const adminSetupTokens = database.collection('adminSetupTokens')
export const adminMfaChallenges = database.collection('adminMfaChallenges')

export const ADMIN_ROLES = Object.freeze({
  OWNER: 'owner',
  ADMIN: 'admin',
  AUDITOR: 'auditor',
})

export const ADMIN_PERMISSIONS = Object.freeze({
  CONTENT_READ: 'content:read',
  CONTENT_WRITE: 'content:write',
  ACCOUNTS_READ: 'accounts:read',
  ACCOUNTS_WRITE: 'accounts:write',
  SESSIONS_WRITE: 'sessions:write',
  METRICS_READ: 'metrics:read',
  MFA_MANAGE: 'mfa:manage',
})

export const ADMIN_ACCOUNT_STATUSES = Object.freeze(['invited', 'active', 'disabled'])

export const ALL_ADMIN_PERMISSIONS = Object.freeze(Object.values(ADMIN_PERMISSIONS))

const ROLE_PERMISSIONS = {
  [ADMIN_ROLES.OWNER]: ALL_ADMIN_PERMISSIONS,
  [ADMIN_ROLES.ADMIN]: [
    ADMIN_PERMISSIONS.CONTENT_READ,
    ADMIN_PERMISSIONS.CONTENT_WRITE,
    ADMIN_PERMISSIONS.MFA_MANAGE,
  ],
  [ADMIN_ROLES.AUDITOR]: [
    ADMIN_PERMISSIONS.CONTENT_READ,
    ADMIN_PERMISSIONS.METRICS_READ,
  ],
}

export function normalizeAdminEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export function isValidAdminRole(role) {
  return Object.values(ADMIN_ROLES).includes(String(role || ''))
}

export function permissionsForRole(role) {
  return [...(ROLE_PERMISSIONS[role] || [])]
}

export function sanitizeAdminPermissions(permissions, role) {
  if (!Array.isArray(permissions)) return permissionsForRole(role)
  const allowed = new Set(ALL_ADMIN_PERMISSIONS)
  return [...new Set(permissions.map((item) => String(item || '').trim()).filter((item) => allowed.has(item)))]
}

export function serializeAdminAccount(account) {
  if (!account) return null

  return {
    id: String(account._id || ''),
    email: String(account.email || ''),
    displayName: String(account.displayName || ''),
    role: String(account.role || ''),
    permissions: Array.isArray(account.permissions) ? [...account.permissions] : [],
    status: String(account.status || ''),
    mfaEnabled: account.mfa?.enabled === true,
    mfaRequired: account.mfaRequired === true,
    mustChangePassword: account.mustChangePassword === true,
    locked: Boolean(
      account.lockedUntil && new Date(account.lockedUntil).getTime() > Date.now(),
    ),
    lockedUntil: account.lockedUntil || null,
    lastLoginAt: account.lastLoginAt || null,
    passwordUpdatedAt: account.passwordUpdatedAt || null,
    migratedFromEnv: account.migratedFromEnv === true,
    createdAt: account.createdAt || null,
    updatedAt: account.updatedAt || null,
  }
}

export async function ensureAdminAccountIndexes() {
  await Promise.all([
    adminAccounts.createIndex({ email: 1 }, { name: 'admin_accounts_email', unique: true }),
    adminAccounts.createIndex({ status: 1 }, { name: 'admin_accounts_status' }),
    adminAccounts.createIndex({ role: 1 }, { name: 'admin_accounts_role' }),
    adminSetupTokens.createIndex(
      { expiresAt: 1 },
      { name: 'admin_setup_tokens_expiry', expireAfterSeconds: 0 },
    ),
    adminSetupTokens.createIndex(
      { accountId: 1 },
      { name: 'admin_setup_tokens_account' },
    ),
    adminMfaChallenges.createIndex(
      { expiresAt: 1 },
      { name: 'admin_mfa_challenges_expiry', expireAfterSeconds: 0 },
    ),
  ])
}
