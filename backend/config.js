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

const required = [
  'MONGODB_URI',
  'MONGODB_DB',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
]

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
    parseList(value).filter((origin) => /^https?:\/\/[^\s/]+$/i.test(origin)),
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

function validateMongoConfiguration() {
  const uri = String(process.env.MONGODB_URI || '').trim()
  if (!/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    configurationError('MONGODB_URI must start with mongodb:// or mongodb+srv://.')
  }

  const database = String(process.env.MONGODB_DB || '').trim()
  if (!database || /[\\/\s]/.test(database)) {
    configurationError(
      'MONGODB_DB must be a non-empty database name without whitespace or slashes.',
    )
  }
}

function validateAdminConfiguration() {
  const email = String(process.env.ADMIN_EMAIL || '').trim()
  const password = String(process.env.ADMIN_PASSWORD || '')

  if (!email && !password) return

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    configurationError('ADMIN_EMAIL must be a valid email address.')
  }

  if (email && !password) {
    console.warn('[security] ADMIN_EMAIL is set without ADMIN_PASSWORD; legacy migration is skipped.')
  }
  if (!email && password) {
    console.warn('[security] ADMIN_PASSWORD is set without ADMIN_EMAIL; legacy migration is skipped.')
  }
  if (password && isPlaceholder(password)) {
    configurationError('ADMIN_PASSWORD must not use a placeholder value.')
  }
  if (password && password.length < 12) {
    console.warn('[security] The legacy ADMIN_PASSWORD is shorter than 12 characters.')
  }
}

function validateSupabaseConfiguration() {
  const url = optionalValue('SUPABASE_URL')
  const serviceRoleKey = optionalValue('SUPABASE_SERVICE_ROLE_KEY')
  const bucket = optionalValue('SUPABASE_STORAGE_BUCKET')
  optionalValue('SUPABASE_ANON_KEY')

  const configured = [url, serviceRoleKey, bucket].filter(Boolean)
  if (configured.length > 0 && configured.length < 3) {
    configurationError(
      'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET must be configured together.',
    )
  }

  if (url && !/^https:\/\/[^\s/]+$/i.test(url.replace(/\/+$/, ''))) {
    configurationError('SUPABASE_URL must be an HTTPS origin.')
  }

  if (serviceRoleKey.startsWith('sb_publishable_')) {
    configurationError('SUPABASE_SERVICE_ROLE_KEY must be a secret key, not a publishable key.')
  }
}

function validateFirebaseConfiguration() {
  const inline = optionalValue('FIREBASE_SERVICE_ACCOUNT_JSON')
  const pathValue =
    optionalValue('FIREBASE_SERVICE_ACCOUNT_PATH') ||
    optionalValue('GOOGLE_APPLICATION_CREDENTIALS')

  if (inline) {
    parseServiceAccountJson(inline, 'FIREBASE_SERVICE_ACCOUNT_JSON')
    return
  }

  if (!pathValue) return

  const backendRoot = fileURLToPath(new URL('./', import.meta.url))
  const resolvedPath = isAbsolute(pathValue) ? pathValue : resolve(backendRoot, pathValue)

  if (!existsSync(resolvedPath)) {
    configurationError('Firebase service-account file was not found at the configured path.')
  }

  let contents
  try {
    contents = readFileSync(resolvedPath, 'utf8')
  } catch {
    configurationError('Firebase service-account file could not be read.')
  }

  parseServiceAccountJson(contents, 'Firebase service-account file')
}

function validateTurnstileConfiguration() {
  const secret = optionalValue('TURNSTILE_SECRET_KEY')
  if (secret && secret.length < 10) {
    configurationError('TURNSTILE_SECRET_KEY is too short.')
  }
}

function validatePasswordResetConfiguration() {
  let frontendUrl = String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '')
  if (!frontendUrl) return

  if (!/^https?:\/\/[^\s/]+$/i.test(frontendUrl)) {
    configurationError('FRONTEND_URL must be an http(s) origin without a path.')
  }

  const isProduction = String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production'
  const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(frontendUrl)
  if (isProduction && frontendUrl.toLowerCase().startsWith('http://') && !isLocalHttp) {
    process.env.FRONTEND_URL = `https://${frontendUrl.slice('http://'.length)}`
    frontendUrl = String(process.env.FRONTEND_URL).trim().replace(/\/+$/, '')
  }

  if (
    isProduction &&
    !isLocalHttp &&
    !frontendUrl.toLowerCase().startsWith('https://')
  ) {
    configurationError('FRONTEND_URL must use HTTPS in production for password reset links.')
  }
}

