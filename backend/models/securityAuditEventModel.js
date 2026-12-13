import { database } from '../database.js'

export const securityAuditEvents = database.collection('securityAuditEvents')

export async function ensureSecurityAuditIndexes() {
  await Promise.all([
    securityAuditEvents.createIndex({ createdAt: -1 }, { name: 'security_audit_created_at' }),
    securityAuditEvents.createIndex({ event: 1, createdAt: -1 }, { name: 'security_audit_event_created_at' }),
    securityAuditEvents.createIndex({ requestId: 1 }, { name: 'security_audit_request_id' }),
    securityAuditEvents.createIndex({ outcome: 1 }, { name: 'security_audit_outcome' }),
    securityAuditEvents.createIndex({ category: 1 }, { name: 'security_audit_category' }),
    securityAuditEvents.createIndex({ 'actor.uidHash': 1 }, { name: 'security_audit_actor_uid_hash' }),
    securityAuditEvents.createIndex({ 'actor.emailHash': 1 }, { name: 'security_audit_actor_email_hash' }),
  ])
}
