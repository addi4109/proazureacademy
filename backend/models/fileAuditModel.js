import { database } from '../database.js'

export const fileAuditLogs = database.collection('fileAuditLogs')

export async function ensureFileAuditIndexes() {
  await Promise.all([
    fileAuditLogs.createIndex({ createdAt: -1 }, { name: 'file_audit_created_at' }),
    fileAuditLogs.createIndex({ event: 1, createdAt: -1 }, { name: 'file_audit_event_created_at' }),
    fileAuditLogs.createIndex({ requestId: 1 }, { name: 'file_audit_request_id' }),
    fileAuditLogs.createIndex({ objectPath: 1 }, { name: 'file_audit_object_path' }),
  ])
}
