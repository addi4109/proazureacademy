import { logStructured } from '../lib/redactedLogger.js'

export function requestLogger(req, res, next) {
  const startedAt = Date.now()

  res.on('finish', () => {
    logStructured('info', 'http_request', req, {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
    })
  })

  next()
}
