import { verifyFirebaseIdToken } from '../lib/firebaseAdmin.js'
import { getAdminSession } from '../services/authService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { profilesModel } from '../models/profileModel.js'

function envFlagEnabled(name, defaultValue) {
  const raw = process.env[name]
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue
  return !/^(false|0|no|off)$/i.test(String(raw).trim())
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function exemptPaths() {
  const configured = String(process.env.AUTH_STATE_EXEMPT_PATHS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const defaults = ['/approvals/register', '/approvals/status', '/approvals/institute-account-exists', '/v1/auth/me']
  return new Set([...defaults, ...configured])
}

export function isExemptFromAccountState(req) {
  const path = String(req.originalUrl || req.url || req.path || '').split('?')[0]
  const base = String(req.baseUrl || '')
  const routePath = `${base}${req.route?.path || ''}`
  const exempt = exemptPaths()
  const candidates = [path, routePath, String(req.path || '')]
  for (const candidate of candidates) {
    if (exempt.has(candidate)) return true
    // match with the /api mount prefix stripped
    const stripped = candidate.replace(/^\/api/, '')
    if (exempt.has(stripped)) return true
  }
  // Reading one's own profile/status is always allowed so clients can see
  // deactivated state; mutations and restricted data remain blocked.
  const normalizedPath = path.replace(/^\/api/, '')
  if (req.method === 'GET' && normalizedPath.startsWith('/profiles')) return true
  return false
}

function identityClauses(uid, email) {
  const clauses = []
  if (uid) clauses.push({ firebaseUid: uid }, { accountId: `uid:${uid}` }, { accountId: uid })
  if (email) {
    const emailMatch = { $regex: `^${escapeRegExp(email)}$`, $options: 'i' }
    clauses.push({ email: emailMatch }, { accountId: `email:${email}` }, { accountId: email })
  }
  return clauses
}

export async function findInactiveAccountState(uid, email) {
  const clauses = identityClauses(uid, email)
  if (!clauses.length) return false

  const filter = { active: false, $or: clauses }

  const [inactiveApproval, inactiveProfile] = await Promise.all([
    registrationApprovalModel.findOne({ ...filter, lifecycleStatus: { $ne: 'pending_deletion' } }),
    profilesModel.findOne(filter),
  ])

  return Boolean(inactiveApproval || inactiveProfile)
}

export function envFlag(name, defaultValue) {
  const raw = process.env[name]
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue
  return !/^(false|0|no|off)$/i.test(String(raw).trim())
}

export async function findUnapprovedAccountState(uid, email) {
  const clauses = identityClauses(uid, email)
  if (!clauses.length) return false

  // A missing registration record is unapproved by default. Operators may only
  // re-enable missing-record access through an explicit, documented opt-in.
  const approvals = await registrationApprovalModel
    .find({ $or: clauses, lifecycleStatus: { $ne: 'pending_deletion' } })
    .toArray()
    .catch(() => [])

  if (!approvals.length) {
    return !envFlag('AUTH_ALLOW_MISSING_ACCOUNT_RECORD', false)
  }

  const hasApprovedActive = approvals.some((approval) => {
    const status = String(approval?.status || '').trim().toLowerCase()
    return status === 'approved' && approval?.active !== false
  })

  return !hasApprovedActive
}

function readCookie(req, name) {
  const raw = req.get('cookie') || ''
  const match = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))
  if (!match) return ''
  try {
    return decodeURIComponent(match.slice(name.length + 1))
  } catch {
    return match.slice(name.length + 1)
  }
}

export async function requireAdmin(req, res, next) {
  const header = req.get('authorization') || ''
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7) : ''
  const cookieToken = readCookie(req, 'admin_session')
  const token = cookieToken || bearerToken

  try {
    const session = await getAdminSession(token)
    if (!session) {
      void recordSecurityEventForRequest(req, {
        category: 'auth',
        event: 'admin_session_denied',
        outcome: 'denied',
        reasonCode: 'session_missing',
      })
      return res.status(401).json({
        error: 'Admin session expired. Please log in again.',
        requestId: req.requestId,
      })
    }

    req.admin = session
    req.adminToken = token
    return next()
  } catch (error) {
    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'admin_session_invalid',
      outcome: 'error',
    })
    return next(error)
  }
}

