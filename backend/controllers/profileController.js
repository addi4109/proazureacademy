import { asyncHandler } from '../middlewares/asyncHandler.js'
import { config } from '../config.js'
import { profilesModel, publicProfile } from '../models/profileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

const allowedRoles = ['Student', 'Faculty', 'Institutions and Educators']

function normalizeRole(value) {
  const role = String(value || '').trim()
  if (role === 'Learner' || role === 'Learners') return 'Student'
  if (role === 'Collaborators') return 'Faculty'
  return allowedRoles.includes(role) ? role : ''
}

function readAccountId(req) {
  return String(req.params.accountId || '').trim()
}

function readProfile(body, verifiedEmail = '') {
  const source = body?.profile || body || {}
  const options = Array.isArray(source.options)
    ? source.options.map((option) => String(option || '').trim()).filter(Boolean)
    : []

  const values = {
    name: String(source.name || '').trim(),
    phone: String(source.phone || '').trim(),
    location: String(source.location || '').trim(),
    course: String(source.course || '').trim(),
    class: String(source.class || '').trim(),
    department: String(source.department || '').trim(),
    bio: String(source.bio || '').trim(),
    options,
    image: typeof source.image === 'string' ? source.image : '',
    updatedAt: new Date(),
  }

  const email = String(verifiedEmail || '').trim().toLowerCase()
  if (email) values.email = email

  return values
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function identityParts(accountId, email) {
  const value = String(accountId || '').trim()
  const emailValue = String(email || '').trim().toLowerCase()
  if (value.startsWith('uid:')) {
    return { uid: value.slice(4).trim(), email: emailValue }
  }
  if (value.startsWith('email:')) {
    return { email: value.slice(6).trim().toLowerCase() }
  }
  if (value.includes('@')) {
    return { email: value.toLowerCase() }
  }
  return { uid: value, email: emailValue }
}

async function resolveInstituteFields(accountId, role, email, fallback = {}) {
  const identity = identityParts(accountId, email)
  const clauses = []
  if (identity.uid) clauses.push({ firebaseUid: identity.uid })
  if (identity.email) {
    clauses.push({ email: { $regex: `^${escapeRegExp(identity.email)}$`, $options: 'i' } })
  }
  if (!clauses.length) {
    return {
      instituteId: String(fallback.instituteId || ''),
      instituteName: String(fallback.instituteName || ''),
    }
  }

  const approvals = await registrationApprovalModel
    .find({ $or: clauses })
    .sort({ createdAt: -1 })
    .toArray()
  const matchingRole = approvals.find((approval) => normalizeRole(approval.role) === role)
  const eligibleRole = approvals.find((approval) =>
    ['Student', 'Faculty'].includes(normalizeRole(approval.role)),
  )
  const approval = matchingRole || eligibleRole || approvals[0]

  return {
    instituteId: String(approval?.instituteId || fallback.instituteId || ''),
    instituteName: String(approval?.instituteName || fallback.instituteName || ''),
  }
}

function matchesVerifiedIdentity(approval, uid, email) {
  const approvalUid = String(approval?.firebaseUid || '').trim()
  const approvalEmail = String(approval?.email || '').trim().toLowerCase()

  if (uid && approvalUid === uid) return true

  return Boolean(email && approvalEmail === email && (!approvalUid || approvalUid === uid))
}

async function resolveAuthoritativeRole(req, fallbackRole = '') {
  const uid = String(req.firebaseUser?.uid || '').trim()
  const email = String(req.firebaseUser?.email || '').trim().toLowerCase()
  const clauses = []

  if (uid) clauses.push({ firebaseUid: uid })
  if (email) {
    clauses.push({ email: { $regex: `^${escapeRegExp(email)}$`, $options: 'i' } })
  }

  if (!clauses.length) return normalizeRole(fallbackRole)

  const approvals = await registrationApprovalModel
    .find({ $or: clauses, lifecycleStatus: { $ne: 'pending_deletion' } })
    .sort({ createdAt: -1 })
    .toArray()

  const approved = approvals.find(
    (approval) =>
      matchesVerifiedIdentity(approval, uid, email) &&
      String(approval.status || '').trim().toLowerCase() === 'approved' &&
      approval.active !== false,
  )

  return normalizeRole(approved?.role) || normalizeRole(fallbackRole)
}

export const getProfile = asyncHandler(async (req, res) => {
  const accountId = readAccountId(req)
  if (!accountId) return res.status(400).json({ error: 'Account id is required.' })

  const profile = await profilesModel.findOne({ accountId })
  if (!profile) return res.json({ profile: null })

  const instituteFields = await resolveInstituteFields(
    accountId,
    profile.role,
    profile.email,
    profile,
  )
  res.json({ profile: publicProfile({ ...profile, ...instituteFields }) })
})

export const saveProfile = asyncHandler(async (req, res) => {
  const accountId = readAccountId(req)
  if (!accountId) return res.status(400).json({ error: 'Account id is required.' })

  const values = readProfile(req.body, req.firebaseUser?.email)
  const existing = await profilesModel.findOne({ accountId })

  function isFinalYearStudent(course, studentClass) {
    const normalizedCourse = String(course || '').trim()
    const normalizedClass = String(studentClass || '').trim()
    return (
      (normalizedCourse === 'Diploma' && normalizedClass === 'Third Year') ||
      (normalizedCourse === 'Degree' && normalizedClass === 'Final Year')
    )
  }
  const email = values.email || String(existing?.email || '').trim().toLowerCase()
  const role = await resolveAuthoritativeRole(req, existing?.role)
  const instituteFields = await resolveInstituteFields(accountId, role, email, existing)

  values.role = role
  Object.assign(values, instituteFields)

  const isStudentFinalYear = role === 'Student' && isFinalYearStudent(values.course, values.class)
  const delay = Number(config.studentGraduationDeletionDelayMs) || 365 * 24 * 60 * 60 * 1000
  let accountExpiryAt = existing?.accountExpiryAt ? new Date(existing.accountExpiryAt) : null
  if (role === 'Student') {
    if (isStudentFinalYear) {
      if (!accountExpiryAt || Number.isNaN(accountExpiryAt.getTime())) {
        accountExpiryAt = new Date(Date.now() + delay)
      }
    } else {
      accountExpiryAt = null
    }
  } else {
    accountExpiryAt = null
  }
  values.accountExpiryAt = accountExpiryAt

  await profilesModel.updateOne(
    { accountId },
    { $set: { accountId, ...values } },
    { upsert: true },
  )

  // Keep the registration approval in sync so deletion scheduling is consistent.
  if (role === 'Student') {
    const identity = identityParts(accountId, email)
    const clauses = []
    if (identity.uid) clauses.push({ firebaseUid: identity.uid })
    if (identity.email) {
      clauses.push({ email: { $regex: `^${escapeRegExp(identity.email)}$`, $options: 'i' } })
    }
    if (clauses.length) {
      await registrationApprovalModel.updateMany(
        { $or: clauses },
        { $set: { accountExpiryAt } },
      )
    }
  }

  res.json({ profile: publicProfile({ accountId, ...values }) })
})

export const saveRole = asyncHandler(async (req, res) => {
  const accountId = readAccountId(req)
  if (!accountId) return res.status(400).json({ error: 'Account id is required.' })

  const existing = await profilesModel.findOne({ accountId })
  const role = await resolveAuthoritativeRole(req, existing?.role)
  if (!role) return res.status(403).json({ error: 'Role can only be assigned after approval.' })

  const instituteFields = await resolveInstituteFields(accountId, role, existing?.email, existing)
  const values = { role, ...instituteFields, updatedAt: new Date() }

  await profilesModel.updateOne(
    { accountId },
    { $set: { accountId, ...values } },
    { upsert: true },
  )

  const profile = await profilesModel.findOne({ accountId })
  void recordSecurityEventForRequest(req, {
    category: 'profile',
    event: 'role_changed',
    outcome: 'success',
    targetType: 'profile',
    targetId: accountId,
  })
  res.json({ profile: publicProfile(profile || { accountId, ...values }) })
})
