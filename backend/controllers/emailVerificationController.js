import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import {
  generateFirebaseEmailVerificationLink,
  getFirebaseUser,
} from '../lib/firebaseAdmin.js'
import { sendEmailVerificationEmail } from '../services/mailService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export async function sendVerificationEmail(req, res) {
  const email = normalizeEmail(req.firebaseUser?.email)
  const uid = String(req.firebaseUser?.uid || '').trim()

  if (!email || !uid) {
    return res.status(400).json({ error: 'Authenticated account is required.', requestId: req.requestId })
  }

  void recordSecurityEventForRequest(req, {
    category: 'auth',
    event: 'verification_email_requested',
    outcome: 'attempted',
  })

  try {
    let name = ''
    try {
      const userRecord = await getFirebaseUser(uid)
      name = String(userRecord?.displayName || '').trim()
    } catch {
      name = ''
    }

    const actionCodeSettings = {
      url: `${config.frontendUrl}/verify-email`,
      handleCodeInApp: false,
    }

    const verificationUrl = await generateFirebaseEmailVerificationLink(email, actionCodeSettings)

    await sendEmailVerificationEmail({ to: email, verificationUrl, name })

    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'verification_email_sent',
      outcome: 'success',
    })

    return res.json({
      ok: true,
      message: `A verification link has been sent to ${email}.`,
    })
  } catch (error) {
    logServerError('verification_email_failed', {
      name: error?.name || 'Error',
      code: error?.code || '',
      message: error?.message || 'Could not send verification email.',
    })

    void recordSecurityEventForRequest(req, {
      category: 'auth',
      event: 'verification_email_failed',
      outcome: 'error',
    })

    return res.status(500).json({
      error: 'Could not send the verification email right now. Please try again.',
      requestId: req.requestId,
    })
  }
}