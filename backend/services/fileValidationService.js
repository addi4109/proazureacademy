import crypto from 'node:crypto'
import path from 'node:path'
import { config } from '../config.js'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_PDF_BYTES = 50 * 1024 * 1024
const MAX_VIDEO_BYTES = 50 * 1024 * 1024

const MIME_TO_TYPE = new Map([
  ['image/jpeg', 'jpeg'],
  ['image/png', 'png'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
  ['application/pdf', 'pdf'],
  ['video/mp4', 'mp4'],
  ['video/x-m4v', 'm4v'],
  ['video/quicktime', 'mov'],
  ['video/webm', 'webm'],
  ['video/ogg', 'ogv'],
])

const EXTENSION_TO_TYPE = new Map([
  ['jpg', 'jpeg'],
  ['jpeg', 'jpeg'],
  ['png', 'png'],
  ['gif', 'gif'],
  ['webp', 'webp'],
  ['avif', 'avif'],
  ['pdf', 'pdf'],
  ['mp4', 'mp4'],
  ['m4v', 'm4v'],
  ['mov', 'mov'],
  ['webm', 'webm'],
  ['ogv', 'ogv'],
])

const VIDEO_TYPES = new Set(['mp4', 'm4v', 'mov', 'webm', 'ogv'])

const DANGEROUS_CODES = new Set([
  'dangerous_pdf_token',
  'dangerous_executable',
  'polyglot_marker',
  'pdf_eof_missing',
  'trailing_data',
])

const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/
const SAFE_FINDING = /^[a-z0-9_.:/-]{1,64}$/i

function hash(buffer) {
  try {
    return crypto.createHash('sha256').update(buffer).digest('hex')
  } catch {
    return ''
  }
}

function normalizeName(originalname) {
  const raw = String(originalname ?? '')
  const invalid = !raw || CONTROL_CHARACTER.test(raw) || raw.includes('/') || raw.includes('\\')
  const base = path.posix.basename(raw.replace(/\\/g, '/'), '/')
  const normalizedName =
    base
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/^\.+/, '')
      .slice(0, 180) || 'upload'

  return { normalizedName, invalid }
}

function finalExtension(fileName) {
  const index = String(fileName || '').lastIndexOf('.')
  if (index <= 0 || index === String(fileName).length - 1) return ''
  return String(fileName).slice(index + 1).toLowerCase()
}

function hasSignature(buffer, signature, offset = 0) {
  if (!Buffer.isBuffer(buffer) || buffer.length < offset + signature.length) return false
  return buffer.subarray(offset, offset + signature.length).equals(signature)
}

