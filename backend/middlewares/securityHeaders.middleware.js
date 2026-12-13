import crypto from 'node:crypto'

export function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site')

  const forwardedProtocol = String(req.get('x-forwarded-proto') || '').split(',')[0].trim()
  if (req.secure || forwardedProtocol === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  }

  next()
}

export function requestIdMiddleware(req, res, next) {
  const incoming = req.get('x-request-id')
  const requestId = incoming && /^[a-zA-Z0-9._-]{1,128}$/.test(incoming)
    ? incoming
    : crypto.randomUUID()

  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  next()
}
