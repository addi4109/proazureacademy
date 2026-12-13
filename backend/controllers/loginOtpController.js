import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import {
  requestLoginOtp,
  verifyLoginOtp,
  LOGIN_OTP_STATUS,
} from '../services/loginOtpService.js'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function getBearerToken(req) {
  const header = String(req.headers?.authorization || '')
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : ''
}

export async function sendLoginOtp(req, res) {
  const idToken = getBearerToken(req)

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'login_otp_requested',
    outcome: 'attempted',
    reasonCode: idToken ? 'token_provided' : 'token_missing',
  })

  try {
    const result = await requestLoginOtp(idToken)
    return res.json({
      ok: true,
      message: 'A verification code has been sent to your email.',
      email: result.email,
      expiresIn: result.expiresIn,
      challengeToken: result.challengeToken || '',
      resent: result.resent === true,
    })
  } catch (error) {
    const code = String(error?.code || '')
    if (code === 'missing_token' || code === 'invalid_token' || code === 'firebase_not_configured') {
      return res.status(401).json({ error: 'Your login session expired. Please log in again.', requestId: req.requestId })
    }
    if (code === 'email_not_verified') {
      return res.status(403).json({ error: error.message, requestId: req.requestId })
    }
    if (code === 'rate_limited') {
      return res.status(429).json({ error: error.message, requestId: req.requestId })
    }
    if (code === 'email_delivery_failed') {
      return res.status(500).json({ error: error.message, requestId: req.requestId })
    }
    return res.status(400).json({ error: 'Could not send the verification code. Please try again.', requestId: req.requestId })
  }
}

export async function verifyLoginOtpHandler(req, res) {
  const email = normalizeEmail(req.body?.email)
  const otp = String(req.body?.otp || '').trim()
  const challengeToken = String(req.body?.challengeToken || '').trim()

  let result
  try {
    result = await verifyLoginOtp(email, otp, challengeToken)
  } catch {
    return res.status(500).json({
      error: 'Could not verify the code right now. Please try again.',
      requestId: req.requestId,
    })
  }

  if (result.status === LOGIN_OTP_STATUS.EXPIRED) {
    return res.status(400).json({ error: 'This code has expired. Please request a new one.', requestId: req.requestId })
  }
  if (result.status === LOGIN_OTP_STATUS.LOCKED) {
    return res.status(400).json({ error: 'Too many incorrect attempts. Please request a new code.', requestId: req.requestId })
  }
  if (result.status !== LOGIN_OTP_STATUS.SUCCESS) {
    return res.status(400).json({ error: 'Invalid verification code.', requestId: req.requestId })
  }

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'login_otp_verified',
    outcome: 'success',
  })

  return res.json({ ok: true, customToken: result.customToken })
}
