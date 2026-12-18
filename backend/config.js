import dotenv from 'dotenv'
import dns from 'node:dns'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) })

if (process.env.DNS_SERVERS) {
  dns.setServers(
    process.env.DNS_SERVERS.split(',')
      .map((server) => server.trim())
      .filter(Boolean),
  )
}

const required = []

const invalid = required.filter((key) => {
  const value = process.env[key] || ''
  return !value || /<[^>]+>/.test(value)
})

if (invalid.length) {
  throw new Error(`Missing or placeholder values in .env: ${invalid.join(', ')}`)
}

function parseList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function parseOrigins(value) {
  return [...new Set(
    parseList(value)
      .map((origin) => origin.replace(/\/+$/, ''))
      .filter((origin) => /^https?:\/\/[^\s/]+$/i.test(origin)),
  )]
}

function parseBoolean(value, fallback = false) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (!normalized) return fallback
  return ['1', 'true', 'yes', 'on'].includes(normalized)
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function parseCookieSameSite(value, fallback = 'Strict') {
  const normalized = String(value || fallback).trim()
  if (!['Strict', 'Lax', 'None'].includes(normalized)) {
    throw new Error('Cookie SameSite must be Strict, Lax, or None.')
  }
  return normalized
}

export function parseTrustProxy(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return false
  if (/^(true|yes|on)$/i.test(raw)) return 1
  if (/^(false|no|off|0)$/i.test(raw)) return false
  if (/^-?\d+$/.test(raw)) {
    const parsed = Number(raw)
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
      throw new Error('TRUST_PROXY must be a non-negative integer, boolean, or comma-separated proxy list.')
    }
    return parsed
  }
  const list = raw.split(',').map((item) => item.trim()).filter(Boolean)
  if (list.length > 1) return list
  return raw
}

function parseSources(value, fallback) {
  return [...new Set([...fallback, ...parseList(value)])]
}

function configurationError(message) {
  throw new Error(`Invalid secret configuration: ${message}`)
}

function isPlaceholder(value) {
  const text = String(value || '').trim()
  return !text || /<[^>]+>/.test(text) || /^(?:change(?:me)?|placeholder|todo|your[-_].*)$/i.test(text)
}

function optionalValue(key) {
  const value = String(process.env[key] || '').trim()
  if (value && isPlaceholder(value)) {
    configurationError(`${key} must not use a placeholder value.`)
  }
  return value
}

function parseServiceAccountJson(value, sourceName) {
  let parsed
  try {
    parsed = JSON.parse(value)
  } catch {
    configurationError(`${sourceName} is not valid JSON.`)
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.project_id ||
    !parsed.client_email ||
    !parsed.private_key
  ) {
    configurationError(
      `${sourceName} must contain project_id, client_email and private_key.`,
    )
  }
}

function validateFirebaseConfiguration() {
  // Firebase Admin re-checks credentials at runtime and reports
  // `firebase_not_configured`; missing/invalid sources must not crash startup.
  const inline = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()
  const pathValue = String(
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      'firebase-service-account.json',
  ).trim()

  if (!inline && !pathValue) return

  if (inline) {
    if (!/<[^>]+>/.test(inline)) {
      try {
        parseServiceAccountJson(inline, 'FIREBASE_SERVICE_ACCOUNT_JSON')
      } catch {
        // Defer to Firebase Admin; do not crash startup.
      }
    }
    return
  }

  if (/<[^>]+>/.test(pathValue)) return

  const backendRoot = fileURLToPath(new URL('./', import.meta.url))
  const resolvedPath = isAbsolute(pathValue) ? pathValue : resolve(backendRoot, pathValue)

  // Missing service-account file: don't crash; Firebase Admin stays unconfigured.
  if (!existsSync(resolvedPath)) return

  let contents
  try {
    contents = readFileSync(resolvedPath, 'utf8')
  } catch {
    return
  }

  try {
    parseServiceAccountJson(contents, 'Firebase service-account file')
  } catch {
    // Defer to Firebase Admin; do not crash startup.
  }
}

