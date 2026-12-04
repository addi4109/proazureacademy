import { createHash, randomBytes, randomInt } from 'node:crypto'
import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import {
  findFirebaseUserByEmail,
  updateFirebasePassword,
  revokeFirebaseRefreshTokens,
} from '../lib/firebaseAdmin.js'
import { passwordResetTokenModel, ensurePasswordResetIndexes } from '../models/passwordResetTokenModel.js'
import { passwordResetOtpModel, ensurePasswordResetOtpIndexes } from '../models/passwordResetOtpModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { sendPasswordResetOtpEmail } from './mailService.js'

export const OTP_LENGTH = 6
export const OTP_TTL_MS = 5 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000
export const OTP_MAX_REQUESTS_PER_WINDOW = 5
export const OTP_REQUEST_WINDOW_MS = 15 * 60 * 1000

const RESET_TOKEN_TTL_MS = 10 * 60 * 1000

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\\s@]+\.[^\\s@]+$/.test(value)
}

function hashOtp(rawOtp) {
  return createHash('sha256').update(String(rawOtp)).digest('hex')
}

function hashToken(rawToken) {
  return createHash('sha256').update(String(rawToken)).digest('hex')
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')
}

async function findDisplayName(email) {
  try {
    const approval = await registrationApprovalModel.findOne(
      {
        email: { $regex: `^${escapeRegExp(email)}$`, $options: 'i' },
        lifecycleStatus: { $ne: 'pending_deletion' },
      },
      { projection: { name: 1 } },
    )
    return String(approval?.name || '').trim()
  } catch {
    return ''
  }
}

function generateOtp() {
  return randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, '0')
}

/**
 * Requests an OTP for the given email. Always resolves; callers return a generic
 * response so the endpoint cannot be used to discover registered accounts.
 */
export async function requestPasswordResetOtp(email) {
  const normalizedEmail = normalizeEmail(email)
  if (!isValidEmail(normalizedEmail)) return { requested: false }

  // Ensure indexes in the background; do not block the request on index creation.
  ensurePasswordResetOtpIndexes().catch((error) => {
    logServerError('password_reset_otp_index_failed', { name: error?.name, message: error?.message })
  })

  let user
  try {
    user = await findFirebaseUserByEmail(normalizedEmail)
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') {
      logServerError('password_reset_otp_lookup_failed', {
        name: error?.name || 'Error',
        code: error?.code || '',
        message: error?.message || 'Could not look up the account.',
      })
    }
    return { requested: false }
  }

  if (!user?.uid || user.disabled) return { requested: false }

  const now = new Date()

  // Cooldown: if a recent OTP exists, do not issue a new one.
  const latest = await passwordResetOtpModel
    .find({ email: normalizedEmail })
    .sort({ createdAt: -1 })
    .limit(1)
    .toArray()
    .then((rows) => (Array.isArray(rows) && rows.length ? rows[0] : null))
    .catch(() => null)

  if (latest && latest.createdAt && now.getTime() - new Date(latest.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    return { requested: true }
  }

  // Resend request limit within a rolling window.
  const windowStart = new Date(now.getTime() - OTP_REQUEST_WINDOW_MS)
  const recentCount = await passwordResetOtpModel
    .countDocuments({ email: normalizedEmail, createdAt: { $gte: windowStart } })
    .catch(() => 0)

  if (recentCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
    return { requested: true }
  }

  // Invalidate any previously issued OTPs for this email.
  await passwordResetOtpModel.deleteMany({ email: normalizedEmail }).catch(() => undefined)

  const rawOtp = generateOtp()
  const otpHash = hashOtp(rawOtp)
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS)

  try {
    await passwordResetOtpModel.insertOne({
      email: normalizedEmail,
      uid: user.uid,
      otpHash,
      expiresAt,
      usedAt: null,
      attempts: 0,
      createdAt: now,
    })

    const name = (await findDisplayName(normalizedEmail)) || String(user.displayName || '').trim()

    await sendPasswordResetOtpEmail({ to: normalizedEmail, otp: rawOtp, name })
    return { requested: true }
  } catch (error) {
    await passwordResetOtpModel.deleteMany({ otpHash }).catch(() => undefined)
    logServerError('password_reset_otp_email_failed', {
      name: error?.name || 'Error',
      code: error?.code || '',
      message: error?.message || 'Could not send the password reset OTP.',
    })
    return { requested: false }
  }
}

export const OTP_VERIFY_STATUS = {
  SUCCESS: 'success',
  INVALID: 'invalid',
  EXPIRED: 'expired',
  LOCKED: 'locked',
}

/**
 * Verifies an OTP. On success, issues a single-use password reset token.
 */
export async function verifyPasswordResetOtp(email, otp) {
  const normalizedEmail = normalizeEmail(email)
  const code = String(otp || '').trim()
  if (!isValidEmail(normalizedEmail) || !/^\d{6}$/.test(code)) {
    return { status: OTP_VERIFY_STATUS.INVALID }
  }

  // Ensure indexes in the background; do not block the request on index creation.
  ensurePasswordResetOtpIndexes().catch((error) => {
    logServerError('password_reset_otp_index_failed', { name: error?.name, message: error?.message })
  })
  ensurePasswordResetIndexes().catch((error) => {
    logServerError('password_reset_index_failed', { name: error?.name, message: error?.message })
  })

  const otpHash = hashOtp(code)

  // Find an active OTP record for this email.
  const record = await passwordResetOtpModel.findOne({
    email: normalizedEmail,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  })

  if (!record) {
    // Distinguish expired vs invalid best-effort.
    const expired = await passwordResetOtpModel.findOne({
      email: normalizedEmail,
      usedAt: null,
      expiresAt: { $lte: new Date() },
    })
    return { status: expired ? OTP_VERIFY_STATUS.EXPIRED : OTP_VERIFY_STATUS.INVALID }
  }

  if (Number(record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    await passwordResetOtpModel.updateOne({ _id: record._id }, { $set: { usedAt: new Date() } }).catch(() => undefined)
    return { status: OTP_VERIFY_STATUS.LOCKED }
  }

  // Increment attempts.
  await passwordResetOtpModel.updateOne({ _id: record._id }, { $inc: { attempts: 1 } }).catch(() => undefined)

  if (record.otpHash !== otpHash) {
    return { status: OTP_VERIFY_STATUS.INVALID }
  }

  // Mark OTP as used (prevent reuse).
  const consumed = await passwordResetOtpModel.findOneAndUpdate(
    { _id: record._id, usedAt: null },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!consumed) {
    return { status: OTP_VERIFY_STATUS.INVALID }
  }

  // Issue a single-use reset token.
  let user
  try {
    user = await findFirebaseUserByEmail(normalizedEmail)
  } catch {
    return { status: OTP_VERIFY_STATUS.INVALID }
  }
  if (!user?.uid || user.disabled) return { status: OTP_VERIFY_STATUS.INVALID }

  const rawToken = randomBytes(32).toString('hex')
  const tokenHash = hashToken(rawToken)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS)

  try {
    await passwordResetTokenModel.deleteMany({ email: normalizedEmail })
    await passwordResetTokenModel.insertOne({
      email: normalizedEmail,
      uid: user.uid,
      tokenHash,
      expiresAt,
      usedAt: null,
      createdAt: now,
    })
  } catch (error) {
    logServerError('password_reset_otp_token_issue_failed', { name: error?.name, message: error?.message })
    return { status: OTP_VERIFY_STATUS.INVALID }
  }

  return { status: OTP_VERIFY_STATUS.SUCCESS, resetToken: rawToken }
}
