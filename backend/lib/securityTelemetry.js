import { config } from '../config.js'

const EVENT_NAMES = Object.freeze([
  'admin_change',
  'upload_failure',
  'auth_failure',
  'approval',
  'deletion',
  'certificate',
  'quiz',
])

const STATUS_COUNTERS = Object.freeze({
  401: 'status_401',
  403: 'status_403',
  429: 'status_429',
  500: 'status_500',
})

const COUNTER_NAMES = new Set([
  ...Object.values(STATUS_COUNTERS),
  'total_requests',
  ...EVENT_NAMES,
])

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/

const DEFAULT_THRESHOLDS = Object.freeze({
  status401403: 10,
  status429: 5,
  status500: 5,
  adminChange: 3,
  uploadFailure: 3,
})

const ALERT_RULES = Object.freeze([
  { rule: 'status_401_403', event: 'status_401_403', thresholdKey: 'status401403', counters: ['status_401', 'status_403'] },
  { rule: 'status_429', event: 'status_429', thresholdKey: 'status429', counters: ['status_429'] },
  { rule: 'status_500', event: 'status_500', thresholdKey: 'status500', counters: ['status_500'] },
  { rule: 'admin_change', event: 'admin_change', thresholdKey: 'adminChange', counters: ['admin_change'] },
  { rule: 'upload_failure', event: 'upload_failure', thresholdKey: 'uploadFailure', counters: ['upload_failure'] },
])

const AUDIT_EVENT_MAP = Object.freeze({
  admin_session_denied: 'auth_failure',
  admin_session_invalid: 'auth_failure',
  firebase_token_missing: 'auth_failure',
  firebase_token_invalid: 'auth_failure',
  captcha_failed: 'auth_failure',
  captcha_mismatch: 'auth_failure',
  captcha_verification_failure: 'auth_failure',
  auth_context_denied: 'auth_failure',
  admin_login_failure: 'auth_failure',
  admin_login_success: 'admin_change',
  admin_logout: 'admin_change',
  admin_logout_all: 'admin_change',
  role_changed: 'admin_change',
  account_activated: 'admin_change',
  account_deactivated: 'admin_change',
  user_activated: 'admin_change',
  user_deactivated: 'admin_change',
  upload_rejected: 'upload_failure',
  registration_created: 'approval',
  registration_approved: 'approval',
  registration_rejected: 'approval',
  user_deletion_requested: 'deletion',
  document_delete: 'deletion',
  certificate_issued: 'certificate',
  certificate_verified: 'certificate',
  certificate_verify_invalid: 'certificate',
  quiz_submitted: 'quiz',
  quiz_rejected: 'quiz',
})

function positiveInteger(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function normalizeNow(value) {
  if (value instanceof Date) return value.getTime()
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : Date.now()
}

function clockFrom(now) {
  if (typeof now === 'function') return () => normalizeNow(now())
  if (now !== undefined && now !== null) {
    if (typeof now.now === 'function') return () => normalizeNow(now.now())
    return () => normalizeNow(now)
  }
  return () => Date.now()
}

function safeRequestId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value)
  return SAFE_REQUEST_ID.test(text) ? text : null
}

function normalizeEventName(value) {
  if (typeof value === 'number' && STATUS_COUNTERS[value]) return STATUS_COUNTERS[value]
  if (typeof value !== 'string') return null
  const name = value.trim().toLowerCase().replace(/[\s.-]+/g, '_')
  if (COUNTER_NAMES.has(name)) return name
  return AUDIT_EVENT_MAP[name] || null
}

function eventNameFrom(event, fields) {
  const candidates = []

  if (typeof event === 'number') candidates.push(event)
  if (typeof event === 'string') candidates.push(event)
  if (event && typeof event === 'object') {
    candidates.push(event.event, event.securityEvent, event.category)
  }
  if (fields && typeof fields === 'object') candidates.push(fields.event)

  for (const candidate of candidates) {
    const name = normalizeEventName(candidate)
    if (name) return name
  }

  return null
}

function defaultThresholds() {
  return {
    status401403: positiveInteger(
      config.securityAlert401403Threshold,
      DEFAULT_THRESHOLDS.status401403,
    ),
    status429: positiveInteger(config.securityAlert429Threshold, DEFAULT_THRESHOLDS.status429),
    status500: positiveInteger(config.securityAlert500Threshold, DEFAULT_THRESHOLDS.status500),
    adminChange: positiveInteger(
      config.securityAlertAdminChangeThreshold,
      DEFAULT_THRESHOLDS.adminChange,
    ),
    uploadFailure: positiveInteger(
      config.securityAlertUploadFailureThreshold,
      DEFAULT_THRESHOLDS.uploadFailure,
    ),
  }
}

