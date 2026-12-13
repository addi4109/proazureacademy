import crypto from 'node:crypto'
import { database } from '../database.js'

export const adminSessionsModel = database.collection('adminSessions')

export function hashAdminToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

export async function ensureAdminSessionIndexes() {
  await adminSessionsModel.createIndex(
    { expiresAt: 1 },
    { name: 'admin_sessions_expiry', expireAfterSeconds: 0 },
  )
}
