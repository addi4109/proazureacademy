import { database } from '../database.js'

export const passwordResetOtpModel = database.collection('passwordResetOtps')

let indexPromise = null

export function ensurePasswordResetOtpIndexes() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      passwordResetOtpModel.createIndex({ otpHash: 1 }, { unique: true }),
      passwordResetOtpModel.createIndex({ email: 1 }),
      passwordResetOtpModel.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 }),
    ]).catch((error) => {
      indexPromise = null
      throw error
    })
  }
  return indexPromise
}