export function createSecurityTelemetry(options = {}) {
  const clock = clockFrom(options.now)
  const counters = Object.fromEntries(
    [...COUNTER_NAMES].map((name) => [name, 0]),
  )
  const windows = new Map()
  const alerts = []

  let enabled = options.enabled ?? config.securityTelemetryEnabled ?? true
  let alertEnabled = options.alertEnabled ?? config.securityAlertEnabled ?? true
  let windowMs = positiveInteger(options.windowMs ?? config.securityAlertWindowMs, 60000)
  let thresholds = { ...defaultThresholds(), ...(options.thresholds || {}) }
  let webhookUrl = typeof options.webhookUrl === 'string'
    ? options.webhookUrl
    : String(config.securityAlertWebhookUrl || '')
  let fetchImpl = options.fetch === undefined
    ? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null)
    : options.fetch

  function applyOptions(next = {}) {
    if (next.enabled !== undefined) enabled = Boolean(next.enabled)
    if (next.alertEnabled !== undefined) alertEnabled = Boolean(next.alertEnabled)
    if (next.windowMs !== undefined) windowMs = positiveInteger(next.windowMs, windowMs)
    if (next.thresholds !== undefined) {
      thresholds = { ...thresholds, ...next.thresholds }
    }
    if (next.webhookUrl !== undefined) {
      webhookUrl = typeof next.webhookUrl === 'string' ? next.webhookUrl : ''
    }
    if (next.fetch !== undefined) fetchImpl = next.fetch
  }

  function pruneWindows(index) {
    for (const [key, state] of windows) {
      if (state.index < index - 1) windows.delete(key)
    }
  }

  function getWindow(rule, nowMs) {
    const index = Math.floor(nowMs / windowMs)
    const key = `${rule}:${index}`
    pruneWindows(index)
    let state = windows.get(key)
    if (!state) {
      state = { rule, index, count: 0, alerted: false, requestId: null }
      windows.set(key, state)
    }
    return state
  }

  function dispatchWebhook(payload) {
    if (!alertEnabled || !webhookUrl || typeof fetchImpl !== 'function') return

    try {
      Promise.resolve(fetchImpl(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })).catch(() => {})
    } catch {
      return
    }
  }

  function increment(name, req) {
    if (!enabled || !name) return false

    const key = typeof name === 'number' || /^\d+$/.test(name)
      ? STATUS_COUNTERS[Number(name)] || name
      : name

    if (!COUNTER_NAMES.has(key)) return false

    counters[key] = (counters[key] || 0) + 1

    const requestId = safeRequestId(req && typeof req === 'object' ? req.requestId : undefined)
    const nowMs = clock()

    for (const rule of ALERT_RULES) {
      if (!rule.counters.includes(key)) continue
      const state = getWindow(rule.rule, nowMs)
      state.count += 1
      if (requestId) state.requestId = requestId
    }

    return true
  }

  function evaluateAlerts() {
    const emitted = []
    if (!enabled || !alertEnabled) return emitted

    const nowMs = clock()
    const index = Math.floor(nowMs / windowMs)
    pruneWindows(index)

    for (const rule of ALERT_RULES) {
      const state = windows.get(`${rule.rule}:${index}`)
      const threshold = positiveInteger(
        thresholds[rule.thresholdKey],
        DEFAULT_THRESHOLDS[rule.thresholdKey],
      )

      if (!state || state.alerted || state.count < threshold) continue

      state.alerted = true

      const payload = {
        rule: rule.rule,
        event: rule.event,
        count: state.count,
        windowMs,
        threshold,
        requestId: state.requestId,
        timestamp: new Date(nowMs).toISOString(),
      }

      alerts.push(payload)
      emitted.push(payload)
      if (alerts.length > 100) alerts.shift()
      dispatchWebhook(payload)
    }

    return emitted
  }

  function getSnapshot() {
    const nowMs = clock()

    return {
      windowMs,
      generatedAt: new Date(nowMs).toISOString(),
      counters: { ...counters },
      windows: [...windows.values()].map((state) => ({
        rule: state.rule,
        start: state.index * windowMs,
        count: state.count,
        alerted: state.alerted,
        requestId: state.requestId,
      })),
      alerts: alerts.map((alert) => ({ ...alert })),
    }
  }

  function reset(next = {}) {
    applyOptions(next)
    for (const key of Object.keys(counters)) counters[key] = 0
    windows.clear()
    alerts.length = 0
    return getSnapshot()
  }

  return {
    record: (event, req, fields = {}) => increment(eventNameFrom(event, fields), req),
    recordEvent: (event, req, fields = {}) => increment(eventNameFrom(event, fields), req),
    recordStatus: (status, req) => increment(String(status), req),
    recordRequest: (req) => increment('total_requests', req),
    evaluateAlerts,
    evaluate: evaluateAlerts,
    getSnapshot,
    snapshot: getSnapshot,
    reset,
    getThresholds: () => ({ ...thresholds }),
  }
}

export const securityTelemetry = createSecurityTelemetry()

export function recordTelemetryEvent(event, req, fields = {}) {
  return securityTelemetry.recordEvent(event, req, fields)
}

export function getSecurityTelemetrySnapshot() {
  return securityTelemetry.getSnapshot()
}

export function evaluateTelemetryAlerts() {
  return securityTelemetry.evaluateAlerts()
}
