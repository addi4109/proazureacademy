import crypto from 'node:crypto'
import { config } from '../config.js'

function readCookie(req, name) {
  const raw = req.get('cookie') || ''
  const match = raw.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${name}=`))
  if (!match) return ''
  try { return decodeURIComponent(match.slice(name.length + 1)) } catch { return match.slice(name.length + 1) }
}

function appendSetCookie(res, value) {
  const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, value])
  } else if (existing) {
    res.setHeader('Set-Cookie', [existing, value])
  } else {
    res.setHeader('Set-Cookie', value)
  }
}

export function issueCsrfToken(res) {
  const token = crypto.randomBytes(32).toString('hex')
  const maxAge = Math.floor((Number(config.adminSessionTtlMs) || 8 * 60 * 60 * 1000) / 1000)
  const parts = [
    `csrf_token=${token}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    `SameSite=${config.csrfCookieSameSite}`,
  ]
  if (config.cookieSecure) parts.push('Secure')
  appendSetCookie(res, parts.join('; '))
  return token
}

export function clearCsrfToken(res) {
  const parts = [
    'csrf_token=',
    'Path=/',
    'Max-Age=0',
    `SameSite=${config.csrfCookieSameSite}`,
  ]
  if (config.cookieSecure) parts.push('Secure')
  appendSetCookie(res, parts.join('; '))
}

export function csrfProtection(req, res, next) {
  const method = String(req.method || '').toUpperCase()
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next()

  // Authentication endpoints must remain reachable even when a stale admin
  // session cookie survives a closed tab, otherwise login is blocked by a
  // missing/expired CSRF token.
  const path = String(req.path || req.originalUrl || '')
  if (/\/admin\/(login|mfa\/verify)$/.test(path)) return next()

  // Bearer-token auth is immune to CSRF; only cookie-based sessions need it.
  const authHeader = String(req.get('authorization') || '')
  if (authHeader.startsWith('Bearer ')) return next()

  // Only enforce CSRF for admin routes. Public routes (register, login, etc.)
  // never need CSRF, even if an admin_session cookie happens to be present.
  if (!/\/admin(\/|$)/.test(path)) return next()

  // Only enforce when cookie-based admin session is used.
  const hasSessionCookie = Boolean(readCookie(req, 'admin_session'))
  if (!hasSessionCookie) return next()

  const cookieToken = readCookie(req, 'csrf_token')
  const headerToken = String(req.get('x-csrf-token') || '').trim()
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'CSRF token missing or invalid.', requestId: req.requestId })
  }
  return next()
}