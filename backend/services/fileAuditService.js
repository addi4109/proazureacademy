import crypto from 'node:crypto'
import { config } from '../config.js'
import { fileAuditLogs } from '../models/fileAuditModel.js'

const SAFE_CODE = /^[a-zA-Z0-9_.:/-]{1,80}$/
const SAFE_HASH = /^[a-f0-9]{64}$/

function safeCode(value, fallback) {
  const text = String(value || '').trim()
  return SAFE_CODE.test(text) ? text : fallback
}

function hashIdentity(value) {
  const text = String(value || '').trim().toLowerCase()
  if (!text) return ''
  return crypto.createHash('sha256').update(text).digest('hex')
}

function safeMetadata(value) {
  const text = String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .slice(0, 240)
  return SAFE_CODE.test(text) ? text : ''
}

function safeRequestId(value) {
  const text = String(value || '').trim()
  return SAFE_CODE.test(text) ? text.slice(0, 120) : ''
}

function sanitizeFindings(findings) {
  if (!Array.isArray(findings)) return []
  return [...new Set(findings.map((finding) => safeCode(finding, 'other')))].slice(0, 40)
}

function actorHashes(actor) {
  const hashes = {}
  const uidHash = hashIdentity(actor?.uid)
  const emailHash = hashIdentity(actor?.email)
  const adminHash = hashIdentity(actor?.adminEmail)

  if (uidHash) hashes.uidHash = uidHash
  if (emailHash && emailHash !== uidHash) hashes.emailHash = emailHash
  if (adminHash && adminHash !== emailHash) hashes.adminHash = adminHash
  return hashes
}

export async function recordFileAudit(input = {}) {
  if (!config.fileAuditEnabled) return null

  const sha256 = SAFE_HASH.test(String(input.sha256 || '')) ? String(input.sha256) : ''
  const entry = {
    event: safeCode(input.event, 'file_event'),
    requestId: safeRequestId(input.requestId),
    actor: actorHashes(input.actor),
    detectedType: safeCode(input.detectedType, 'unknown'),
    scanStatus: safeCode(input.scanStatus, 'unknown'),
    findings: sanitizeFindings(input.findings),
    objectPath: safeMetadata(input.objectPath),
    publicId: safeMetadata(input.publicId),
    outcome: safeCode(input.outcome, 'unknown'),
    sha256,
    createdAt: new Date(),
  }

  try {
    await fileAuditLogs.insertOne(entry)
    return entry
  } catch {
    return null
  }
}

export const recordFileAuditEvent = recordFileAudit
