const SENSITIVE_PATTERN = /([A-Za-z0-9_-]*(?:password|secret|token|api[_-]?key|apikey|credential|private[_-]?key|service[_-]?role|cookie|session|otp|mfa|reset)[A-Za-z0-9_-]*\s*[:=]\s*)([^\s,;]+)/gi

function truncate(value) {
  const text = String(value || '')
  return text.length > 2000 ? `${text.slice(0, 2000)}...` : text
}

export function redact(value) {
  return truncate(
    String(value ?? '')
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
      .replace(/\beyJ[A-Za-z0-9._-]+\b/g, '[redacted]')
      .replace(SENSITIVE_PATTERN, '$1[redacted]'),
  ).trim()
}

const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error'])
const LOG_FIELDS = new Set([
  'method',
  'path',
  'status',
  'statusCode',
  'durationMs',
  'category',
  'outcome',
  'reasonCode',
  'correlationId',
  'code',
  'name',
  'targetType',
  'count',
])
const SAFE_CODE = /^[a-zA-Z0-9_.:/-]{1,80}$/
const SAFE_REQUEST_ID = /^[a-zA-Z0-9_.:-]{1,128}$/
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi
const UID_PATTERN = /\b[A-Za-z0-9]{28}\b/g

function safeCode(value, fallback = '') {
  const text = String(value ?? '').trim()
  return SAFE_CODE.test(text) ? text : fallback
}

function safeStructuredValue(key, value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string' && typeof value !== 'number') return undefined

  let text = redact(String(value))
    .replace(EMAIL_PATTERN, '[redacted]')
    .replace(UID_PATTERN, '[redacted]')

  if (key === 'path') text = text.split('?')[0]
  if (key === 'code' || key === 'reasonCode' || key === 'category' || key === 'outcome') {
    return safeCode(text)
  }

  return text.slice(0, 200)
}

export function logStructured(level, event, req, fields = {}) {
  const entry = {
    event: safeCode(event, 'event'),
    level: LOG_LEVELS.has(String(level)) ? String(level) : 'info',
  }

  if (req !== undefined && req !== null) {
    const requestId = String(req.requestId || '')
    entry.requestId = SAFE_REQUEST_ID.test(requestId) ? requestId : ''
  }

  const source = fields && typeof fields === 'object' && !Array.isArray(fields) ? fields : {}
  for (const key of Object.keys(source)) {
    if (!LOG_FIELDS.has(key)) continue
    const value = safeStructuredValue(key, source[key])
    if (value !== undefined) entry[key] = value
  }

  console.log(JSON.stringify(entry))
}

export function logServerError(event, error, req) {
  console.error(
    JSON.stringify({
      event,
      requestId: req?.requestId || null,
      status: Number(error?.status) || 500,
      name: String(error?.name || 'Error'),
      code: error?.code || '',
      message: redact(error?.message || ''),
      details: redact(error?.details || ''),
    }),
  )
}