function validateCorsConfiguration() {
  let raw = String(process.env.CORS_ALLOWED_ORIGINS || '').trim()
  if (!raw) return

  const isProduction = String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production'
  let origins = parseList(raw)
  if (origins.some((origin) => !/^https?:\/\/[^\s/]+$/i.test(origin))) {
    configurationError(
      'CORS_ALLOWED_ORIGINS must contain comma-separated http(s) origins without paths.',
    )
  }

  if (isProduction) {
    const upgraded = origins.map((origin) => {
      const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      if (origin.toLowerCase().startsWith('http://') && !isLocalHttp) {
        return `https://${origin.slice('http://'.length)}`
      }
      return origin
    })
    if (upgraded.some((origin, index) => origin !== origins[index])) {
      process.env.CORS_ALLOWED_ORIGINS = upgraded.join(',')
      origins = upgraded
    }
  }

  if (
    isProduction &&
    origins.some((origin) => {
      const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      return origin.toLowerCase().startsWith('http://') && !isLocalHttp
    })
  ) {
    configurationError('CORS_ALLOWED_ORIGINS must use HTTPS in production.')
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
  validateMongoConfiguration()
  validateAdminConfiguration()
  validateSupabaseConfiguration()
  validateTurnstileConfiguration()
  validatePasswordResetConfiguration()
  validateCorsConfiguration()
  validateSecurityEndpoints()
}

validateSecretConfiguration()

const defaultCspSources = {
  script: ["'self'", 'https://challenges.cloudflare.com', 'https://www.googletagmanager.com', 'https://apis.google.com'],
  style: ["'self'", "'unsafe-inline'"],
  img: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.supabase.co'],
  font: ["'self'", 'data:'],
  connect: [
    "'self'",
    'https://challenges.cloudflare.com',
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://firebaseinstallations.googleapis.com',
    'https://www.googleapis.com',
    'https://www.google-analytics.com',
    'https://region1.google-analytics.com',
  ],
  frame: ['https://challenges.cloudflare.com', 'https://www.google.com'],
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI,
  mongoDb: process.env.MONGODB_DB,
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudApiKey: process.env.CLOUDINARY_API_KEY,
  cloudApiSecret: process.env.CLOUDINARY_API_SECRET,
  cloudFolder: process.env.CLOUDINARY_FOLDER || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET || '',
  // Password reset (SMTP + reset links). Optional until the feature is used.
  smtpEmail: String(process.env.SMTP_EMAIL || '').trim(),
  smtpPassword: String(process.env.SMTP_PASSWORD || ''),
  smtpHost: String(process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
  smtpPort: parsePositiveInt(process.env.SMTP_PORT, 465),
  frontendUrl: String(process.env.FRONTEND_URL || 'http://localhost:3000').trim().replace(/\/+$/, ''),
  passwordResetTtlMs: parsePositiveInt(process.env.PASSWORD_RESET_TTL_MS, 15 * 60 * 1000),
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY || '',
  turnstileHostnames: [
    ...new Set([
      ...(process.env.TURNSTILE_HOSTNAMES || '')
        .split(',')
        .map((hostname) => hostname.trim().toLowerCase())
        .filter(Boolean),
      ...(String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production'
        ? ['proazureacademy.vercel.app']
        : []),
    ]),
  ],
  // Legacy bootstrap only. These values are read once to create an individual
  // administrator account, then should be removed from the environment.
  adminEmail: String(process.env.ADMIN_EMAIL || '').trim(),
  adminPassword: String(process.env.ADMIN_PASSWORD || ''),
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
  corsAllowedOrigins: [
    ...new Set([
      ...parseOrigins(process.env.CORS_ALLOWED_ORIGINS),
      ...(String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production'
        ? ['https://proazureacademy.vercel.app', String(process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '')].filter(Boolean)
        : []),
    ]),
  ],
  corsAllowCredentials: parseBoolean(process.env.CORS_ALLOW_CREDENTIALS, false),
  corsMaxAge: parsePositiveInt(process.env.CORS_MAX_AGE, 600),
  cspEnabled: parseBoolean(process.env.CSP_ENABLED, true),
  cspEnforce: parseBoolean(process.env.CSP_ENFORCE, false),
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
  dataLifecycleWorkerEnabled: parseBoolean(process.env.DATA_LIFECYCLE_WORKER_ENABLED, false),
  dataLifecycleMaxAttempts: parsePositiveInt(process.env.DATA_LIFECYCLE_MAX_ATTEMPTS, 5),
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
