import * as redactedLogger from '../lib/redactedLogger.js'
import { securityTelemetry, evaluateTelemetryAlerts } from '../lib/securityTelemetry.js'

function logStructured(alert) {
  const fields = {
    category: alert.event,
    count: alert.count,
    correlationId: alert.timestamp,
    outcome: String(alert.threshold),
    reasonCode: String(alert.windowMs),
  }

  if (typeof redactedLogger.logStructured === 'function') {
    redactedLogger.logStructured(
      'warn',
      alert.rule,
      { requestId: alert.requestId },
      fields,
    )
  }

  console.warn(JSON.stringify(alert))
}

export function securityTelemetryMiddleware(req, res, next) {
  res.on('finish', () => {
    securityTelemetry.recordRequest(req)
    securityTelemetry.recordStatus(res.statusCode, req)

    const auditEvents = Array.isArray(req.auditEvents) ? req.auditEvents : []
    for (const event of auditEvents) {
      securityTelemetry.recordEvent(event, req)
    }

    for (const alert of evaluateTelemetryAlerts()) {
      logStructured(alert)
    }
  })

  next()
}
