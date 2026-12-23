import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { profilesModel } from '../models/profileModel.js'
import {
  registrationApprovalModel,
  publicRegistration,
} from '../models/registrationApprovalModel.js'
import { institutesModel } from '../models/instituteModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { database } from '../database.js'
import { createDeleteJob } from '../services/dataLifecycleService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import { paginate, readPaging } from '../lib/pagination.js'

const approvalRoles = ['Faculty', 'Collaborators', 'Institutions and Educators', 'Student']

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function normalizeInstituteId(value) {
  const id = String(value || '').trim()
  return /^\d{12}$/.test(id) ? id : ''
}

function normalizeRole(value) {
  const role = String(value || '').trim()
  if (role === 'Learner' || role === 'Learners') return 'Student'
  if (role === 'Collaborators') return 'Faculty'
  return role
}

function getIdentity(value) {
  const text = String(value || '').trim()
  if (text.startsWith('uid:')) return { email: '', firebaseUid: text.slice(4) }
  if (text.startsWith('email:')) return { email: normalizeEmail(text.slice(6)), firebaseUid: '' }
  return { email: normalizeEmail(text), firebaseUid: '' }
}

function getUserKey(user) {
  if (user.firebaseUid) return `uid:${user.firebaseUid}`
  if (user.email) return `email:${user.email}`
  return `${user.source}:${user.id}`
}

function publicUser(user) {
  return {
    id: user.id,
    source: user.source,
    name: user.name || '',
    email: user.email || '',
    role: normalizeRole(user.role) || 'Student',
    instituteId: user.instituteId || '',
    instituteName: user.instituteName || '',
    status: user.status || 'approved',
    active: user.active !== false,
    firebaseUid: user.firebaseUid || '',
    createdAt: user.createdAt || '',
    updatedAt: user.updatedAt || '',
  }
}

function approvalToUser(approval, profile) {
  const identity = {
    email: normalizeEmail(approval.email),
    firebaseUid: String(approval.firebaseUid || ''),
  }

  return publicUser({
    id: approval._id.toString(),
    source: 'approval',
    name: approval.name || profile?.name || '',
    email: identity.email,
    role: approval.role,
    instituteId: approval.instituteId || '',
    instituteName: approval.instituteName || '',
    status: approval.status || 'pending',
    active: approval.active !== false,
    firebaseUid: identity.firebaseUid,
    createdAt: approval.createdAt ? new Date(approval.createdAt).toISOString() : '',
    updatedAt: approval.reviewedAt ? new Date(approval.reviewedAt).toISOString() : '',
  })
}

function profileToUser(profile) {
  const identity = getIdentity(profile.accountId)
  const email = identity.email || normalizeEmail(profile.email)

  return publicUser({
    id: String(profile.accountId),
    source: 'profile',
    name: profile.name || '',
    email,
    role: profile.role || 'Student',
    instituteId: profile.instituteId || '',
    instituteName: profile.instituteName || '',
    status: 'approved',
    active: profile.active !== false,
    firebaseUid: identity.firebaseUid,
    createdAt: profile.createdAt ? new Date(profile.createdAt).toISOString() : '',
    updatedAt: profile.updatedAt ? new Date(profile.updatedAt).toISOString() : '',
  })
}

