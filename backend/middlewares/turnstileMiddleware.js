import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const VERIFICATION_TIMEOUT_MS = 8000
const ALLOWED_ACTIONS = new Set(['admin_login', 'user_login', 'user_register'])

function isPlaceholder(value) {
  return !value || /<[^>]+>/.test(value)
}

function getToken(req) {
  const bodyToken = req.body?.['cf-turnstile-response'] ?? req.body?.turnstileToken
  const headerToken = req.get('cf-turnstile-response')

  return String(bodyToken || headerToken || '').trim()
}

function clientError(res, req, status, error) {
  return res.status(status).json({ error, requestId: req.requestId })
}

function auditCaptcha(req, event, reasonCode, outcome = 'denied') {
  void recordSecurityEventForRequest(req, {
    category: 'captcha',
    event,
    outcome,
    reasonCode,
  })
}

export function verifyTurnstile(action) {
  const expectedAction = String(action || '').trim()
  if (!ALLOWED_ACTIONS.has(expectedAction)) {
    throw new Error('A valid Turnstile action is required.')
  }

  return async function verifyTurnstileForAction(req, res, next) {
    const secret = config.turnstileSecretKey || ''
    const token = getToken(req)

    if (isPlaceholder(secret)) {
      auditCaptcha(req, 'captcha_failed', 'captcha_not_configured', 'unavailable')
      return clientError(res, req, 503, 'CAPTCHA verification is not configured.')
    }

    if (!token) {
      auditCaptcha(req, 'captcha_failed', 'token_missing')
      return clientError(
        res,
        req,
        400,
        'CAPTCHA token is missing. Please complete the security check.',
      )
    }

    try {
      const payload = new URLSearchParams()
      payload.append('secret', secret)
      payload.append('response', token)

      const remoteip = req.ip
      if (remoteip) payload.append('remoteip', remoteip)

      const verificationResponse = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'X-Request-Id': String(req.requestId || ''),
        },
        body: payload,
        signal: AbortSignal.timeout(VERIFICATION_TIMEOUT_MS),
      })

      const result = await verificationResponse.json().catch(() => null)

      if (!result) {
        throw Object.assign(
          new Error('Siteverify returned an invalid response.'),
          { status: 502, details: `status=${verificationResponse.status}` },
        )
      }

      if (!verificationResponse.ok && result.success !== true) {
        throw Object.assign(new Error('Siteverify rejected the request.'), {
          status: 502,
          details: `status=${verificationResponse.status}`,
        })
      }

      const errorCodes = Array.isArray(result['error-codes']) ? result['error-codes'] : []

      if (result.success !== true) {
        const hasConfigurationError = errorCodes.some((code) =>
          ['missing-input-secret', 'invalid-input-secret'].includes(code),
        )

        if (hasConfigurationError) {
          auditCaptcha(req, 'captcha_failed', 'captcha_configuration_error', 'unavailable')
          return clientError(res, req, 503, 'CAPTCHA verification is not configured correctly.')
        }

        const hasExpiredToken = errorCodes.some((code) =>
          ['timeout-or-duplicate', 'expired'].includes(code),
        )

        if (hasExpiredToken) {
          auditCaptcha(req, 'captcha_failed', 'captcha_expired')
          return clientError(
            res,
            req,
            400,
            'CAPTCHA token has expired or was already used. Please complete the security check again.',
          )
        }

        if (errorCodes.includes('internal-error')) {
          auditCaptcha(req, 'captcha_failed', 'captcha_internal_error', 'unavailable')
          return clientError(
            res,
            req,
            503,
            'CAPTCHA verification is temporarily unavailable. Please try again.',
          )
        }

        auditCaptcha(req, 'captcha_failed', 'captcha_verification_failed')
        return clientError(
          res,
          req,
          400,
          'CAPTCHA verification failed. Please complete the security check again.',
        )
      }

      const resultAction = String(result.action || '').trim()
      if (resultAction !== expectedAction) {
        auditCaptcha(req, 'captcha_mismatch', 'action_mismatch')
        logServerError(
          'turnstile_action_mismatch',
          { status: 403, details: `expected=${expectedAction}` },
          req,
        )
        return clientError(
          res,
          req,
          403,
          'CAPTCHA verification failed. Please complete the security check again.',
        )
      }

      const isProduction = String(process.env.NODE_ENV || '').toLowerCase() === 'production'
      const devHosts = isProduction ? [] : ['localhost', '127.0.0.1']
      const allowedHostnames = [
        ...new Set([
          ...(config.turnstileHostnames || []),
          ...devHosts,
        ].map((host) => String(host || '').trim().toLowerCase()).filter(Boolean)),
      ]
      if (allowedHostnames.length) {
        const hostname = String(result.hostname || '').trim().toLowerCase()
        if (!hostname || !allowedHostnames.includes(hostname)) {
          auditCaptcha(req, 'captcha_mismatch', 'hostname_mismatch')
          return clientError(res, req, 403, 'CAPTCHA hostname is not allowed.')
        }
      }

      req.turnstile = {
        action: resultAction,
        challengeTs: result.challenge_ts || '',
        hostname: result.hostname || '',
        errorCodes,
      }

      return next()
    } catch (error) {
      auditCaptcha(req, 'captcha_verification_failure', 'verification_error', 'error')
      logServerError('turnstile_verification_error', error, req)
      return clientError(
        res,
        req,
        503,
        'Could not verify CAPTCHA right now. Please try again.',
      )
    }
  }
}
