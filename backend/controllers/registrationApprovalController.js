import { ObjectId } from '../lib/objectId.js'
import {
  publicRegistration,
  registrationApprovalModel,
} from '../models/registrationApprovalModel.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { ensureInstituteIds, findInstituteByIdentifier } from '../services/instituteIdService.js'
import { profilesModel } from '../models/profileModel.js'
import { database } from '../database.js'
import { createDeleteJob } from '../services/dataLifecycleService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'
import { config } from '../config.js'
import {
  isMailConfigured,
  isSupportMailConfigured,
  sendSupportEmail,
} from '../services/mailService.js'

const roleAliases = {
  student: 'Student',
  learner: 'Student',
  learners: 'Student',
  faculty: 'Faculty',
  collaborator: 'Faculty',
  collaborators: 'Faculty',
  institution: 'Institutions and Educators',
  institutions: 'Institutions and Educators',
  institute: 'Institutions and Educators',
  educator: 'Institutions and Educators',
  educators: 'Institutions and Educators',
  'institution and educator': 'Institutions and Educators',
  'institutions and educators': 'Institutions and Educators',
  'institutions-educators': 'Institutions and Educators',
}
const approvalRoles = ['Faculty', 'Institutions and Educators', 'Student']
const instituteRole = 'Institutions and Educators'
const studentRole = 'Student'
const facultyRole = 'Faculty'

export const INSTITUTE_ACCOUNT_EXISTS_MESSAGE =
  'An account is already registered for this institute. Please sign in instead.'

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function normalizeUid(value) {
  return String(value || '').trim()
}

function normalizeRole(value) {
  const role = String(value || '').trim()
  const key = role.toLowerCase()
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') return role
  if (Object.prototype.hasOwnProperty.call(roleAliases, key)) return roleAliases[key]
  return role
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase()
}

function auditRegistrationEvent(req, event, outcome, targetId, reasonCode) {
  void recordSecurityEventForRequest(req, {
    category: 'registration',
    event,
    outcome,
    reasonCode,
    targetType: 'registration',
    targetId,
  })
}

function roleValues(value) {
  const role = normalizeRole(value)
  const values = new Set([role])

  Object.entries(roleAliases).forEach(([alias, target]) => {
    if (target === role) values.add(alias)
  })

  return [...values]
}

