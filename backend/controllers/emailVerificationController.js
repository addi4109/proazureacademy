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

// Firebase limits generateEmailVerificationLink to roughly one call per minute
// per email address. Cache the last generated link so a quick "resend" reuses
// it instead of hitting that limit (which surfaces as auth/internal-error).
const verificationLinkCache = new Map()
const VERIFICATION_LINK_TTL_MS = 90_000

function getCachedVerificationLink(email) {
  const entry = verificationLinkCache.get(email)
  if (!entry) return ''
  if (Date.now() - entry.createdAt > VERIFICATION_LINK_TTL_MS) {
    verificationLinkCache.delete(email)
    return ''
  }
  return entry.url
}

function setCachedVerificationLink(email, url) {
  verificationLinkCache.set(email, { url, createdAt: Date.now() })
  setTimeout(() => {
    const entry = verificationLinkCache.get(email)
    if (entry && entry.url === url) verificationLinkCache.delete(email)
  }, VERIFICATION_LINK_TTL_MS)
}

// Firebase returns a handler URL on its own domain. Extract the oobCode and
// build a direct link to the frontend so the email button opens our domain.
function buildDirectVerificationUrl(firebaseUrl) {
  try {
    const parsed = new URL(String(firebaseUrl || '').trim())
    const oobCode = parsed.searchParams.get('oobCode')
    if (!oobCode) return String(firebaseUrl || '').trim()
    const frontendBase = String(config.frontendUrl || '').trim().replace(/\/+$/, '')
    return `${frontendBase}/verify-email?mode=verifyEmail&oobCode=${encodeURIComponent(oobCode)}`
  } catch {
    return String(firebaseUrl || '').trim()
  }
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

    let verificationUrl = ''
    try {
      const firebaseUrl = await generateFirebaseEmailVerificationLink(email, actionCodeSettings)
      verificationUrl = buildDirectVerificationUrl(firebaseUrl)
      setCachedVerificationLink(email, verificationUrl)
    } catch (error) {
      const cached = getCachedVerificationLink(email)
      if (cached) {
        verificationUrl = cached
      } else {
        throw error
      }
    }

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