const MFA_EXEMPT_PATHS = new Set([
  '/admin/login',
  '/admin/mfa/verify',
  '/admin/accounts/accept-invite',
  '/admin/mfa/enroll',
  '/admin/mfa/confirm',
  '/admin/me',
  '/admin/password/change',
  '/admin/logout',
  '/admin/logout-all',
  '/admin/session/rotate',
])

export function requireMfaEnrolled(req, res, next) {
  if (!req.admin) return next()
  const role = String(req.admin.role || '').toLowerCase()
  const privileged = role === 'owner' || role === 'admin'
  if (!privileged) return next()
  if (req.admin.mfaEnabled === true) return next()

  const path = String(req.originalUrl || req.url || req.path || '').split('?')[0]
  const normalized = path.replace(/^\/api/, '')
  if (MFA_EXEMPT_PATHS.has(normalized) || MFA_EXEMPT_PATHS.has(path)) return next()

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'admin_mfa_enrollment_required',
    outcome: 'denied',
  })
  return res.status(403).json({
    error: 'Multi-factor authentication enrollment is required before accessing this resource.',
    requestId: req.requestId,
  })
}

export function requirePermission(permission) {
  const required = String(permission || '').trim()
  if (!required) throw new Error('A permission name is required.')

  return function requirePermissionForAdmin(req, res, next) {
    const permissions = Array.isArray(req.admin?.permissions) ? req.admin.permissions : []
    if (!permissions.includes('*') && !permissions.includes(required)) {
      void recordSecurityEventForRequest(req, {
        category: 'auth',
        event: 'admin_permission_denied',
        outcome: 'denied',
        reasonCode: required,
      })
      return res.status(403).json({
        error: 'You do not have permission to perform this action.',
        requestId: req.requestId,
      })
    }

    return next()
  }
}

// Signup files its pending registration right after the account is created, before the
// emailed verification link is opened. The request only records a pending request for the
// token's own identity, so this route may opt out of the verified-email requirement.
export function allowUnverifiedEmail(req, res, next) {
  req.authAllowUnverifiedEmail = true
  next()
}

export async function requireFirebaseUser(req, res, next) {
  const requireEmailVerification =
    req.authAllowUnverifiedEmail !== true && envFlagEnabled('FIREBASE_REQUIRE_EMAIL_VERIFIED', true)
  const header = req.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''

  if (!token) {
    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'firebase_token_missing',
      outcome: 'denied',
    })
    return res.status(401).json({ error: 'Login session is required.', requestId: req.requestId })
  }

  try {
    const decoded = await verifyFirebaseIdToken(token, { requireEmailVerification })
    const uid = decoded.uid || ''
    const email = String(decoded.email || '').trim().toLowerCase()

    // Block deactivated and unapproved accounts unless explicitly disabled or
    // the path is exempt (registration / status / self-service lookups). Both
    // checks run together to save a queue of database reads.
    const checkAccountState =
      !req.authAllowUnverifiedEmail && !isExemptFromAccountState(req)
    const blockInactive =
      checkAccountState && envFlagEnabled('AUTH_BLOCK_INACTIVE_ACCOUNTS', true)
    const blockUnapproved =
      checkAccountState && envFlagEnabled('AUTH_BLOCK_UNAPPROVED_ACCOUNTS', true)

    if (blockInactive || blockUnapproved) {
      const [inactive, unapproved] = await Promise.all([
        blockInactive ? findInactiveAccountState(uid, email) : Promise.resolve(false),
        blockUnapproved ? findUnapprovedAccountState(uid, email) : Promise.resolve(false),
      ])

      if (inactive) {
        void recordSecurityEventForRequest(req, {
          category: 'auth',
          event: 'firebase_account_inactive',
          outcome: 'denied',
        })
        return res.status(403).json({
          error: 'This account is deactivated. Please contact support.',
          requestId: req.requestId,
        })
      }

      // Pending/rejected registrations (or identities with no registration
      // record when not allowed) are denied.
      if (unapproved) {
        void recordSecurityEventForRequest(req, {
          category: 'auth',
          event: 'firebase_account_unapproved',
          outcome: 'denied',
        })
        return res.status(403).json({
          error: 'This account is not approved yet. Please contact support.',
          requestId: req.requestId,
        })
      }
    }

    req.firebaseUser = { uid, email }
    next()
  } catch {
    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'firebase_token_invalid',
      outcome: 'denied',
    })
    return res.status(401).json({
      error: 'Invalid or expired login session.',
      requestId: req.requestId,
    })
  }
}