function detectImageType(buffer) {
  if (hasSignature(buffer, Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg'
  if (hasSignature(buffer, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (hasSignature(buffer, Buffer.from('GIF87a')) || hasSignature(buffer, Buffer.from('GIF89a'))) return 'gif'
  if (hasSignature(buffer, Buffer.from('RIFF')) && hasSignature(buffer, Buffer.from('WEBP'), 8)) return 'webp'
  if (
    hasSignature(buffer, Buffer.from('ftyp'), 4) &&
    (hasSignature(buffer, Buffer.from('avif'), 8) || hasSignature(buffer, Buffer.from('avis'), 8))
  ) {
    return 'avif'
  }
  return ''
}

function detectVideoType(buffer) {
  if (hasSignature(buffer, Buffer.from('ftyp'), 4)) {
    const brand = buffer.subarray(8, 12).toString('latin1')
    if (brand === 'qt  ') return 'mov'
    if (brand === 'M4V ') return 'm4v'
    return 'mp4'
  }
  if (hasSignature(buffer, Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm'
  if (hasSignature(buffer, Buffer.from('OggS'))) return 'ogv'
  return ''
}

function detectType(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) return ''
  if (hasSignature(buffer, Buffer.from('%PDF-'))) return 'pdf'
  return detectImageType(buffer) || detectVideoType(buffer)
}

function categoryFor(type) {
  if (type === 'pdf') return 'pdf'
  if (VIDEO_TYPES.has(type)) return 'video'
  return type ? 'image' : ''
}

function inspectContent(buffer, detectedType) {
  const findings = []
  if (!Buffer.isBuffer(buffer) || !buffer.length) return findings
  // Raster/video payloads are compressed binary data. Textual signature scans
  // over those bytes produce false positives (for example a valid PNG can
  // contain a NUL followed by lowercase "mz"). Only PDFs have meaningful
  // embedded script and executable checks.
  if (detectedType !== 'pdf') return findings

  const text = buffer.toString('latin1')
  const upper = text.toUpperCase()
  const dangerousPdfTokens = [
    '/JAVASCRIPT',
    '/JS',
    '/LAUNCH',
    '/EMBEDDEDFILE',
    '/RICHMEDIA',
    '/XFA',
    '/AA',
    '/OPENACTION',
  ]

  if (dangerousPdfTokens.some((token) => upper.includes(token))) {
    findings.push('dangerous_pdf_token')
  }

  if (
    /(?:^|[\r\n\x00])MZ|\x7fELF|^#!|[\r\n]#!|<\s*script|<\?php|<\?=/im.test(text)
  ) {
    findings.push('dangerous_executable')
  }

  const tail = text.slice(-4096)
  if (/(?:^|[\s\x00])MZ|\x7fELF|#!|<\s*script|<\?php|<\?=/im.test(tail)) {
    findings.push('polyglot_marker')
  }

  if (detectedType === 'pdf') {
    const pdfTail = text.slice(-2048)
    const eofIndex = pdfTail.lastIndexOf('%%EOF')
    if (eofIndex < 0) findings.push('pdf_eof_missing')
    else if (!/^[\s\u0000]*$/.test(pdfTail.slice(eofIndex + 5))) findings.push('trailing_data')
  }

  return [...new Set(findings)]
}

function cleanFinding(code) {
  const value = String(code || '').trim()
  return SAFE_FINDING.test(value) ? value : 'other'
}

function buildResult({ ok, detectedType, normalizedName, sha256, scanStatus, findings }) {
  return {
    ok,
    detectedType: detectedType || 'unknown',
    normalizedName: normalizedName || 'upload',
    sha256,
    scanStatus,
    findings: [...new Set(findings.map(cleanFinding))],
  }
}

export function validateUploadedFile(buffer, originalname, mimetype, expectedType, options = {}) {
  const expected = ['pdf', 'video'].includes(expectedType) ? expectedType : 'image'
  const sha256 = hash(buffer)
  const normalized = normalizeName(originalname)
  const maxBytes = Number.isFinite(options.maxBytes)
    ? options.maxBytes
    : expected === 'pdf'
      ? MAX_PDF_BYTES
      : expected === 'video'
        ? MAX_VIDEO_BYTES
        : MAX_IMAGE_BYTES

  try {
    const findings = []
    const scanEnabled = options.scanEnabled ?? config.uploadScanEnabled
    const rejectDangerous = options.rejectDangerousContent ?? config.uploadRejectDangerousContent
    const quarantineEnabled = options.quarantineEnabled ?? config.uploadQuarantineEnabled
    const mimeType = MIME_TO_TYPE.get(String(mimetype || '').trim().toLowerCase()) || ''
    const extension = finalExtension(normalized.normalizedName)
    const extensionType = EXTENSION_TO_TYPE.get(extension) || ''

    if (!Buffer.isBuffer(buffer) || !buffer.length) findings.push('empty_file')
    else if (buffer.length > maxBytes) findings.push('file_too_large')

    const extensionCategory = categoryFor(extensionType)
    const mimeCategory = categoryFor(mimeType)

    if (normalized.invalid) findings.push('invalid_name')
    if (extensionCategory !== expected) findings.push('extension_not_allowed')
    if (mimeCategory !== expected) findings.push('mime_mismatch')

    let detectedType = ''
    if (scanEnabled) {
      detectedType = detectType(buffer)
      const detectedCategory = categoryFor(detectedType)
      if (detectedCategory !== expected) findings.push('signature_mismatch')
      const crossImageLabel =
        expected === 'image' && detectedCategory === 'image'
      if (detectedType && extensionType && detectedType !== extensionType && !crossImageLabel) {
        findings.push('content_type_mismatch')
      }
      if (detectedType && mimeType && detectedType !== mimeType && !crossImageLabel) {
        findings.push('content_type_mismatch')
      }
      if (detectedCategory !== 'video') findings.push(...inspectContent(buffer, detectedType))
    } else {
      detectedType = extensionType || mimeType || expected
    }

    const structuralFindings = findings.filter((code) => !DANGEROUS_CODES.has(code))
    const dangerousFindings = findings.filter((code) => DANGEROUS_CODES.has(code))
    const dangerousAccepted = dangerousFindings.length > 0 && !rejectDangerous
    const ok = structuralFindings.length === 0 && (!dangerousFindings.length || dangerousAccepted)
    const scanStatus = !scanEnabled
      ? 'skipped'
      : !ok
        ? 'rejected'
        : dangerousAccepted
          ? quarantineEnabled
            ? 'quarantined'
            : 'review'
          : 'clean'

    return buildResult({
      ok,
      detectedType: detectedType || expected,
      normalizedName: normalized.normalizedName,
      sha256,
      scanStatus,
      findings,
    })
  } catch {
    return buildResult({
      ok: false,
      detectedType: 'unknown',
      normalizedName: normalized.normalizedName,
      sha256,
      scanStatus: 'error',
      findings: ['validation_error'],
    })
  }
}

export const validateFile = validateUploadedFile
export const validateUpload = validateUploadedFile
export default validateUploadedFile