function isApprovalRole(role) {
  return approvalRoles.includes(normalizeRole(role))
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function getIdentity({ email = '', uid = '' } = {}) {
  return {
    email: normalizeEmail(email),
    uid: normalizeUid(uid),
  }
}

function matchesIdentity(approval, identity) {
  const approvalUid = normalizeUid(approval?.firebaseUid)
  const approvalEmail = normalizeEmail(approval?.email)

  if (identity.uid && approvalUid === identity.uid) return true

  return Boolean(
    identity.email &&
      approvalEmail === identity.email &&
      (!approvalUid || approvalUid === identity.uid),
  )
}

async function findApprovalsForIdentity(identity) {
  const clauses = []

  if (identity.uid) clauses.push({ firebaseUid: identity.uid })
  if (identity.email) {
    clauses.push({ email: { $regex: `^${escapeRegExp(identity.email)}$`, $options: 'i' } })
  }

  if (!clauses.length) return []

  return registrationApprovalModel
    .find({ $or: clauses, lifecycleStatus: { $ne: 'pending_deletion' } })
    .toArray()
}

function instituteIdValues(value) {
  const id = normalizeUid(value)
  const values = id ? [id] : []
  if (id && ObjectId.isValid(id)) values.push(new ObjectId(id))
  return values
}

function instituteIdentifierValues(institute, canonicalInstituteId) {
  const values = []
  const seen = new Set()
  const candidates = [
    canonicalInstituteId,
    institute?.instituteId,
    institute?._id ? String(institute._id) : '',
  ]

  for (const candidate of candidates) {
    for (const value of instituteIdValues(candidate)) {
      const key = value instanceof ObjectId ? `oid:${value.toHexString()}` : `str:${value}`
      if (seen.has(key)) continue
      seen.add(key)
      values.push(value)
    }
  }

  return values
}

async function findExistingInstituteAccount(institute, canonicalInstituteId, identity) {
  const orClauses = [{ instituteId: { $in: instituteIdentifierValues(institute, canonicalInstituteId) } }]
  const instituteName = String(institute?.instituteName || '').trim()
  if (instituteName) {
    orClauses.push({ instituteName: { $regex: `^${escapeRegExp(instituteName)}$`, $options: 'i' } })
  }

  const records = await registrationApprovalModel
    .find({
      role: { $in: roleValues(instituteRole) },
      lifecycleStatus: { $ne: 'pending_deletion' },
      status: { $nin: ['rejected'] },
      $or: orClauses,
    })
    .toArray()

  return records.find((record) => !matchesIdentity(record, identity)) || null
}

async function ensurePendingRegistration({ name, email, role, firebaseUid, instituteId, instituteName }) {
  const identity = getIdentity({ email, uid: firebaseUid })
  const approvals = await findApprovalsForIdentity(identity)
  if (approvals.some((approval) => normalizeRole(approval.role) !== normalizeRole(role))) {
    return res.status(400).json({ error: "Role cannot be changed after registration." })
  }
  const existing = approvals.find(
    (approval) => matchesIdentity(approval, identity) && normalizeRole(approval.role) === role,
  )

  if (existing) return existing

  const result = await registrationApprovalModel.insertOne({
    name,
    email,
    role,
    firebaseUid,
    instituteId,
    instituteName,
    status: 'pending',
    createdAt: new Date(),
    reviewedAt: null,
    reviewedBy: '',
  })

  return registrationApprovalModel.findOne({ _id: result.insertedId })
}

export async function getAuthorizedInstituteApproval(req) {
  const identity = getIdentity({
    email: req.firebaseUser?.email,
    uid: req.firebaseUser?.uid,
  })
  const approvals = await findApprovalsForIdentity(identity)
  return approvals.find(
    (candidate) =>
      matchesIdentity(candidate, identity) &&
      normalizeRole(candidate.role) === instituteRole &&
      normalizeStatus(candidate.status) === 'approved' &&
      candidate.active !== false &&
      normalizeUid(candidate.instituteId),
  ) || null
}

export async function getAuthorizedInstitute(req) {
  const approval = await getAuthorizedInstituteApproval(req)
  return approval ? normalizeUid(approval.instituteId) : null
}

function instituteRegistrationRecipients() {
  const configured = Array.isArray(config.registrationNotificationRecipients)
    ? config.registrationNotificationRecipients.filter(Boolean)
    : []
  const recipients = configured.length
    ? configured
    : [config.smtpEmail || 'proazureacademy@gmail.com'].filter(Boolean)

  if (config.smtpSupportEmail && !recipients.includes(config.smtpSupportEmail)) {
    return [...recipients, config.smtpSupportEmail]
  }
  return recipients
}

// Sends the admin verification alert and the institute's acknowledgement.
// Mail failures never affect the registration response.
async function sendInstituteRegistrationMails({ name, email, instituteId, instituteName }) {
  if (!(isMailConfigured() || isSupportMailConfigured())) return

  const submittedAt = new Date().toLocaleString('en-IN')
  const adminEmails = instituteRegistrationRecipients()

  void (async () => {
    try {
      await sendSupportEmail({
        to: adminEmails,
        subject: `New institute registration needs verification: ${instituteName}`,
        text: [
          'A new institute registration has been submitted and requires verification.',
          '',
          `Institute: ${instituteName}`,
          `Institute ID: ${instituteId}`,
          `Contact name: ${name}`,
          `Contact email: ${email}`,
          `Submitted: ${submittedAt}`,
          '',
          'Please review the registration and complete the verification from the admin panel.',
          '',
          'ProAzure Academy',
        ].join('\n'),
      })
    } catch {
      // Ignore mail delivery failures.
    }
  })()

  void (async () => {
    try {
      await sendSupportEmail({
        to: email,
        subject: 'ProAzure Academy institute registration received',
        text: [
          `Hello ${name},`,
          '',
          `Thank you for registering ${instituteName} with ProAzure Academy.`,
          '',
          'Your registration has reached our dedicated verification team. They will review the institute details and complete the verification process.',
          'You will receive another email as soon as the verification is finished or if any additional information is needed.',
          '',
          `Institute: ${instituteName}`,
          `Institute ID: ${instituteId}`,
          `Registered email: ${email}`,
          `Submitted: ${submittedAt}`,
          '',
          'If you have questions in the meantime, reply to this email or contact our support team.',
          '',
          'ProAzure Academy',
        ].join('\n'),
      })
    } catch {
      // Ignore mail delivery failures.
    }
  })()
}

export const createRegistration = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const email = normalizeEmail(req.firebaseUser?.email)
  const firebaseUid = normalizeUid(req.firebaseUser?.uid)
  const role = normalizeRole(req.body?.role)
  const requestedInstituteId = String(req.body?.instituteId || '').trim()
  const requestedInstituteName = String(req.body?.instituteName || '').trim()

  if (!name || !email || !firebaseUid || !isApprovalRole(role)) {
    return res.status(400).json({ error: 'Valid name, email, role and account id are required.' })
  }

  if (!requestedInstituteId) {
    return res.status(400).json({ error: 'Please select your institute.' })
  }

  await ensureInstituteIds()
  const selectedInstitute = await findInstituteByIdentifier(requestedInstituteId)
  if (!selectedInstitute) {
    return res.status(400).json({ error: 'Please select a valid institute.' })
  }

  const instituteId = String(selectedInstitute.instituteId || selectedInstitute._id)
  const instituteName = String(selectedInstitute.instituteName || requestedInstituteName)

  const identity = getIdentity({ email, uid: firebaseUid })
  const approvals = await findApprovalsForIdentity(identity)
  const existing = approvals.find(
    (approval) => matchesIdentity(approval, identity) && normalizeRole(approval.role) === role,
  )

  // Only one user account may be registered per institute for institute registration.
  if (role === instituteRole) {
    const existingInstituteAccount = await findExistingInstituteAccount(selectedInstitute, instituteId, identity)
    if (existingInstituteAccount) {
      auditRegistrationEvent(
        req,
        'registration_denied',
        'denied',
        String(existingInstituteAccount._id),
        'institute_account_exists',
      )
      return res.status(409).json({ error: INSTITUTE_ACCOUNT_EXISTS_MESSAGE })
    }
  }

  if (existing && normalizeStatus(existing.status) === 'approved' && existing.active !== false) {
    if (normalizeRole(role) !== normalizeRole(existing.role)) {
      return res.status(400).json({ error: 'Role cannot be changed after registration.' })
    }

    const sensitiveChanged =
      name !== String(existing.name || '') ||
      normalizeUid(instituteId) !== normalizeUid(existing.instituteId) ||
      instituteName !== String(existing.instituteName || '') ||
      normalizeUid(firebaseUid) !== normalizeUid(existing.firebaseUid) ||
      email !== normalizeEmail(existing.email)

    if (!sensitiveChanged) {
      return res.json({ ok: true, approval: publicRegistration(existing), alreadyApproved: true })
    }

    // Preserve the currently approved details while the changed details are reviewed.
    const approvedSnapshot = {
      name: String(existing.name || ''),
      role: normalizeRole(existing.role),
      firebaseUid: normalizeUid(existing.firebaseUid),
      email: normalizeEmail(existing.email),
      instituteId: normalizeUid(existing.instituteId),
      instituteName: String(existing.instituteName || ''),
      active: existing.active !== false,
    }

    const transition = await registrationApprovalModel.updateOne(
      {
        _id: existing._id,
        status: 'approved',
        lifecycleStatus: { $ne: 'pending_deletion' },
      },
      {
        $set: {
          name,
          firebaseUid,
          instituteId,
          instituteName,
          status: 'pending',
          active: false,
          approvedSnapshot,
          reapprovalRequestedAt: new Date(),
          updatedAt: new Date(),
        },
      },
    )

    if (!transition.matchedCount) {
      return res.status(409).json({ error: 'Registration state changed. Please try again.' })
    }

    const reapproval = await registrationApprovalModel.findOne({ _id: existing._id })
    auditRegistrationEvent(req, 'registration_created', 'created', String(existing._id), 'reapproval_requested')
    if (role === instituteRole) {
      void sendInstituteRegistrationMails({ name, email, instituteId, instituteName })
    }
    return res.status(201).json({ ok: true, approval: publicRegistration(reapproval || existing), reapproval: true })
  }

  // Users can never change their own approval status. A rejected or
  // deactivated registration must be re-opened by an administrator.
  if (existing && normalizeStatus(existing.status) === 'rejected') {
    return res.status(403).json({
      error: 'This registration has been rejected. Please contact support.',
    })
  }

  if (existing && existing.active === false) {
    return res.status(403).json({
      error: 'This account is deactivated. Please contact support.',
    })
  }

  const pending = await ensurePendingRegistration({
    name,
    email,
    role,
    firebaseUid,
    instituteId,
    instituteName,
  })
  // Only refresh applicant-provided fields; never clear an administrator's
  // review or reset approval status from here, and never toggle `active`.
  await registrationApprovalModel.updateOne(
    { _id: pending._id },
    {
      $set: {
        name,
        role,
        firebaseUid,
        instituteId,
        instituteName,
        status: 'pending',
      },
    },
  )

  const approval = await registrationApprovalModel.findOne({ _id: pending._id })
  auditRegistrationEvent(req, 'registration_created', 'created', String(pending._id))
  if (role === instituteRole && !existing) {
    void sendInstituteRegistrationMails({ name, email, instituteId, instituteName })
  }
  res.status(201).json({ ok: true, approval: publicRegistration(approval || pending) })
})

