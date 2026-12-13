import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import {
  courseAssignmentsModel,
  publicCourseAssignment,
} from '../models/courseAssignmentModel.js'
import { coursesModel } from '../models/coursesModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { ensureInstituteIds, findInstituteByIdentifier } from '../services/instituteIdService.js'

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

function normalizeRole(value) {
  const role = String(value || '').trim()
  return roleAliases[role.toLowerCase()] || role
}

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeDate(value) {
  return normalizeText(value)
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function todayString() {
  return new Date().toISOString().slice(0, 10)
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function instituteIdValues(value) {
  const id = normalizeText(value)
  const values = id ? [id] : []
  if (id && ObjectId.isValid(id)) values.push(new ObjectId(id))
  return values
}

async function identityFilter(req) {
  const uid = normalizeText(req.firebaseUser?.uid)
  const email = normalizeText(req.firebaseUser?.email).toLowerCase()
  const clauses = []

  if (uid) clauses.push({ firebaseUid: uid })
  if (email) {
    clauses.push({ email: { $regex: `^${escapeRegExp(email)}$`, $options: 'i' } })
  }

  return clauses.length ? { $or: clauses } : null
}

async function getApprovedInstituteContext(req, requestedRole = '') {
  const filter = await identityFilter(req)
  if (!filter) {
    return { reason: 'Please log in to view institute courses.' }
  }

  const approvals = await registrationApprovalModel.find(filter).toArray()
  const role = normalizeRole(requestedRole)
  const institutionApproval = approvals.find(
    (approval) =>
      normalizeRole(approval.role) === 'Institutions and Educators' &&
      normalizeText(approval.status).toLowerCase() === 'approved' &&
      approval.active !== false &&
      normalizeText(approval.instituteId),
  )
  const viewingAssignedRoles =
    Boolean(institutionApproval) && ['Student', 'Faculty'].includes(role)
  const candidates = viewingAssignedRoles
    ? [institutionApproval]
    : approvals.filter((approval) => {
        const approvalRole = normalizeRole(approval.role)
        return role ? approvalRole === role : ['Student', 'Faculty'].includes(approvalRole)
      })
  const approval = candidates.find(
    (candidate) =>
      normalizeText(candidate.status).toLowerCase() === 'approved' &&
      candidate.active !== false &&
      normalizeText(candidate.instituteId),
  )

  if (!approval) {
    return { reason: 'Your account is not approved to view institute courses.' }
  }

  return {
    role: viewingAssignedRoles ? role : normalizeRole(approval.role),
    instituteId: normalizeText(approval.instituteId),
  }
}

export const createCourseAssignment = asyncHandler(async (req, res) => {
  const courseId = normalizeText(req.body?.courseId)
  const role = normalizeRole(req.body?.role)
  const startDate = normalizeDate(req.body?.startDate)
  const endDate = normalizeDate(req.body?.endDate)

  if (!ObjectId.isValid(courseId)) {
    return res.status(400).json({ error: 'Please select a valid course.' })
  }
  if (!['Student', 'Faculty'].includes(role)) {
    return res.status(400).json({ error: 'Please select Student or Faculty.' })
  }
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return res.status(400).json({ error: 'Valid start date and end date are required.' })
  }
  if (startDate > endDate) {
    return res.status(400).json({ error: 'Start date cannot be after end date.' })
  }

  await ensureInstituteIds()
  const course = await coursesModel.findOne({ _id: new ObjectId(courseId) })
  if (!course) return res.status(404).json({ error: 'Course not found.' })

  const institute = await findInstituteByIdentifier(req.body?.instituteId)
  if (!institute) return res.status(404).json({ error: 'Institute not found.' })

  const instituteId = String(institute.instituteId || institute._id)
  const now = new Date()
  const values = {
    courseId: course._id,
    courseTitle: String(course.title || ''),
    instituteId,
    instituteName: String(institute.instituteName || ''),
    role,
    startDate,
    endDate,
    updatedAt: now,
  }

  const assignment = await courseAssignmentsModel.findOneAndUpdate(
    {
      courseId: course._id,
      instituteId,
      role,
    },
    { $set: values, $setOnInsert: { createdAt: now } },
    { upsert: true, returnDocument: 'after' },
  )

  res.json({ ok: true, assignment: publicCourseAssignment(assignment) })
})

export const listCourseAssignments = asyncHandler(async (req, res) => {
  const instituteId = normalizeText(req.query?.instituteId)
  const role = normalizeRole(req.query?.role)
  const filter = {}

  if (instituteId) filter.instituteId = { $in: instituteIdValues(instituteId) }
  if (['Student', 'Faculty'].includes(role)) filter.role = role

  const assignments = await courseAssignmentsModel
    .find(filter)
    .sort({ updatedAt: -1 })
    .toArray()

  res.json({ assignments: assignments.map(publicCourseAssignment) })
})

export const listAssignedCourses = asyncHandler(async (req, res) => {
  const context = await getApprovedInstituteContext(req, normalizeRole(req.query?.role))
  if (context.reason) {
    return res.json({ assignedCourseIds: [], reason: context.reason })
  }

  const assignments = await courseAssignmentsModel
    .find(
      {
        instituteId: { $in: instituteIdValues(context.instituteId) },
        role: context.role,
      },
      { projection: { courseId: 1 } },
    )
    .toArray()

  res.json({
    assignedCourseIds: assignments.map((assignment) => String(assignment.courseId)),
    role: context.role,
    instituteId: context.instituteId,
  })
})

export const deleteCourseAssignment = asyncHandler(async (req, res) => {
  const id = normalizeText(req.params?.id)
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid assignment id.' })
  }

  const result = await courseAssignmentsModel.deleteOne({ _id: new ObjectId(id) })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Course assignment not found.' })
  }

  res.json({ ok: true })
})

export const checkCourseAccess = asyncHandler(async (req, res) => {
  const courseId = normalizeText(req.query?.courseId)
  if (!ObjectId.isValid(courseId)) {
    return res.status(400).json({ error: 'Please select a valid course.' })
  }

  const context = await getApprovedInstituteContext(req, normalizeRole(req.query?.role))
  if (context.reason) {
    return res.json({
      eligible: false,
      reason: context.reason.replace('view institute courses', 'register for institute courses'),
    })
  }

  const role = context.role
  const instituteId = context.instituteId
  const assignment = await courseAssignmentsModel.findOne({
    courseId: new ObjectId(courseId),
    instituteId: { $in: instituteIdValues(instituteId) },
    role,
  })

  if (!assignment) {
    return res.json({
      eligible: false,
      reason: 'This course is not assigned to your institute and role.',
    })
  }

  const startDate = normalizeText(assignment.startDate)
  const endDate = normalizeText(assignment.endDate)
  const today = todayString()

  if (today < startDate) {
    return res.json({
      eligible: false,
      assignment: publicCourseAssignment(assignment),
      reason: `Registration opens on ${startDate}.`,
    })
  }
  if (today > endDate) {
    return res.json({
      eligible: false,
      assignment: publicCourseAssignment(assignment),
      reason: `Registration ended on ${endDate}.`,
    })
  }

  res.json({ eligible: true, assignment: publicCourseAssignment(assignment) })
})
