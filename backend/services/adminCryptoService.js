import crypto from 'node:crypto'
import { config } from '../config.js'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const RECOVERY_CODE_COUNT = 10
const TOTP_DIGITS = 6
const TOTP_PERIOD_SECONDS = 30
const TOTP_WINDOW = 1

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url')
}

export function hashOpaqueToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

function base32Encode(buffer) {
  let bits = 0
  let value = 0
  let output = ''

  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }

  return output
}

function base32Decode(value) {
  const normalized = String(value || '').toUpperCase().replace(/=+$/, '')
  let bits = 0
  let accumulator = 0
  const bytes = []

  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character)
    if (index === -1) throw new Error('Invalid base32 value.')
    accumulator = (accumulator << 5) | index
    bits += 5
    if (bits >= 8) {
      bytes.push((accumulator >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }

  return Buffer.from(bytes)
}

export function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20))
}

export function buildTotpUri({ secret, email, issuer = config.adminMfaIssuer }) {
  const label = encodeURIComponent(`${issuer}:${String(email || '').trim().toLowerCase()}`)
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

function hotp(secret, counter) {
  const buffer = Buffer.alloc(8)
  buffer.writeBigUInt64BE(BigInt(counter))

  const digest = crypto.createHmac('sha1', secret).update(buffer).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)

  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0')
}

export function generateTotpCode(secret, at = Date.now()) {
  const key = base32Decode(secret)
  return hotp(key, Math.floor(at / 1000 / TOTP_PERIOD_SECONDS))
}

export function verifyTotpCode(secret, code, { at = Date.now(), window = TOTP_WINDOW } = {}) {
  const normalized = String(code || '').replace(/\s+/g, '')
  if (!/^\d{6}$/.test(normalized)) return false

  let key
  try {
    key = base32Decode(secret)
  } catch {
    return false
  }

  if (!key.length) return false

  const counter = Math.floor(at / 1000 / TOTP_PERIOD_SECONDS)
  for (let offset = -window; offset <= window; offset += 1) {
    const candidate = hotp(key, counter + offset)
    const expected = Buffer.from(candidate)
    const supplied = Buffer.from(normalized)
    if (expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied)) {
      return true
    }
  }

  return false
}

function parseMfaEncryptionKey() {
  const raw = String(config.adminMfaEncryptionKey || '').trim()
  if (!raw) return null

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

  if (!key || key.length !== 32) return null
  return key
}

export function isMfaEncryptionConfigured() {
  return parseMfaEncryptionKey() !== null
}

export function encryptMfaSecret(secret) {
  const key = parseMfaEncryptionKey()
  if (!key) {
    const error = new Error('MFA encryption is not configured.')
    error.status = 503
    throw error
  }

  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(String(secret), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return [
    'v1',
    iv.toString('base64url'),
    tag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join(':')
}

export function decryptMfaSecret(payload) {
  const key = parseMfaEncryptionKey()
  if (!key) {
    const error = new Error('MFA encryption is not configured.')
    error.status = 503
    throw error
  }

  const parts = String(payload || '').split(':')
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('MFA secret is not readable.')
  }

  const iv = Buffer.from(parts[1], 'base64url')
  const tag = Buffer.from(parts[2], 'base64url')
  const ciphertext = Buffer.from(parts[3], 'base64url')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

function recoveryCodeHash(code) {
  const normalized = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return crypto.createHash('sha256').update(normalized).digest('hex')
}

function randomRecoveryCode() {
  const bytes = crypto.randomBytes(10)
  let raw = ''
  for (const byte of bytes) {
    raw += RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length]
  }
  return `${raw.slice(0, 5)}-${raw.slice(5)}`
}

export function generateRecoveryCodes() {
  const codes = []
  for (let index = 0; index < RECOVERY_CODE_COUNT; index += 1) {
    const code = randomRecoveryCode()
    codes.push({ code, hash: recoveryCodeHash(code) })
  }
  return codes
}

export function matchRecoveryCode(code, hashes) {
  if (!Array.isArray(hashes) || !hashes.length) return ''

  const supplied = Buffer.from(recoveryCodeHash(code))
  for (const hash of hashes) {
    const candidate = Buffer.from(String(hash || ''))
    if (candidate.length === supplied.length && crypto.timingSafeEqual(candidate, supplied)) {
      return String(hash)
    }
  }

  return ''
}