// Public pre-registration check: only one user account may be registered per institute.
export const checkInstituteAccountExists = asyncHandler(async (req, res) => {
  const requestedInstituteId = String(req.query?.instituteId || '').trim()

  if (!requestedInstituteId) {
    return res.status(400).json({ error: 'Please select your institute.' })
  }

  await ensureInstituteIds()
  const selectedInstitute = await findInstituteByIdentifier(requestedInstituteId)
  if (!selectedInstitute) {
    return res.status(400).json({ error: 'Please select a valid institute.' })
  }

  const instituteId = String(selectedInstitute.instituteId || selectedInstitute._id)
  const existingInstituteAccount = await findExistingInstituteAccount(
    selectedInstitute,
    instituteId,
    { email: '', uid: '' },
  )

  res.json({
    exists: Boolean(existingInstituteAccount),
    error: existingInstituteAccount ? INSTITUTE_ACCOUNT_EXISTS_MESSAGE : '',
  })
})

export const getRegistrationStatus = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.firebaseUser?.email)
  const uid = normalizeUid(req.firebaseUser?.uid)
  const role = normalizeRole(req.query?.role)

  if (!email && !uid) return res.status(400).json({ error: 'Authenticated account is required.' })

  const identity = getIdentity({ email, uid })

  // Include the profile's active flag so clients can gate a login on one round
  // trip instead of a separate profile lookup. Both reads run together.
  const profileFilters = []
  if (uid) profileFilters.push({ accountId: `uid:${uid}` })
  if (email) {
    profileFilters.push({ accountId: `email:${email}` })
    profileFilters.push({ email: { $regex: `^${escapeRegExp(email)}$`, $options: 'i' } })
  }
  const [approvals, profile] = await Promise.all([
    findApprovalsForIdentity(identity),
    profileFilters.length
      ? profilesModel.findOne(
          { $or: profileFilters },
          { projection: { active: 1 } },
        )
      : Promise.resolve(null),
  ])
  const candidates = approvals.filter((approval) => matchesIdentity(approval, identity))
  const approval = role
    ? candidates.find((candidate) => normalizeRole(candidate.role) === role) || null
    : candidates[0] || null
  const status = approval
    ? approval.active === false
      ? 'deactivated'
      : normalizeStatus(approval.status) || 'pending'
    : 'pending'

  const visibleApproval = approval
    ? {
        id: String(approval._id),
        status,
        active: approval.active !== false,
        role: normalizeRole(approval.role),
        instituteName: String(approval.instituteName || ''),
      }
    : null

  const profileActive = profile ? profile.active !== false : null

  res.json({ status, approval: visibleApproval, profileActive })
})

