import { getSecurityTelemetrySnapshot } from '../lib/securityTelemetry.js'

const statusCounters = {
  401: 'status_401',
  403: 'status_403',
  429: 'status_429',
  500: 'status_500',
}

const eventCounters = [
  'admin_change',
  'upload_failure',
  'auth_failure',
  'approval',
  'deletion',
  'certificate',
  'quiz',
]

function renderCounter(lines, name, help, value) {
  lines.push(`# HELP ${name} ${help}`)
  lines.push(`# TYPE ${name} counter`)
  lines.push(`${name} ${Number(value) || 0}`)
}

function renderMetrics(snapshot) {
  const counters = snapshot.counters || {}
  const lines = []

  renderCounter(
    lines,
    'security_telemetry_requests_total',
    'Total requests observed by security telemetry',
    counters.total_requests,
  )

  for (const [status, key] of Object.entries(statusCounters)) {
    lines.push('# HELP security_telemetry_status_total Responses by tracked status code')
    lines.push('# TYPE security_telemetry_status_total counter')
    lines.push(`security_telemetry_status_total{status="${status}"} ${Number(counters[key]) || 0}`)
  }

  for (const event of eventCounters) {
    lines.push('# HELP security_telemetry_events_total Security events observed by telemetry')
    lines.push('# TYPE security_telemetry_events_total counter')
    lines.push(`security_telemetry_events_total{event="${event}"} ${Number(counters[event]) || 0}`)
  }

  const alerts = Array.isArray(snapshot.alerts) ? snapshot.alerts : []
  const ruleCounts = new Map()
  for (const alert of alerts) {
    const rule = /^[a-z0-9_]+$/.test(alert.rule) ? alert.rule : 'unknown'
    ruleCounts.set(rule, (ruleCounts.get(rule) || 0) + 1)
  }

  lines.push('# HELP security_telemetry_alerts_total Total telemetry alerts emitted')
  lines.push('# TYPE security_telemetry_alerts_total counter')
  lines.push(`security_telemetry_alerts_total ${alerts.length}`)

  lines.push('# HELP security_telemetry_rule_alerts_total Telemetry alerts by rule')
  lines.push('# TYPE security_telemetry_rule_alerts_total counter')
  for (const [rule, count] of [...ruleCounts.entries()].sort()) {
    lines.push(`security_telemetry_rule_alerts_total{rule="${rule}"} ${count}`)
  }

  return `${lines.join('\n')}\n`
}

export function registerObservabilityRoutes(router, requireAdmin) {
  router.get('/v1/health', (req, res) => {
    res.status(200).json({
      ok: true,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    })
  })

  router.get('/v1/metrics', requireAdmin, (req, res) => {
    res.type('text/plain; version=0.0.4; charset=utf-8').send(renderMetrics(getSecurityTelemetrySnapshot()))
  })
}
