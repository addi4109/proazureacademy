import { config } from '../config.js'
import { database } from '../database.js'
import { profilesModel } from '../models/profileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { createDeleteJob } from './dataLifecycleService.js'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function isFinalYearStudent(course, studentClass) {
  const normalizedCourse = String(course || '').trim()
  const normalizedClass = String(studentClass || '').trim()
  return (
    (normalizedCourse === 'Diploma' && normalizedClass === 'Third Year') ||
    (normalizedCourse === 'Degree' && normalizedClass === 'Final Year')
  )
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')
}

function identityFromProfile(profile) {
  const accountId = String(profile?.accountId || '').trim()
  let uid = ''
  let email = normalizeEmail(profile?.email)
  if (accountId.startsWith('uid:')) uid = accountId.slice(4).trim()
  else if (accountId.startsWith('email:')) email = normalizeEmail(accountId.slice(6)) || email
  return { uid, email }
}

function identityFilters({ uid, email }) {
  const emailMatch = email ? { $regex: `^${escapeRegExp(email)}$`, $options: 'i' } : null
  const approvalClauses = []
  const profileClauses = []

  if (uid) {
    approvalClauses.push({ firebaseUid: uid })
    profileClauses.push({ accountId: `uid:${uid}` })
  }

  if (emailMatch) {
    approvalClauses.push({ email: emailMatch })
    profileClauses.push({ accountId: `email:${email}` }, { email: emailMatch })
  }

  return {
    approval: approvalClauses.length ? { $or: approvalClauses } : null,
    profile: profileClauses.length ? { $or: profileClauses } : null,
  }
}

export async function runStudentGraduationDeletions(options = {}) {
  const deps = options.dataLifecycle || {}
  const now = options.now ? new Date(options.now) : new Date()
  const delay = Number(config.studentGraduationDeletionDelayMs) || 365 * 24 * 60 * 60 * 1000

  const dueProfiles = await profilesModel
    .find({
      role: 'Student',
      accountExpiryAt: { $ne: null, $lte: now },
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    .toArray()

  let processed = 0
  let deleted = 0

  for (const profile of dueProfiles) {
    if (!isFinalYearStudent(profile.course, profile.class)) continue
    processed += 1

    const identity = identityFromProfile(profile)
    if (!identity.uid && !identity.email) continue

    const filters = identityFilters(identity)
    const result = await createDeleteJob(
      {
        source: 'profile',
        targetFilter: { accountId: String(profile.accountId) },
        identity,
        approvalFilter: filters.approval,
        profileFilter: filters.profile,
        fallbackSource: 'profile',
      },
      deps,
    )

    if (!result.ok) continue

    deleted += 1

    // Cascade per-account data without touching certificates.
    try {
      const accountIds = [identity.uid ? `uid:${identity.uid}` : '', identity.email ? `email:${identity.email}` : ''].filter(Boolean)
      if (accountIds.length) {
        await database.collection('learningEnrollments').deleteMany({ accountId: { $in: accountIds } })
      }
    } catch {
      // ignore collection errors
    }
    try {
      const enrollmentClauses = []
      if (identity.uid) enrollmentClauses.push({ firebaseUid: identity.uid })
      if (identity.email) enrollmentClauses.push({ email: identity.email })
      if (enrollmentClauses.length) {
        await database.collection('enrollments').deleteMany({ $or: enrollmentClauses })
      }
    } catch {
      // ignore collection errors
    }
    try {
      const tokenClauses = []
      if (identity.uid) tokenClauses.push({ uid: identity.uid })
      if (identity.email) tokenClauses.push({ email: identity.email })
      if (tokenClauses.length) {
        await database.collection('passwordResetTokens').deleteMany({ $or: tokenClauses })
      }
    } catch {
      // ignore collection errors
    }
  }

  return { processed, deleted, delay }
}