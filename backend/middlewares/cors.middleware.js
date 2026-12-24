import { config } from '../config.js'

function requestOrigin(req) {
  return String(req.get?.('origin') || req.headers?.origin || '').trim().replace(/\/+$/, '')
}

function appendVary(res, value) {
  const current = String(res.getHeader?.('Vary') || '')
  if (!current) return res.setHeader('Vary', value)
  if (current.toLowerCase().includes(value.toLowerCase())) return undefined
  return res.setHeader('Vary', `${current}, ${value}`)
}

function denyPreflight(res, req) {
  return res.status(403).json({ error: 'Origin not allowed.', requestId: req.requestId })
}

export function corsMiddleware(req, res, next) {
  const origin = requestOrigin(req)
  if (!origin) {
    // Express answers OPTIONS with an implicit 200 that has no CORS headers.
    // Never let that response exist: a proxy can cache it and then serve it
    // to a browser preflight, which fails the CORS check.
    if (req.method === 'OPTIONS') return res.status(204).end()
    return next()
  }

  const allowed = config.corsAllowedOrigins.includes(origin)
  if (!allowed) {
    if (req.method === 'OPTIONS') return denyPreflight(res, req)
    return next()
  }

  res.setHeader('Access-Control-Allow-Origin', origin)
  appendVary(res, 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Request-Id,X-CSRF-Token')
  res.setHeader('Access-Control-Max-Age', String(config.corsMaxAge))
  if (config.corsAllowCredentials) res.setHeader('Access-Control-Allow-Credentials', 'true')

  if (req.method === 'OPTIONS') return res.status(204).end()
  return next()
}
