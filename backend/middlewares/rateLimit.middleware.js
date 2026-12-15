import { config } from '../config.js'
import { rateLimitBuckets } from '../models/rateLimitModel.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

function getClientIp(req) {
  const cf = req.headers?.['cf-connecting-ip']
  if (cf) return String(cf).trim()
  const real = req.headers?.['x-real-ip']
  if (real) return String(real).trim()
  const forwarded = req.headers?.['x-forwarded-for']
  if (forwarded) return String(forwarded).split(',')[0].trim()
  return String(req.ip || req.socket?.remoteAddress || 'unknown')
}

function positiveNumber(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function createRateLimit({
  name,
  windowMs = 60_000,
  max = 60,
  message = 'Too many requests.',
  collection = rateLimitBuckets,
}) {
  const limitName = String(name || '').trim()
  const limitWindow = positiveNumber(windowMs, 60_000)
  const limitMax = positiveNumber(max, 60)

  if (!limitName) throw new Error('A rate limit name is required.')

  return async function rateLimit(req, res, next) {
    const now = Date.now()
    const ip = getClientIp(req)
    const windowStart = Math.floor(now / limitWindow) * limitWindow
    const resetAt = windowStart + limitWindow
    const bucketId = `${limitName}:${ip}:${windowStart}`

    try {
      const result = await collection.findOneAndUpdate(
        { _id: bucketId },
        {
          $inc: { count: 1 },
          $setOnInsert: {
            name: limitName,
            key: `${limitName}:${ip}`,
            resetAt: new Date(resetAt),
            expiresAt: new Date(resetAt),
            createdAt: new Date(now),
          },
        },
        { upsert: true, returnDocument: 'after' },
      )

      const bucket = result?.value ?? result
      const count = Number(bucket?.count) || 1
      const remaining = Math.max(0, limitMax - count)

      res.setHeader('RateLimit-Limit', String(limitMax))
      res.setHeader('RateLimit-Remaining', String(remaining))
      res.setHeader('RateLimit-Reset', String(Math.ceil(resetAt / 1000)))

      if (count > limitMax) {
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil((resetAt - now) / 1000))))
        void recordSecurityEventForRequest(req, {
          category: 'rate_limit',
          event: 'rate_limited',
          outcome: 'denied',
          reasonCode: limitName,
        })
        return res.status(429).json({
          error: message,
          requestId: req.requestId,
        })
      }

      return next()
    } catch (error) {
      return next(error)
    }
  }
}

export const apiRateLimit = createRateLimit({
  name: 'api-v2',
  windowMs: 15 * 60_000,
  max: 1200,
  message: 'Too many requests. Please try again later.',
})

export const imageRateLimit = createRateLimit({
  name: 'image',
  windowMs: 15 * 60_000,
  max: 10000,
  message: 'Too many image requests. Please try again later.',
})

export const authRateLimit = createRateLimit({
  name: 'auth',
  windowMs: 15 * 60_000,
  max: 20,
  message: 'Too many authentication attempts. Please try again later.',
})

export const adminLoginRateLimit = createRateLimit({
  name: 'admin-login',
  windowMs: config.adminLoginWindowMs,
  max: config.adminLoginIpMax,
  message: 'Too many administrator login attempts. Please try again later.',
})

export const adminMfaRateLimit = createRateLimit({
  name: 'admin-mfa',
  windowMs: config.adminLoginWindowMs,
  max: Math.max(10, config.adminLoginIpMax * 2),
  message: 'Too many administrator verification attempts. Please try again later.',
})

export const adminSetupRateLimit = createRateLimit({
  name: 'admin-setup',
  windowMs: config.adminLoginWindowMs,
  max: Math.max(20, config.adminLoginIpMax * 2),
  message: 'Too many administrator setup attempts. Please try again later.',
})

export const registrationRateLimit = createRateLimit({
  name: 'registration',
  windowMs: 15 * 60_000,
  max: 30,
  message: 'Too many registration attempts. Please try again later.',
})

export const statusRateLimit = createRateLimit({
  name: 'approval-status',
  windowMs: 60_000,
  max: 60,
  message: 'Too many status requests. Please try again later.',
})

export const passwordResetRequestRateLimit = createRateLimit({
  name: 'password-reset-request',
  windowMs: 15 * 60_000,
  max: 5,
  message: 'Too many password reset requests. Please try again later.',
})

export const verificationEmailRateLimit = createRateLimit({
  name: 'verification-email',
  windowMs: 15 * 60_000,
  max: 5,
  message: 'Too many verification email requests. Please try again later.',
})

export const passwordResetConfirmRateLimit = createRateLimit({
  name: 'password-reset-confirm',
  windowMs: 15 * 60_000,
  max: 10,
  message: 'Too many password reset attempts. Please try again later.',
})

export const notificationRateLimit = createRateLimit({
  name: 'notification',
  windowMs: 15 * 60_000,
  max: 10,
  message: 'Too many notification requests. Please try again later.',
})
