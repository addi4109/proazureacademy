import { database } from '../database.js'

export const loginOtpModel = database.collection('loginOtps')

let indexPromise = null

export function ensureLoginOtpIndexes() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      loginOtpModel.createIndex({ otpHash: 1 }, { unique: true }),
      // Compound so the resend-cooldown lookup (email + newest first) is served
      // straight from the index instead of scanning the caller's OTP history.
      loginOtpModel.createIndex({ email: 1, createdAt: -1 }),
      loginOtpModel.createIndex({ uid: 1 }),
      loginOtpModel.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 }),
    ]).catch((error) => {
      indexPromise = null
      throw error
    })
  }
  return indexPromise
}