export const listUsers = asyncHandler(async (req, res) => {
  const search = String(req.query.search || '')
    .trim()
    .toLowerCase()
  const roleFilter = String(req.query.role || '').trim()
  const statusFilter = String(req.query.status || '')
    .trim()
    .toLowerCase()

  const [approvals, profiles] = await Promise.all([
    registrationApprovalModel
      .find({ role: { $in: approvalRoles }, lifecycleStatus: { $ne: 'pending_deletion' } })
      .toArray(),
    profilesModel.find({ lifecycleStatus: { $ne: 'pending_deletion' } }).toArray(),
  ])

  const usersByKey = new Map()

  profiles.forEach((profile) => {
    const identity = getIdentity(profile.accountId)
    const email = identity.email || normalizeEmail(profile.email)
    const key = identity.firebaseUid
      ? `uid:${identity.firebaseUid}`
      : email
        ? `email:${email}`
        : `profile:${profile.accountId}`
    usersByKey.set(key, {
      ...profileToUser(profile),
      _roleSynced: Boolean(profile.role),
    })
  })

  approvals.forEach((approval) => {
    const key = approval.firebaseUid
      ? `uid:${approval.firebaseUid}`
      : normalizeEmail(approval.email)
        ? `email:${normalizeEmail(approval.email)}`
        : `approval:${approval._id.toString()}`
    const existing = usersByKey.get(key)

    if (existing) {
      existing.name = existing.name || approval.name || ''
      existing.email = existing.email || normalizeEmail(approval.email)
      existing.firebaseUid = existing.firebaseUid || String(approval.firebaseUid || '')
      existing.instituteId =
        normalizeInstituteId(approval.instituteId) ||
        existing.instituteId ||
        String(approval.instituteId || '')
      existing.instituteName =
        String(approval.instituteName || '') || existing.instituteName || ''
      existing.status = approval.status || 'pending'
      existing.active = existing.active !== false && approval.active !== false
      // Approved accounts come from profiles, which have no createdAt. The
      // registration approval keeps the actual sign-up date, so reuse it.
      if (!existing.createdAt && approval.createdAt) {
        existing.createdAt = new Date(approval.createdAt).toISOString()
      }
      if (!existing.updatedAt && approval.reviewedAt) {
        existing.updatedAt = new Date(approval.reviewedAt).toISOString()
      }
      if (!existing._roleSynced) existing.role = approval.role
      usersByKey.set(key, existing)
      return
    }

    usersByKey.set(key, {
      ...approvalToUser(approval),
      _roleSynced: true,
    })
  })

  const users = Array.from(usersByKey.values()).map(({ _roleSynced, ...user }) => {
    const resolved = { ...user }
    if (!resolved.createdAt && resolved.updatedAt) resolved.createdAt = resolved.updatedAt
    return publicUser(resolved)
  })

  const filteredUsers = users.filter((user) => {
    const userState = user.active === false ? 'deactivated' : user.status || 'active'
    const matchesRole = !roleFilter || user.role === roleFilter
    const matchesStatus = !statusFilter || userState === statusFilter
    const matchesSearch =
      !search ||
      user.name.toLowerCase().includes(search) ||
      user.email.toLowerCase().includes(search) ||
      user.role.toLowerCase().includes(search) ||
      user.instituteName.toLowerCase().includes(search) ||
      user.instituteId.toLowerCase().includes(search)
    return matchesRole && matchesStatus && matchesSearch
  })

  const sortedUsers = filteredUsers.sort((first, second) =>
    second.createdAt.localeCompare(first.createdAt),
  )
  const { items, pagination } = paginate(sortedUsers, readPaging(req.query))

  res.json({ users: items, ...(pagination ? { pagination } : {}) })
})