export const listRegistrations = asyncHandler(async (req, res) => {
  const role = normalizeRole(req.query?.role)
  const instituteId = normalizeUid(req.query?.instituteId)
  const status = normalizeStatus(req.query?.status)
  const filter = {
    role: { $in: [...new Set(approvalRoles.flatMap((item) => roleValues(item)))] },
  }

  if (role) filter.role = { $in: roleValues(role) }
  if (instituteId) filter.instituteId = { $in: instituteIdValues(instituteId) }
  if (status) filter.status = status
  filter.lifecycleStatus = { $ne: 'pending_deletion' }

  const registrations = await registrationApprovalModel.find(filter).sort({ createdAt: -1 }).toArray()

  res.json({ registrations: registrations.map(publicRegistration) })
})

export const listInstituteStudents = asyncHandler(async (req, res) => {
  const instituteId = await getAuthorizedInstitute(req)

  if (!instituteId) {
    return res.status(403).json({ error: 'Your institute account is not approved to manage students.' })
  }

  const students = await registrationApprovalModel
    .find({
      role: { $in: roleValues(studentRole) },
      instituteId: { $in: instituteIdValues(instituteId) },
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    .sort({ createdAt: -1 })
    .toArray()

  res.json({ students: students.map(publicRegistration), instituteId })
})

export const listInstituteFaculty = asyncHandler(async (req, res) => {
  const instituteId = await getAuthorizedInstitute(req)

  if (!instituteId) {
    return res.status(403).json({ error: 'Your institute account is not approved to manage faculty.' })
  }

  const faculty = await registrationApprovalModel
    .find({
      role: { $in: roleValues(facultyRole) },
      instituteId: { $in: instituteIdValues(instituteId) },
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    .sort({ createdAt: -1 })
    .toArray()

  res.json({ faculty: faculty.map(publicRegistration), instituteId })
})

export const decideRegistration = (status) =>
  asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid approval id.' })
    }

    if (!req.admin?.email && !req.admin?.id) {
      return res.status(403).json({ error: 'Administrator authorization is required.' })
    }

    const current = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    if (!current) {
      return res.status(404).json({ error: 'Registration request not found.' })
    }

    if (normalizeStatus(current.status) !== 'pending') {
      return res.status(409).json({ error: 'This registration has already been reviewed.' })
    }

    if (
      status === 'approved' &&
      normalizeRole(current.role) === instituteRole &&
      !normalizeUid(current.instituteId)
    ) {
      return res.status(400).json({
        error: 'This institution registration has no institute selected and cannot be approved.',
      })
    }

    // Administrators cannot approve/reject their own registration.
    const adminEmail = normalizeEmail(req.admin?.email)
    if (adminEmail && normalizeEmail(current.email) === adminEmail) {
      return res.status(403).json({ error: 'You cannot review your own registration.' })
    }

    const reviewedBy = String(req.admin?.email || 'admin')
    const update = {
      reviewedAt: new Date(),
      reviewedBy,
      approvedSnapshot: null,
      reapprovalRequestedAt: null,
    }

    if (status === 'rejected' && current.approvedSnapshot) {
      const snapshot = current.approvedSnapshot
      Object.assign(update, {
        name: String(snapshot.name || current.name || ''),
        role: normalizeRole(snapshot.role || current.role),
        firebaseUid: normalizeUid(snapshot.firebaseUid || current.firebaseUid),
        email: normalizeEmail(snapshot.email || current.email),
        instituteId: normalizeUid(snapshot.instituteId || current.instituteId),
        instituteName: String(snapshot.instituteName || current.instituteName || ''),
        active: snapshot.active !== false,
        status: 'approved',
      })
    } else {
      update.status = status
      if (status === 'approved') {
        // Approved accounts are active by default.
        update.active = true
      }
    }

    const updateResult = await registrationApprovalModel.updateOne(
      { _id: new ObjectId(id), status: 'pending', lifecycleStatus: { $ne: 'pending_deletion' } },
      { $set: update },
    )

    if (!updateResult.matchedCount) {
      return res.status(409).json({ error: 'This registration has already been reviewed.' })
    }

    const approval = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      lifecycleStatus: { $ne: 'pending_deletion' },
    })

    // Keep the database user profile in sync with the approval decision.
    if (approval) {
      const uid = normalizeUid(approval.firebaseUid)
      const emailMatch = normalizeEmail(approval.email)
        ? { $regex: `^${escapeRegExp(normalizeEmail(approval.email))}$`, $options: 'i' }
        : null
      const profileFilters = []
      if (uid) profileFilters.push({ accountId: `uid:${uid}` })
      if (emailMatch) {
        profileFilters.push({ accountId: `email:${normalizeEmail(approval.email)}` })
        profileFilters.push({ email: emailMatch })
      }

      const profileSet =
        status === 'approved'
          ? {
              active: true,
              role: normalizeRole(approval.role),
              instituteId: normalizeUid(approval.instituteId),
              instituteName: String(approval.instituteName || ''),
              updatedAt: new Date(),
            }
          : { updatedAt: new Date() }

      if (profileFilters.length) {
        await profilesModel
          .updateMany({ $or: profileFilters }, { $set: profileSet })
          .catch(() => undefined)
      }
    }

    auditRegistrationEvent(
      req,
      status === 'approved' ? 'registration_approved' : 'registration_rejected',
      status,
      id,
    )
    res.json({ ok: true, approval: publicRegistration(approval) })
  })

