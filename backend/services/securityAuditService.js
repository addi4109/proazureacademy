import crypto from 'node:crypto'
import { config } from '../config.js'
import { database } from '../mongo.js'
import { securityAuditEvents } from '../models/securityAuditEventModel.js'

const defaultAuditCollection = {
  insertOne(entry) {
    const topology = database?.client?.topology
    if (!topology) return Promise.resolve(null)
    if (typeof topology.isConnected === 'function' && !topology.isConnected()) {
      return Promise.resolve(null)
    }
    return securityAuditEvents.insertOne(entry)
  },
}

const SAFE_CODE = /^[a-zA-Z0-9_.:/-]{1,80}$/
const SAFE_REQUEST_ID = /^[a-zA-Z0-9_.:-]{1,120}$/

const EVENT_TYPE_NAMES = [
  'unknown_event',
  'admin_session_denied',
  'admin_session_invalid',
  'firebase_token_missing',
  'firebase_token_invalid',
  'captcha_failed',
  'captcha_mismatch',
  'captcha_verification_failure',
  'rate_limited',
  'request_failed',
  'admin_login_success',
  'admin_login_failure',
  'admin_login_locked',
  'admin_logout',
  'admin_logout_all',
  'admin_permission_denied',
  'admin_session_rotated',
  'admin_account_created',
  'admin_account_updated',
  'admin_account_disabled',
  'admin_account_unlocked',
  'admin_password_changed',
  'admin_password_reset',
  'admin_password_change_failed',
  'admin_setup_completed',
  'admin_setup_failed',
  'admin_mfa_challenge_issued',
  'admin_mfa_login_success',
  'admin_mfa_login_failure',
  'admin_mfa_enrollment_started',
  'admin_mfa_enrolled',
  'admin_mfa_disabled',
  'admin_legacy_migrated',
  'registration_created',
  'registration_approved',
  'registration_rejected',
  'account_activated',
  'account_deactivated',
  'user_deletion_requested',
  'user_activated',
  'user_deactivated',
  'role_changed',
  'upload_accepted',
  'upload_rejected',
  'document_upload',
  'document_download',
  'document_delete',
  'certificate_issued',
  'certificate_verified',
  'certificate_verify_invalid',
  'quiz_submitted',
  'quiz_rejected',
  'auth_context_denied',
]

export const EVENT_TYPES = Object.assign(
  new Set(EVENT_TYPE_NAMES),
  Object.fromEntries(
    EVENT_TYPE_NAMES.map((name) => [name.toUpperCase().replace(/[^A-Z0-9]+/g, '_'), name]),
  ),
)

function safeCode(value, fallback = '') {
  const text = String(value ?? '').trim()
  return SAFE_CODE.test(text) ? text : fallback
}

function safeRequestId(value) {
  const text = String(value ?? '').trim()
  return SAFE_REQUEST_ID.test(text) ? text : ''
}

function safeStatus(value) {
  const numeric = Number(value)
  if (Number.isInteger(numeric) && numeric >= 100 && numeric < 600) return numeric
  return safeCode(value)
}

function safeEvent(value) {
  const event = safeCode(value)
  return EVENT_TYPES.has(event) ? event : EVENT_TYPES.UNKNOWN_EVENT
}

export function hashIdentity(value) {
  if (value === null || value === undefined || typeof value === 'object') return ''
  const text = String(value).trim().toLowerCase()
  if (!text) return ''
  return crypto.createHash('sha256').update(text).digest('hex')
}

export function actorHashes(req) {
  const source = req && typeof req === 'object' && !Array.isArray(req) ? req : {}
  const firebaseUser =
    source.firebaseUser && typeof source.firebaseUser === 'object' ? source.firebaseUser : {}
  const admin = source.admin && typeof source.admin === 'object' ? source.admin : {}

  const uidHash = hashIdentity(source.uid ?? firebaseUser.uid)
  const emailHash = hashIdentity(
    source.email ?? firebaseUser.email ?? source.adminEmail ?? admin.email ?? admin.adminEmail,
  )

  const hashes = {}
  if (uidHash) hashes.uidHash = uidHash
  if (emailHash && emailHash !== uidHash) hashes.emailHash = emailHash
  return hashes
}

function buildAuditEntry(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const event = safeEvent(source.event ?? source.securityEvent)
  const entry = {
    category: safeCode(source.category, 'security'),
    event,
    outcome: safeCode(source.outcome, 'unknown'),
    requestId: safeRequestId(source.requestId),
    actor: actorHashes(source.actor ?? source),
    targetType: safeCode(source.targetType),
    targetId: safeCode(source.targetId),
    reasonCode: safeCode(source.reasonCode),
    status: safeStatus(source.status),
    correlationId: safeCode(source.correlationId),
    createdAt: new Date(),
  }

  if (event === EVENT_TYPES.UNKNOWN_EVENT && source.event !== undefined && event !== source.event) {
    entry.reasonCode = 'event_not_allowed'
  }

  return entry
}

const AUDIT_TIMEOUT_MS = 750

function insertWithTimeout(collection, entry) {
  return new Promise((resolve) => {
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        resolve(false)
      }
    }, AUDIT_TIMEOUT_MS)

    if (typeof timer.unref === 'function') timer.unref()

    Promise.resolve()
      .then(() => collection.insertOne(entry))
      .then(
        () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(true)
          }
        },
        () => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            resolve(null)
          }
        },
      )
  })
}

function hasActorFields(source) {
  return ['uid', 'email', 'adminEmail'].some((key) => source[key] !== undefined)
}

function appendAuditEvent(req, input) {
  if (!req || typeof req !== 'object') return

  try {
    if (!Array.isArray(req.auditEvents)) req.auditEvents = []
    req.auditEvents.push({
      category: safeCode(input?.category, 'security'),
      event: safeEvent(input?.event),
      outcome: safeCode(input?.outcome, 'unknown'),
    })
  } catch {
    return
  }
}

export function createSecurityAuditService({
  collection = defaultAuditCollection,
  enabled,
} = {}) {
  function isEnabled() {
    if (enabled !== undefined) return enabled === true
    return (config.securityAuditEnabled ?? true) !== false
  }

  async function recordSecurityEvent(input = {}) {
    if (!isEnabled()) return null

    try {
      const entry = buildAuditEntry(input)
      const inserted = await insertWithTimeout(collection, entry)
      return inserted ? entry : null
    } catch {
      return null
    }
  }

  async function recordSecurityEventForRequest(req, input = {}) {
    const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}

    appendAuditEvent(req, source)

    return recordSecurityEvent({
      ...source,
      requestId: source.requestId || (req && typeof req === 'object' ? req.requestId : ''),
      actor: source.actor ?? (hasActorFields(source) ? source : req && typeof req === 'object' ? req : {}),
    })
  }

  return {
    recordSecurityEvent,
    recordSecurityEventForRequest,
    actorHashes,
    hashIdentity,
    EVENT_TYPES,
  }
}

const defaultSecurityAuditService = createSecurityAuditService()

export const {
  recordSecurityEvent,
  recordSecurityEventForRequest,
} = defaultSecurityAuditService
