import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import {
  resetPasswordWithToken,
  requestPasswordReset,
  validateNewPassword,
  RESET_STATUS,
} from '../services/passwordResetService.js'

const GENERIC_REQUEST_MESSAGE =
  'If an account exists for that email address, a password reset link has been sent.'

const INVALID_LINK_MESSAGE =
  'This reset link is invalid or has already been used. Please request a new one.'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export async function forgotPassword(req, res) {
  const email = normalizeEmail(req.body?.email)

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'password_reset_requested',
    outcome: 'attempted',
    reasonCode: email ? 'email_provided' : 'email_missing',
  })

  // Never surface whether the address exists, whether mail is configured, or
  // whether delivery succeeded.
  await requestPasswordReset(email).catch(() => undefined)

  return res.json({ ok: true, message: GENERIC_REQUEST_MESSAGE })
}

export async function resetPassword(req, res) {
  const token = String(req.body?.token || '').trim()
  const password = String(req.body?.password || '')

  const passwordError = validateNewPassword(password)
  if (passwordError) {
    return res.status(400).json({ error: passwordError, requestId: req.requestId })
  }

  let result
  try {
    result = await resetPasswordWithToken(token, password)
  } catch {
    return res.status(500).json({
      error: 'Could not reset your password right now. Please try again.',
      requestId: req.requestId,
    })
  }

  if (result.status === RESET_STATUS.EXPIRED) {
    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'password_reset_failed',
      outcome: 'denied',
      reasonCode: 'token_expired',
    })
    return res.status(400).json({
      error: 'This reset link has expired. Please request a new one.',
      requestId: req.requestId,
    })
  }

  if (result.status !== RESET_STATUS.SUCCESS) {
    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'password_reset_failed',
      outcome: 'denied',
      reasonCode: 'token_invalid',
    })
    return res.status(400).json({ error: INVALID_LINK_MESSAGE, requestId: req.requestId })
  }

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'password_reset_completed',
    outcome: 'success',
  })

  return res.json({
    ok: true,
    message: 'Your password has been reset. You can now log in with your new password.',
  })
}
