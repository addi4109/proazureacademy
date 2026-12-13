import { createHash, randomInt, randomBytes } from 'node:crypto'
import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import {
  verifyFirebaseIdToken,
  findFirebaseUserByEmail,
  createFirebaseCustomToken,
} from '../lib/firebaseAdmin.js'
import { loginOtpModel, ensureLoginOtpIndexes } from '../models/loginOtpModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { sendLoginOtpEmail } from './mailService.js'

export const loginOtpDependencies = {
  verifyFirebaseIdToken,
  findFirebaseUserByEmail,
  createFirebaseCustomToken,
  sendLoginOtpEmail,
  ensureLoginOtpIndexes,
}

export const OTP_LENGTH = 8
export const OTP_TTL_MS = 5 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000
export const OTP_MAX_REQUESTS_PER_WINDOW = 5
export const OTP_REQUEST_WINDOW_MS = 15 * 60 * 1000

export const LOGIN_OTP_STATUS = {
  SUCCESS: 'success',
  INVALID: 'invalid',
  EXPIRED: 'expired',
  LOCKED: 'locked',
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function hashOtp(rawOtp) {
  return createHash('sha256').update(String(rawOtp)).digest('hex')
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

function hashChallengeToken(rawToken) {
  return createHash('sha256').update(String(rawToken)).digest('hex')
}

export async function requestLoginOtp(idToken) {
  const token = String(idToken || '').trim()
  if (!token) {
    const error = new Error('Missing authentication token.')
    error.code = 'missing_token'
    throw error
  }

  let decoded
  try {
    decoded = await loginOtpDependencies.verifyFirebaseIdToken(token, { requireEmailVerification: true })
  } catch (error) {
    const err = new Error('Invalid or expired authentication session.')
    err.code = error?.code || 'invalid_token'
    throw err
  }

  const email = normalizeEmail(decoded?.email)
  const uid = String(decoded?.uid || '').trim()

  if (!uid || !isValidEmail(email)) {
    const error = new Error('Invalid account.')
    error.code = 'invalid_account'
    throw error
  }

  if (decoded?.email_verified !== true) {
    const error = new Error('Please verify your email before logging in.')
    error.code = 'email_not_verified'
    throw error
  }

  loginOtpDependencies.ensureLoginOtpIndexes().catch((error) => {
    logServerError('login_otp_index_failed', { name: error?.name, message: error?.message })
  })

  const now = new Date()

  // Resolve the display name while the database checks run; it is only used in
  // the email body and would otherwise add another serial round trip.
  const namePromise = findDisplayName(email)

  // Cooldown and rolling-window limits are independent reads; run them together.
  const windowStart = new Date(now.getTime() - OTP_REQUEST_WINDOW_MS)
  const [latest, recentCount] = await Promise.all([
    loginOtpModel
      .find({ email })
      .sort({ createdAt: -1 })
      .limit(1)
      .toArray()
      .then((rows) => (Array.isArray(rows) && rows.length ? rows[0] : null))
      .catch(() => null),
    loginOtpModel
      .countDocuments({ email, createdAt: { $gte: windowStart } })
      .catch(() => 0),
  ])

  // Cooldown: if a recent OTP exists, do not issue a new one.
  if (latest && latest.createdAt && now.getTime() - new Date(latest.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    return { requested: true, email, expiresIn: OTP_TTL_MS, resent: false }
  }

  if (recentCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
    const error = new Error('Too many verification code requests. Please try again later.')
    error.code = 'rate_limited'
    throw error
  }

  // Invalidate any previously issued OTPs for this email while retaining them
  // for per-account request rate limiting.
  await loginOtpModel
    .updateMany(
      { email, usedAt: null, superseded: { $ne: true } },
      { $set: { superseded: true } },
    )
    .catch(() => undefined)

  const rawOtp = generateOtp()
  const otpHash = hashOtp(rawOtp)
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS)
  const challengeToken = randomBytes(32).toString('hex')
  const challengeTokenHash = hashChallengeToken(challengeToken)

  try {
    await loginOtpModel.insertOne({
      email,
      uid,
      otpHash,
      challengeTokenHash,
      expiresAt,
      usedAt: null,
      superseded: false,
      attempts: 0,
      createdAt: now,
    })

    const name = (await namePromise) || String(decoded?.name || '').trim()

    await loginOtpDependencies.sendLoginOtpEmail({ to: email, otp: rawOtp, name })
    return { requested: true, email, expiresIn: OTP_TTL_MS, challengeToken, resent: true }
  } catch (error) {
    await loginOtpModel.deleteMany({ otpHash }).catch(() => undefined)
    logServerError('login_otp_email_failed', {
      name: error?.name || 'Error',
      code: error?.code || '',
      message: error?.message || 'Could not send the login verification code.',
    })
    const err = new Error('Could not send the verification code. Please try again.')
    err.code = 'email_delivery_failed'
    throw err
  }
}

export async function verifyLoginOtp(email, otp, challengeToken) {
  const normalizedEmail = normalizeEmail(email)
  const code = String(otp || '').trim()
  const suppliedChallengeToken = String(challengeToken || '').trim()

  if (!isValidEmail(normalizedEmail) || !/^\d{8}$/.test(code) || !suppliedChallengeToken) {
    return { status: LOGIN_OTP_STATUS.INVALID }
  }

  loginOtpDependencies.ensureLoginOtpIndexes().catch((error) => {
    logServerError('login_otp_index_failed', { name: error?.name, message: error?.message })
  })

  const otpHash = hashOtp(code)

  const challengeTokenHash = hashChallengeToken(suppliedChallengeToken)
  const record = await loginOtpModel.findOne({
    email: normalizedEmail,
    challengeTokenHash,
    superseded: { $ne: true },
    usedAt: null,
    expiresAt: { $gt: new Date() },
  })

  if (!record) {
    const expired = await loginOtpModel.findOne({
      email: normalizedEmail,
      challengeTokenHash,
      superseded: { $ne: true },
      usedAt: null,
      expiresAt: { $lte: new Date() },
    })
    return { status: expired ? LOGIN_OTP_STATUS.EXPIRED : LOGIN_OTP_STATUS.INVALID }
  }

  if (Number(record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    await loginOtpModel.updateOne({ _id: record._id }, { $set: { usedAt: new Date() } }).catch(() => undefined)
    return { status: LOGIN_OTP_STATUS.LOCKED }
  }

  if (record.otpHash !== otpHash) {
    // Only a wrong code burns an attempt, so a successful login skips this write.
    await loginOtpModel.updateOne({ _id: record._id }, { $inc: { attempts: 1 } }).catch(() => undefined)
    return { status: LOGIN_OTP_STATUS.INVALID }
  }

  const consumed = await loginOtpModel.findOneAndUpdate(
    { _id: record._id, usedAt: null },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!consumed) {
    return { status: LOGIN_OTP_STATUS.INVALID }
  }

  // The OTP record was issued from a verified Firebase ID token whose uid was
  // already checked for a disabled account. Reuse that uid rather than paying
  // for a second getUserByEmail round trip; a deleted or disabled account is
  // still rejected by Firebase when the custom token is exchanged for a session.
  let uid = String(record.uid || '').trim()
  if (!uid) {
    try {
      const user = await loginOtpDependencies.findFirebaseUserByEmail(normalizedEmail)
      if (!user?.uid || user.disabled) return { status: LOGIN_OTP_STATUS.INVALID }
      uid = String(user.uid)
    } catch {
      return { status: LOGIN_OTP_STATUS.INVALID }
    }
  }

  try {
    const customToken = await loginOtpDependencies.createFirebaseCustomToken(uid, {
      email: normalizedEmail,
      loginOtp: true,
    })
    return { status: LOGIN_OTP_STATUS.SUCCESS, customToken, uid, email: normalizedEmail }
  } catch (error) {
    logServerError('login_otp_custom_token_failed', { name: error?.name, message: error?.message })
    return { status: LOGIN_OTP_STATUS.INVALID }
  }
}