function getFirebaseIdentity(record, source) {
  const identity = source === 'profile' ? getIdentity(record.accountId) : { email: '', firebaseUid: '' }

  return {
    uid: String(record.firebaseUid || identity.firebaseUid || '').trim(),
    email: normalizeEmail(record.email || identity.email),
  }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

function auditUserEvent(req, event, outcome, targetType, targetId) {
  void recordSecurityEventForRequest(req, {
    category: 'user',
    event,
    outcome,
    targetType,
    targetId,
  })
}

function getTarget(req) {
  const source = String(req.params.source || '').trim()
  const id = String(req.params.id || '').trim()

  if (source === 'approval') {
    if (!ObjectId.isValid(id)) return { error: 'Invalid user id.' }
    return { source, filter: { _id: new ObjectId(id) } }
  }

  if (source === 'profile') {
    if (!id) return { error: 'Invalid user id.' }
    return { source, filter: { accountId: id } }
  }

  return { error: 'Invalid user source.' }
}

export const deleteUser = asyncHandler(async (req, res) => {
  const target = getTarget(req)
  if (target.error) return res.status(400).json({ error: target.error })

  const model = target.source === 'approval' ? registrationApprovalModel : profilesModel
  const record = await model.findOne(target.filter)
  if (!record) return res.status(404).json({ error: 'User record not found.' })

  const isInstituteAccount =
    target.source === 'approval' && normalizeRole(record.role) === 'Institutions and Educators'

  if (isInstituteAccount) {
    const instituteId = normalizeInstituteId(record.instituteId) || String(record.instituteId || '').trim()
    const instituteName = String(record.instituteName || '').trim()

    let relatedFilter = {}
    if (instituteId) relatedFilter = { instituteId }
    else if (instituteName) relatedFilter = { instituteName }
    else relatedFilter = { _id: record._id }

    const related = await registrationApprovalModel.find(relatedFilter).toArray()
    const targets = related.length ? related : [record]

    let totalApprovals = 0
    let totalProfiles = 0
    let firebaseResult = { status: 'deleted' }
    const relatedAccountIds = []
    const relatedResetClauses = []

    for (const accountRecord of targets) {
      const identity = {
        uid: String(accountRecord.firebaseUid || '').trim(),
        email: normalizeEmail(accountRecord.email),
      }
      if (identity.uid) {
        relatedAccountIds.push(`uid:${identity.uid}`)
        relatedResetClauses.push({ uid: identity.uid })
      }
      if (identity.email) {
        relatedAccountIds.push(`email:${identity.email}`)
        relatedResetClauses.push({ email: identity.email })
      }
      const filters = identityFilters(identity)
      const jobResult = await createDeleteJob(
        {
          source: 'approval',
          targetFilter: { _id: accountRecord._id },
          identity,
          approvalFilter: filters.approval,
          profileFilter: filters.profile,
          fallbackSource: 'approval',
        },
        req.dataLifecycle || req.app?.locals?.dataLifecycle,
      )

      if (!jobResult.ok) {
        const firebaseStatus = String(jobResult.firebase?.status || '')
        if (jobResult.lifecycle?.status === 'needs_attention' || firebaseStatus === 'not_attempted') {
          return res.status(500).json({ error: 'Server error.', requestId: req.requestId })
        }
        const status = firebaseStatus === 'not_configured' ? 503 : 502
        return res.status(status).json({ error: 'Could not delete Firebase Auth user.' })
      }

      totalApprovals += Number(jobResult.deleted?.approvals) || 0
      totalProfiles += Number(jobResult.deleted?.profiles) || 0
      firebaseResult = jobResult.firebase || firebaseResult
    }

    const profileFilter = instituteId
      ? { $or: [{ accountInstituteId: instituteId }, { instituteId: instituteId }, { instituteName }] }
      : { instituteName }
    await instituteProfilesModel.deleteMany(profileFilter)

    const instituteFilter = instituteId
      ? { $or: [{ instituteId: instituteId }, { instituteName }] }
      : { instituteName }
    await institutesModel.deleteMany(instituteFilter)

    const otherFilter = instituteId ? { instituteId } : { instituteName }
    for (const collectionName of ['courseAssignments', 'onlineSessions', 'documents', 'enrollments']) {
      try {
        await database.collection(collectionName).deleteMany(otherFilter)
      } catch {
        // ignore collection errors
      }
    }

    // Cascade per-account data (learning progress, reset tokens) without touching certificates.
    try {
      const uniqueAccountIds = [...new Set(relatedAccountIds)]
      if (uniqueAccountIds.length) {
        await database.collection('learningEnrollments').deleteMany({ accountId: { $in: uniqueAccountIds } })
      }
    } catch {
      // ignore collection errors
    }
    try {
      if (relatedResetClauses.length) {
        await database.collection('passwordResetTokens').deleteMany({ $or: relatedResetClauses })
      }
    } catch {
      // ignore collection errors
    }

    auditUserEvent(req, 'institute_account_deletion_requested', 'requested', 'approval', String(req.params?.id || ''))
    return res.json({
      ok: true,
      firebase: firebaseResult,
      deleted: { approvals: totalApprovals, profiles: totalProfiles },
      lifecycle: { status: 'completed' },
    })
  }

  const identity = getFirebaseIdentity(record, target.source)
  const filters = identityFilters(identity)
  const result = await createDeleteJob(
    {
      source: target.source,
      targetFilter: target.filter,
      identity,
      approvalFilter: filters.approval,
      profileFilter: filters.profile,
      fallbackSource: target.source,
    },
    req.dataLifecycle || req.app?.locals?.dataLifecycle,
  )

  if (!result.ok) {
    const firebaseStatus = String(result.firebase?.status || '')
    if (result.lifecycle?.status === 'needs_attention' || firebaseStatus === 'not_attempted') {
      return res.status(500).json({ error: 'Server error.', requestId: req.requestId })
    }
    const status = firebaseStatus === 'not_configured' ? 503 : 502
    return res.status(status).json({ error: 'Could not delete Firebase Auth user.' })
  }

  if (!result.deleted.approvals && !result.deleted.profiles) {
    return res.status(404).json({ error: 'User record not found.' })
  }

  // Cascade per-account data without touching certificates.
  try {
    const accountIds = [
      identity.uid ? `uid:${identity.uid}` : '',
      identity.email ? `email:${identity.email}` : '',
    ].filter(Boolean)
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

  auditUserEvent(req, 'user_deletion_requested', 'requested', target.source, String(req.params?.id || ''))
  res.json({
    ok: true,
    firebase: result.firebase,
    deleted: { approvals: result.deleted.approvals, profiles: result.deleted.profiles },
    lifecycle: result.lifecycle,
  })
})

export const setUserActive = (active) =>
  asyncHandler(async (req, res) => {
    const target = getTarget(req)
    if (target.error) return res.status(400).json({ error: target.error })

    const model = target.source === 'approval' ? registrationApprovalModel : profilesModel
    const record = await model.findOne({
      ...target.filter,
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    if (!record) return res.status(404).json({ error: 'User record not found.' })

    const filters = identityFilters(getFirebaseIdentity(record, target.source))
    if (filters.approval || filters.profile) {
      await Promise.all([
        filters.approval
          ? registrationApprovalModel.updateMany(filters.approval, { $set: { active } })
          : Promise.resolve(),
        filters.profile
          ? profilesModel.updateMany(filters.profile, { $set: { active } })
          : Promise.resolve(),
      ])
    } else {
      await model.updateOne(target.filter, { $set: { active } })
    }

    const saved = await model.findOne(target.filter)
    auditUserEvent(
      req,
      active ? 'user_activated' : 'user_deactivated',
      active ? 'activated' : 'deactivated',
      target.source,
      String(req.params?.id || ''),
    )
    res.json({
      ok: true,
      user: target.source === 'approval' ? publicRegistration(saved) : publicUser(profileToUser(saved)),
    })
  })
