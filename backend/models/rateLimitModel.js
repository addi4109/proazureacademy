import { database } from '../mongo.js'

export const rateLimitBuckets = database.collection('rateLimitBuckets')

export async function ensureRateLimitIndexes() {
  await rateLimitBuckets.createIndex(
    { expiresAt: 1 },
    { name: 'rate_limits_expiry', expireAfterSeconds: 0 },
  )
}