function validateMfaEncryptionKeyConfiguration() {
  const raw = String(process.env.ADMIN_MFA_ENCRYPTION_KEY || '').trim()
  const production = process.env.NODE_ENV === 'production'

  if (!raw) {
    if (production) {
      configurationError(
        'ADMIN_MFA_ENCRYPTION_KEY is required in production for administrator MFA enrollment.',
      )
    }
    return
  }

  let key = null
  if (/^[a-f0-9]{64}$/i.test(raw)) {
    key = Buffer.from(raw, 'hex')
  } else {
    try {
      key = Buffer.from(raw, 'base64')
    } catch {
      key = null
    }
  }

  if (!key || key.length !== 32) {
    configurationError(
      'ADMIN_MFA_ENCRYPTION_KEY must be a base64-encoded or hex 32-byte key.',
    )
  }
}

function validateTurnstileConfiguration() {
  const secret = optionalValue('TURNSTILE_SECRET_KEY')
  if (secret && secret.length < 10) {
    configurationError('TURNSTILE_SECRET_KEY is too short.')
  }
}

function validatePasswordResetConfiguration() {
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '')
  if (!frontendUrl) return

  // Malformed FRONTEND_URL must not crash startup; password-reset links simply
  // can't be built until it is set to a valid origin. Login does not depend on it.
  if (!/^https?:\/\/[^\s/]+$/i.test(frontendUrl)) return
}

function validateCorsConfiguration() {
  const origins = parseOrigins(process.env.CORS_ALLOWED_ORIGINS)
  const credentials = parseBoolean(process.env.CORS_ALLOW_CREDENTIALS, false)

  if (credentials) {
    if (!origins.length) {
      configurationError('CORS_ALLOW_CREDENTIALS requires CORS_ALLOWED_ORIGINS.')
    }
    if (origins.includes('*')) {
      configurationError('CORS_ALLOW_CREDENTIALS cannot be used with wildcard origins.')
    }
    for (const origin of origins) {
      if (!/^https?:\/\/[^\s/]+$/i.test(origin) || origin.includes('*')) {
        configurationError('CORS_ALLOWED_ORIGINS contains an invalid origin.')
      }
    }
  }
}

function validateProxyConfiguration() {
  const raw = String(process.env.TRUST_PROXY || '').trim()
  if (!raw) return
  try {
    parseTrustProxy(raw)
  } catch (error) {
    throw new Error(`Invalid secret configuration: ${error.message}`)
  }
}

function validateCookieConfiguration() {
  const production = process.env.NODE_ENV === 'production'
  const secureRaw = String(process.env.COOKIE_SECURE ?? process.env.ADMIN_COOKIE_SECURE ?? '').trim()
  const secure = secureRaw ? parseBoolean(secureRaw, false) : production
  const adminSameSite = parseCookieSameSite(process.env.ADMIN_COOKIE_SAMESITE, 'Strict')
  const csrfSameSite = parseCookieSameSite(process.env.CSRF_COOKIE_SAMESITE, 'Strict')

  if (production && !secure) {
    throw new Error('Invalid secret configuration: COOKIE_SECURE must be true in production.')
  }
  if ((adminSameSite === 'None' || csrfSameSite === 'None') && !secure) {
    throw new Error('Invalid secret configuration: SameSite=None requires Secure cookies.')
  }
}

function validateSecurityEndpoints() {
  const reportUri = String(process.env.CSP_REPORT_URI || '').trim()
  if (reportUri && !/^https:\/\//i.test(reportUri)) {
    configurationError('CSP_REPORT_URI must be an HTTPS URL.')
  }

  const webhookUrl = String(process.env.SECURITY_ALERT_WEBHOOK_URL || '').trim()
  if (webhookUrl && !/^https:\/\//i.test(webhookUrl)) {
    configurationError('SECURITY_ALERT_WEBHOOK_URL must be an HTTPS URL.')
  }
}

function validateSecretConfiguration() {
  validateMfaEncryptionKeyConfiguration()
  validateFirebaseConfiguration()
  validateTurnstileConfiguration()
  validatePasswordResetConfiguration()
  validateCorsConfiguration()
  validateProxyConfiguration()
  validateCookieConfiguration()
  validateSecurityEndpoints()
}

validateSecretConfiguration()

