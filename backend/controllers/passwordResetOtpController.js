import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import {
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  OTP_VERIFY_STATUS,
} from '../services/passwordResetOtpService.js'

const GENERIC_REQUEST_MESSAGE =
  'If an account exists for that email address, a password reset code has been sent.'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export async function sendOtp(req, res) {
  const email = normalizeEmail(req.body?.email)

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'password_reset_otp_requested',
    outcome: 'attempted',
    reasonCode: email ? 'email_provided' : 'email_missing',
  })

  await requestPasswordResetOtp(email).catch(() => undefined)

  return res.json({ ok: true, message: GENERIC_REQUEST_MESSAGE })
}

export async function verifyOtp(req, res) {
  const email = normalizeEmail(req.body?.email)
  const otp = String(req.body?.otp || '').trim()

  let result
  try {
    result = await verifyPasswordResetOtp(email, otp)
  } catch {
    return res.status(500).json({
      error: 'Could not verify the code right now. Please try again.',
      requestId: req.requestId,
    })
  }

  if (result.status === OTP_VERIFY_STATUS.EXPIRED) {
    return res.status(400).json({ error: 'This code has expired. Please request a new one.', requestId: req.requestId })
  }
  if (result.status === OTP_VERIFY_STATUS.LOCKED) {
    return res.status(400).json({ error: 'Too many incorrect attempts. Please request a new code.', requestId: req.requestId })
  }
  if (result.status !== OTP_VERIFY_STATUS.SUCCESS) {
    return res.status(400).json({ error: 'Invalid verification code.', requestId: req.requestId })
  }

  return res.json({ ok: true, resetToken: result.resetToken })
}
