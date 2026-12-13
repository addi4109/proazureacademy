import { database } from '../database.js'

export const passwordResetTokenModel = database.collection('passwordResetTokens')

let indexPromise = null

export function ensurePasswordResetIndexes() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      passwordResetTokenModel.createIndex({ tokenHash: 1 }, { unique: true }),
      passwordResetTokenModel.createIndex({ email: 1 }),
      // Keep expired documents for a day so the API can distinguish
      // "expired" links from made-up tokens, then let the database drop them.
      passwordResetTokenModel.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 24 * 60 * 60 },
      ),
    ]).catch((error) => {
      indexPromise = null
      throw error
    })
  }

  return indexPromise
}