const defaultCspSources = {
  script: ["'self'", 'https://challenges.cloudflare.com', 'https://www.googletagmanager.com', 'https://apis.google.com'],
  style: ["'self'"],
  img: ["'self'", 'data:', 'blob:', 'https://*.s3.amazonaws.com', 'https://*.cloudfront.net'],
  font: ["'self'", 'data:'],
  connect: [
    "'self'",
    'https://challenges.cloudflare.com',
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://firebaseinstallations.googleapis.com',
    'https://firebase.googleapis.com',
    'https://www.googleapis.com',
    'https://www.google-analytics.com',
    'https://region1.google-analytics.com',
  ],
  frame: ['https://challenges.cloudflare.com', 'https://www.google.com', 'https://*.firebaseapp.com', 'https://apis.google.com'],
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  awsRegion: String(process.env.AWS_REGION || 'ap-southeast-2').trim(),
  dynamoTableName: String(process.env.DYNAMODB_TABLE_NAME || 'ProAzureAcademy').trim(),
  dynamoTablePrefix: String(process.env.DYNAMODB_TABLE_PREFIX || '').trim(),
  s3Bucket: String(process.env.S3_BUCKET || '').trim(),
  // Password reset (SMTP + reset links). Optional until the feature is used.
  smtpEmail: String(process.env.SMTP_EMAIL || '').trim(),
  smtpPassword: String(process.env.SMTP_PASSWORD || ''),
  smtpVerificationEmail: String(process.env.SMTP_VERIFICATION_EMAIL || '').trim(),
  smtpVerificationPassword: String(process.env.SMTP_VERIFICATION_PASSWORD || ''),
  // Dedicated mailbox for support-ticket mail so the main SMTP account is untouched.
  smtpSupportEmail: String(process.env.SMTP_SUPPORT_EMAIL || '').trim(),
  smtpSupportPassword: String(process.env.SMTP_SUPPORT_PASSWORD || '').replace(/\s+/g, ''),
  smtpHost: String(process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
  smtpPort: parsePositiveInt(process.env.SMTP_PORT, 465),
  frontendUrl: String(process.env.FRONTEND_URL || 'http://localhost:3000').trim().replace(/\/+$/, ''),
  passwordResetTtlMs: parsePositiveInt(process.env.PASSWORD_RESET_TTL_MS, 15 * 60 * 1000),
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY || '',
  turnstileHostnames: (process.env.TURNSTILE_HOSTNAMES || '')
    .split(',')
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean),
  adminSessionTtlMs: parsePositiveInt(process.env.ADMIN_SESSION_TTL_MS, 8 * 60 * 60 * 1000),
  adminLoginWindowMs: parsePositiveInt(process.env.ADMIN_LOGIN_WINDOW_MS, 15 * 60 * 1000),
  adminLoginMaxAttempts: parsePositiveInt(process.env.ADMIN_LOGIN_MAX_ATTEMPTS, 5),
  adminLoginIpMax: parsePositiveInt(process.env.ADMIN_LOGIN_IP_MAX, 10),
  adminLockoutMs: parsePositiveInt(process.env.ADMIN_LOCKOUT_MS, 15 * 60 * 1000),
  adminMfaChallengeTtlMs: parsePositiveInt(process.env.ADMIN_MFA_CHALLENGE_TTL_MS, 5 * 60 * 1000),
  adminMfaMaxAttempts: parsePositiveInt(process.env.ADMIN_MFA_MAX_ATTEMPTS, 5),
  adminSetupTokenTtlMs: parsePositiveInt(process.env.ADMIN_SETUP_TOKEN_TTL_MS, 24 * 60 * 60 * 1000),
  adminPasswordMinLength: parsePositiveInt(process.env.ADMIN_PASSWORD_MIN_LENGTH, 12),
  adminPasswordMaxLength: parsePositiveInt(process.env.ADMIN_PASSWORD_MAX_LENGTH, 128),
  adminPasswordRequireComplexity: parseBoolean(process.env.ADMIN_PASSWORD_REQUIRE_COMPLEXITY, true),
  adminMfaEncryptionKey: String(process.env.ADMIN_MFA_ENCRYPTION_KEY || '').trim(),
  adminMfaIssuer: String(process.env.ADMIN_MFA_ISSUER || 'ProAzure Academy').trim(),
  corsAllowedOrigins: parseOrigins(process.env.CORS_ALLOWED_ORIGINS),
  corsAllowCredentials: parseBoolean(process.env.CORS_ALLOW_CREDENTIALS, false),
  corsMaxAge: parsePositiveInt(process.env.CORS_MAX_AGE, 600),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  cookieSecure: parseBoolean(
    process.env.COOKIE_SECURE ?? process.env.ADMIN_COOKIE_SECURE,
    process.env.NODE_ENV === 'production',
  ),
  adminCookieSameSite: parseCookieSameSite(process.env.ADMIN_COOKIE_SAMESITE, 'Strict'),
  csrfCookieSameSite: parseCookieSameSite(process.env.CSRF_COOKIE_SAMESITE, 'Strict'),
  cspEnabled: parseBoolean(process.env.CSP_ENABLED, true),
  cspEnforce: parseBoolean(process.env.CSP_ENFORCE, true),
  cspSources: {
    script: parseSources(process.env.CSP_SCRIPT_SOURCES, defaultCspSources.script),
    style: parseSources(process.env.CSP_STYLE_SOURCES, defaultCspSources.style),
    img: parseSources(process.env.CSP_IMG_SOURCES, defaultCspSources.img),
    font: parseSources(process.env.CSP_FONT_SOURCES, defaultCspSources.font),
    connect: parseSources(process.env.CSP_CONNECT_SOURCES, defaultCspSources.connect),
    frame: parseSources(process.env.CSP_FRAME_SOURCES, defaultCspSources.frame),
  },
  cspReportUri: String(process.env.CSP_REPORT_URI || '').trim(),
  emailJsServiceId: String(process.env.EMAILJS_SERVICE_ID || '').trim(),
  emailJsTemplateId: String(process.env.EMAILJS_TEMPLATE_ID || '').trim(),
  emailJsPublicKey: String(process.env.EMAILJS_PUBLIC_KEY || '').trim(),
  registrationNotificationRecipients: parseList(process.env.REGISTRATION_NOTIFICATION_RECIPIENTS),
  registrationNotificationReplyTo:
    String(process.env.REGISTRATION_NOTIFICATION_REPLY_TO || 'proazureacademy@gmail.com').trim(),
  uploadScanEnabled: parseBoolean(process.env.UPLOAD_SCAN_ENABLED, true),
  uploadRejectDangerousContent: parseBoolean(process.env.UPLOAD_REJECT_DANGEROUS_CONTENT, true),
  uploadQuarantineEnabled: parseBoolean(process.env.UPLOAD_QUARANTINE_ENABLED, false),
  fileAuditEnabled: parseBoolean(process.env.FILE_AUDIT_ENABLED, true),
  documentServingMode: String(process.env.DOCUMENT_SERVING_MODE || 'proxied').trim() === 'direct'
    ? 'direct'
    : 'proxied',
  dataLifecycleWorkerEnabled: parseBoolean(process.env.DATA_LIFECYCLE_WORKER_ENABLED, true),
  dataLifecycleMaxAttempts: parsePositiveInt(process.env.DATA_LIFECYCLE_MAX_ATTEMPTS, 5),
  studentGraduationDeletionDelayMs: parsePositiveInt(process.env.STUDENT_GRADUATION_DELETION_DELAY_MS, 365 * 24 * 60 * 60 * 1000),
  studentGraduationWorkerEnabled: parseBoolean(process.env.STUDENT_GRADUATION_WORKER_ENABLED, false),
  studentGraduationWorkerIntervalMs: parsePositiveInt(process.env.STUDENT_GRADUATION_WORKER_INTERVAL_MS, 24 * 60 * 60 * 1000),
  securityAuditEnabled: parseBoolean(process.env.SECURITY_AUDIT_ENABLED, true),
  securityTelemetryEnabled: parseBoolean(process.env.SECURITY_TELEMETRY_ENABLED, true),
  securityAlertEnabled: parseBoolean(process.env.SECURITY_ALERT_ENABLED, true),
  securityAlertWindowMs: parsePositiveInt(process.env.SECURITY_ALERT_WINDOW_MS, 60000),
  securityAlert401403Threshold: parsePositiveInt(process.env.SECURITY_ALERT_401403_THRESHOLD, 10),
  securityAlert429Threshold: parsePositiveInt(process.env.SECURITY_ALERT_429_THRESHOLD, 5),
  securityAlert500Threshold: parsePositiveInt(process.env.SECURITY_ALERT_500_THRESHOLD, 5),
  securityAlertAdminChangeThreshold: parsePositiveInt(process.env.SECURITY_ALERT_ADMIN_CHANGE_THRESHOLD, 3),
  securityAlertUploadFailureThreshold: parsePositiveInt(process.env.SECURITY_ALERT_UPLOAD_FAILURE_THRESHOLD, 3),
  securityAlertWebhookUrl: String(process.env.SECURITY_ALERT_WEBHOOK_URL || '').trim(),
}