export const decideInstituteStudent = (status) =>
  asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid student id.' })
    }

    const instituteId = await getAuthorizedInstitute(req)
    if (!instituteId) {
      return res.status(403).json({ error: 'Your institute account is not approved to manage students.' })
    }

    const reviewedBy = String(req.firebaseUser?.email || 'institute')
    const currentStudent = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      role: { $in: roleValues(studentRole) },
      instituteId: { $in: instituteIdValues(instituteId) },
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    if (!currentStudent) {
      return res.status(404).json({ error: 'Student registration not found for your institute.' })
    }
    if (normalizeStatus(currentStudent.status) !== 'pending') {
      return res.status(409).json({ error: 'This registration has already been reviewed.' })
    }

    const result = await registrationApprovalModel.updateOne(
      {
        _id: new ObjectId(id),
        role: { $in: roleValues(studentRole) },
        instituteId: { $in: instituteIdValues(instituteId) },
        status: 'pending',
        lifecycleStatus: { $ne: 'pending_deletion' },
      },
      {
        $set: {
          status,
          reviewedAt: new Date(),
          reviewedBy,
        },
      },
    )

    if (!result.matchedCount) {
      return res.status(404).json({ error: 'Student registration not found for your institute.' })
    }

    const student = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    auditRegistrationEvent(
      req,
      status === 'approved' ? 'registration_approved' : 'registration_rejected',
      status,
      id,
    )
    res.json({ ok: true, student: publicRegistration(student) })
  })

