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

function exemptPaths() {
  const configured = String(process.env.AUTH_STATE_EXEMPT_PATHS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const defaults = ['/approvals/register', '/approvals/status', '/approvals/institute-account-exists', '/v1/auth/me']
  return new Set([...defaults, ...configured])
}

function isExemptFromAccountState(req) {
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

async function findInactiveAccountState(uid, email) {
  const clauses = identityClauses(uid, email)
  if (!clauses.length) return false

  const filter = { active: false, $or: clauses }

  const [inactiveApproval, inactiveProfile] = await Promise.all([
    registrationApprovalModel.findOne({ ...filter, lifecycleStatus: { $ne: 'pending_deletion' } }),
    profilesModel.findOne(filter),
  ])

  return Boolean(inactiveApproval || inactiveProfile)
}

export async function requireAdmin(req, res, next) {
  const header = req.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''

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

    // Block deactivated accounts everywhere unless explicitly disabled or the
    // path is exempt (registration / status / self-service lookups).
    if (
      envFlagEnabled('AUTH_BLOCK_INACTIVE_ACCOUNTS', true) &&
      !req.authAllowUnverifiedEmail &&
      !isExemptFromAccountState(req) &&
      (await findInactiveAccountState(uid, email))
    ) {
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
