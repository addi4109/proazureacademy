import { createHash, randomBytes } from 'node:crypto'
import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import {
  findFirebaseUserByEmail,
  revokeFirebaseRefreshTokens,
  updateFirebasePassword,
} from '../lib/firebaseAdmin.js'
import { passwordResetTokenModel, ensurePasswordResetIndexes } from '../models/passwordResetTokenModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { sendPasswordResetEmail } from './mailService.js'

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

const RESET_PATH = '/reset-password'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function hashToken(rawToken) {
  return createHash('sha256').update(String(rawToken)).digest('hex')
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function validateNewPassword(password) {
  const value = String(password || '')

  if (!value) return 'Please enter a new password.'
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`
  }

  return ''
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

function buildResetUrl(rawToken) {
  return `${config.frontendUrl}${RESET_PATH}?token=${encodeURIComponent(rawToken)}`
}

/**
 * Requests a password reset for an email address.
 *
 * Always resolves with `{ requested }`; callers must return a generic response so
 * the endpoint cannot be used to discover registered accounts.
 */
export async function requestPasswordReset(email) {
  const normalizedEmail = normalizeEmail(email)
  if (!isValidEmail(normalizedEmail)) return { requested: false }

  try {
    await ensurePasswordResetIndexes()
  } catch (error) {
    logServerError('password_reset_index_failed', { name: error?.name, message: error?.message })
    return { requested: false }
  }

  let user
  try {
    user = await findFirebaseUserByEmail(normalizedEmail)
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') {
      logServerError('password_reset_lookup_failed', {
        name: error?.name || 'Error',
        code: error?.code || '',
        message: error?.message || 'Could not look up the account.',
      })
    }
    return { requested: false }
  }

  if (!user?.uid || user.disabled) return { requested: false }

  const rawToken = randomBytes(32).toString('hex')
  const tokenHash = hashToken(rawToken)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + config.passwordResetTtlMs)

  try {
    // Invalidate any previously issued reset link before issuing a new one.
    await passwordResetTokenModel.deleteMany({ email: normalizedEmail })

    await passwordResetTokenModel.insertOne({
      email: normalizedEmail,
      uid: user.uid,
      tokenHash,
      expiresAt,
      usedAt: null,
      createdAt: now,
    })

    const name = (await findDisplayName(normalizedEmail)) || String(user.displayName || '').trim()

    await sendPasswordResetEmail({
      to: normalizedEmail,
      resetUrl: buildResetUrl(rawToken),
      name,
    })

    return { requested: true }
  } catch (error) {
    // A reset link we could not deliver is useless; do not leave it behind.
    await passwordResetTokenModel.deleteMany({ tokenHash }).catch(() => undefined)

    logServerError('password_reset_email_failed', {
      name: error?.name || 'Error',
      code: error?.code || '',
      message: error?.message || 'Could not send the password reset email.',
    })

    return { requested: false }
  }
}

export const RESET_STATUS = {
  SUCCESS: 'success',
  INVALID: 'invalid',
  EXPIRED: 'expired',
}

/**
 * Consumes a reset token and applies the new password.
 *
 * The password itself is stored by Firebase Auth (the application's only
 * credential store), so it is updated there through the Admin SDK.
 */
export async function resetPasswordWithToken(rawToken, newPassword) {
  const token = String(rawToken || '').trim()
  if (!token) return { status: RESET_STATUS.INVALID }

  await ensurePasswordResetIndexes()

  const tokenHash = hashToken(token)
  const record = await passwordResetTokenModel.findOne({ tokenHash })

  if (!record || record.usedAt) return { status: RESET_STATUS.INVALID }

  if (!record.expiresAt || new Date(record.expiresAt).getTime() <= Date.now()) {
    return { status: RESET_STATUS.EXPIRED }
  }

  const consumed = await passwordResetTokenModel.findOneAndUpdate(
    { _id: record._id, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' },
  )

  if (!consumed) {
    const current = await passwordResetTokenModel.findOne({ _id: record._id })
    return { status: current && !current.usedAt ? RESET_STATUS.EXPIRED : RESET_STATUS.INVALID }
  }

  try {
    await updateFirebasePassword(record.uid, newPassword)
  } catch (error) {
    // Give the user another chance with the same link if the update failed.
    await passwordResetTokenModel
      .updateOne({ _id: record._id }, { $set: { usedAt: null } })
      .catch(() => undefined)

    logServerError('password_reset_update_failed', {
      name: error?.name || 'Error',
      code: error?.code || '',
      message: error?.message || 'Could not update the password.',
    })

    throw error
  }

  await revokeFirebaseRefreshTokens(record.uid).catch(() => undefined)
  await passwordResetTokenModel.deleteMany({ uid: record.uid }).catch(() => undefined)

  return { status: RESET_STATUS.SUCCESS }
}