export const decideInstituteFaculty = (status) =>
  asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid faculty id.' })
    }

    const instituteId = await getAuthorizedInstitute(req)
    if (!instituteId) {
      return res.status(403).json({ error: 'Your institute account is not approved to manage faculty.' })
    }

    const reviewedBy = String(req.firebaseUser?.email || 'institute')
    const currentFaculty = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      role: { $in: roleValues(facultyRole) },
      instituteId: { $in: instituteIdValues(instituteId) },
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    if (!currentFaculty) {
      return res.status(404).json({ error: 'Faculty registration not found for your institute.' })
    }
    if (normalizeStatus(currentFaculty.status) !== 'pending') {
      return res.status(409).json({ error: 'This registration has already been reviewed.' })
    }

    const result = await registrationApprovalModel.updateOne(
      {
        _id: new ObjectId(id),
        role: { $in: roleValues(facultyRole) },
        instituteId: { $in: instituteIdValues(instituteId) },
        status: 'pending',
        lifecycleStatus: { $ne: 'pending_deletion' },
      },
      {
        $set: {
          status,
          reviewedAt: new Date(),
          reviewedBy,
        },
      },
    )

    if (!result.matchedCount) {
      return res.status(404).json({ error: 'Faculty registration not found for your institute.' })
    }

    const faculty = await registrationApprovalModel.findOne({
      _id: new ObjectId(id),
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    auditRegistrationEvent(
      req,
      status === 'approved' ? 'registration_approved' : 'registration_rejected',
      status,
      id,
    )
    res.json({ ok: true, faculty: publicRegistration(faculty) })
  })

async function findScopedInstituteMember(req, id, role, label) {
  if (!ObjectId.isValid(id)) {
    return { error: `Invalid ${label} id.` , status: 400 }
  }

  const instituteId = await getAuthorizedInstitute(req)
  if (!instituteId) {
    return {
      error: `Your institute account is not approved to manage ${label}.`,
      status: 403,
    }
  }

  const record = await registrationApprovalModel.findOne({
    _id: new ObjectId(id),
    role: { $in: roleValues(role) },
    instituteId: { $in: instituteIdValues(instituteId) },
    lifecycleStatus: { $ne: 'pending_deletion' },
  })
  if (!record) {
    return {
      error: `${label.charAt(0).toUpperCase() + label.slice(1)} registration not found for your institute.`,
      status: 404,
    }
  }

  return { record }
}

