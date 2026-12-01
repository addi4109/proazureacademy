import crypto from 'node:crypto'
import argon2 from 'argon2'
import { config } from '../config.js'

const ARGON2_OPTIONS = Object.freeze({
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
})

const COMMON_PASSWORDS = new Set([
  '123456',
  '123456789',
  '12345678',
  'password',
  'password1',
  'password123',
  'admin',
  'admin123',
  'administrator',
  'letmein',
  'qwerty',
  'qwerty123',
  'welcome',
  'welcome1',
  'changeme',
  'iloveyou',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'abc123',
  'passw0rd',
  'p@ssw0rd',
])

let dummyHashPromise = null

export async function hashAdminPassword(password) {
  const value = String(password ?? '')
  if (!value) throw new Error('A password is required.')
  return argon2.hash(value, ARGON2_OPTIONS)
}

export async function verifyAdminPassword(passwordHash, password) {
  if (!passwordHash || typeof passwordHash !== 'string') return false

  try {
    return await argon2.verify(passwordHash, String(password ?? ''))
  } catch {
    return false
  }
}

export async function getDummyAdminPasswordHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = argon2.hash(crypto.randomBytes(32).toString('hex'), ARGON2_OPTIONS)
  }
  return dummyHashPromise
}

export function validateAdminPassword(password, { email = '' } = {}) {
  const value = String(password ?? '')
  const errors = []
  const minLength = config.adminPasswordMinLength
  const maxLength = config.adminPasswordMaxLength

  if (!value) {
    errors.push('Password is required.')
    return errors
  }

  if (value.length < minLength) {
    errors.push(`Password must be at least ${minLength} characters.`)
  }
  if (value.length > maxLength) {
    errors.push(`Password must be at most ${maxLength} characters.`)
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    errors.push('Password must not contain control characters.')
  }

  if (config.adminPasswordRequireComplexity) {
    if (!/[a-z]/.test(value)) errors.push('Password must include a lowercase letter.')
    if (!/[A-Z]/.test(value)) errors.push('Password must include an uppercase letter.')
    if (!/[0-9]/.test(value)) errors.push('Password must include a number.')
    if (!/[^A-Za-z0-9]/.test(value)) errors.push('Password must include a symbol.')
  }

  const normalized = value.toLowerCase()
  if (COMMON_PASSWORDS.has(normalized)) {
    errors.push('Password is too common.')
  }

  const localPart = String(email || '').trim().toLowerCase().split('@')[0]
  if (localPart.length >= 3 && normalized.includes(localPart)) {
    errors.push('Password must not contain the email address.')
  }

  return errors
}
