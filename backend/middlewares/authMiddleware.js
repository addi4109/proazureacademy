import { verifyFirebaseIdToken } from '../lib/firebaseAdmin.js'
import { getAdminSession } from '../services/authService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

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
  const requireEmailVerification = req.authAllowUnverifiedEmail !== true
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
    req.firebaseUser = {
      uid: decoded.uid || '',
      email: String(decoded.email || '').trim().toLowerCase(),
    }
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