function identityFiltersForRecord(record) {
  const uid = normalizeUid(record.firebaseUid)
  const email = normalizeEmail(record.email)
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

function firebaseIdentityForRecord(record) {
  return {
    uid: normalizeUid(record.firebaseUid),
    email: normalizeEmail(record.email),
  }
}

function setInstituteMemberActive(role, label, active, responseKey) {
  return asyncHandler(async (req, res) => {
    const target = await findScopedInstituteMember(req, req.params.id, role, label)
    if (target.error) return res.status(target.status).json({ error: target.error })

    if (normalizeStatus(target.record.status) !== 'approved') {
      return res.status(400).json({ error: `Only approved ${label} can be ${active ? 'activated' : 'deactivated'}.` })
    }

    const filters = identityFiltersForRecord(target.record)
    // Only flip the specific membership record in scope; never blanket-update
    // every registration for this identity across institutes and roles.
    await Promise.all([
      registrationApprovalModel.updateOne(
        { _id: target.record._id, lifecycleStatus: { $ne: 'pending_deletion' } },
        { $set: { active } },
      ),
      filters.profile
        ? profilesModel.updateMany(filters.profile, { $set: { active } })
        : Promise.resolve(),
    ])

    const saved = await registrationApprovalModel.findOne({
      _id: target.record._id,
      lifecycleStatus: { $ne: 'pending_deletion' },
    })
    auditRegistrationEvent(
      req,
      active ? 'account_activated' : 'account_deactivated',
      active ? 'activated' : 'deactivated',
      String(target.record._id),
    )
    res.json({ ok: true, [responseKey]: publicRegistration(saved) })
  })
}

function deleteInstituteMember(role, label, responseKey) {
  return asyncHandler(async (req, res) => {
    const target = await findScopedInstituteMember(req, req.params.id, role, label)
    if (target.error) return res.status(target.status).json({ error: target.error })

    const filters = identityFiltersForRecord(target.record)
    const result = await createDeleteJob(
      {
        source: 'institute',
        identity: firebaseIdentityForRecord(target.record),
        approvalFilter: filters.approval,
        profileFilter: filters.profile,
        fallbackSource: 'approval',
        targetFilter: { _id: target.record._id },
      },
      req.dataLifecycle || req.app?.locals?.dataLifecycle,
    )

    if (!result.ok) {
      const firebaseStatus = String(result.firebase?.status || '')
      if (result.lifecycle?.status === 'needs_attention' || firebaseStatus === 'not_attempted') {
        return res.status(500).json({ error: 'Server error.', requestId: req.requestId })
      }
      const status = firebaseStatus === 'not_configured' ? 503 : 502
      return res.status(status).json({ error: 'Could not delete this account.' })
    }

    // Cascade per-account data without touching certificates.
    const uid = normalizeUid(target.record.firebaseUid)
    const email = normalizeEmail(target.record.email)
    try {
      const accountIds = [uid ? `uid:${uid}` : '', email ? `email:${email}` : ''].filter(Boolean)
      if (accountIds.length) {
        await database.collection('learningEnrollments').deleteMany({ accountId: { $in: accountIds } })
      }
    } catch {
      // ignore collection errors
    }
    try {
      const enrollmentClauses = []
      if (uid) enrollmentClauses.push({ firebaseUid: uid })
      if (email) enrollmentClauses.push({ email })
      if (enrollmentClauses.length) {
        await database.collection('enrollments').deleteMany({ $or: enrollmentClauses })
      }
    } catch {
      // ignore collection errors
    }
    try {
      const tokenClauses = []
      if (uid) tokenClauses.push({ uid })
      if (email) tokenClauses.push({ email })
      if (tokenClauses.length) {
        await database.collection('passwordResetTokens').deleteMany({ $or: tokenClauses })
      }
    } catch {
      // ignore collection errors
    }

    auditRegistrationEvent(req, 'user_deletion_requested', 'requested', String(target.record._id))
    res.json({
      ok: true,
      firebase: result.firebase,
      deleted: { approvals: result.deleted.approvals, profiles: result.deleted.profiles },
      [responseKey]: publicRegistration(target.record),
      lifecycle: result.lifecycle,
    })
  })
}

export const setInstituteStudentActive = (active) =>
  setInstituteMemberActive(studentRole, 'students', active, 'student')
export const setInstituteFacultyActive = (active) =>
  setInstituteMemberActive(facultyRole, 'faculty', active, 'faculty')
export const deleteInstituteStudent = () => deleteInstituteMember(studentRole, 'students', 'student')
export const deleteInstituteFaculty = () => deleteInstituteMember(facultyRole, 'faculty', 'faculty')
