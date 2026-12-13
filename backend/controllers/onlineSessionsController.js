import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import {
  onlineSessionsModel,
  publicOnlineSession,
} from '../models/onlineSessionsModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { ensureInstituteIds, findInstituteByIdentifier } from '../services/instituteIdService.js'

const roleAliases = {
  student: 'Student',
  learner: 'Student',
  learners: 'Student',
  faculty: 'Faculty',
  collaborator: 'Faculty',
  collaborators: 'Faculty',
}

function normalizeRole(value) {
  const role = String(value || '').trim()
  return roleAliases[role.toLowerCase()] || role
}

function normalizeText(value) {
  return String(value || '').trim()
}

function isValidDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`))
}

function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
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

function assignmentKey(assignment) {
  return `${assignment.instituteId}|${assignment.role}`
}

function uniqueAssignments(assignments) {
  const seen = new Set()
  return assignments.filter((assignment) => {
    const key = assignmentKey(assignment)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function normalizeAssignmentRows(value, defaultRole = '') {
  const rows = Array.isArray(value) ? value : []
  return uniqueAssignments(
    rows
      .map((row) => ({
        instituteId: normalizeText(row?.instituteId),
        instituteName: normalizeText(row?.instituteName),
        role: normalizeRole(row?.role || defaultRole),
      }))
      .filter(
        (row) => row.instituteId && ['Student', 'Faculty'].includes(row.role),
      ),
  )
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
  if (!filter) return { reason: 'Please log in to view online sessions.' }

  const approvals = await registrationApprovalModel.find(filter).toArray()
  const candidates = approvals.filter((approval) => {
    const role = normalizeRole(approval.role)
    return requestedRole ? role === requestedRole : ['Student', 'Faculty'].includes(role)
  })
  const approval = candidates.find(
    (candidate) =>
      normalizeText(candidate.status).toLowerCase() === 'approved' &&
      candidate.active !== false &&
      normalizeText(candidate.instituteId),
  )

  if (!approval) return { reason: 'Your account is not approved to view online sessions.' }

  return {
    role: normalizeRole(approval.role),
    instituteId: normalizeText(approval.instituteId),
  }
}

export const createOnlineSession = asyncHandler(async (req, res) => {
  const title = normalizeText(req.body?.title)
  const banner = String(req.body?.banner || '').trim()
  const description = normalizeText(req.body?.description)
  const date = normalizeText(req.body?.date)
  const time = normalizeText(req.body?.time)
  const meetingLink = normalizeText(req.body?.meetingLink)
  const requestedInstituteId = normalizeText(req.body?.instituteId)
  const role = normalizeRole(req.body?.role)

  if (!title || !banner || !description || !date || !time || !meetingLink) {
    return res.status(400).json({ error: 'Fill in every session field.' })
  }
  if (!isValidDate(date)) {
    return res.status(400).json({ error: 'Enter a valid session date.' })
  }
  if (!isValidTime(time)) {
    return res.status(400).json({ error: 'Enter a valid session time.' })
  }
  if (role && !['Student', 'Faculty'].includes(role)) {
    return res.status(400).json({ error: 'Please select Student or Faculty.' })
  }
  if (Boolean(requestedInstituteId) !== Boolean(role)) {
    return res
      .status(400)
      .json({ error: 'Select both institute and target role, or leave both blank.' })
  }

  try {
    const url = new URL(meetingLink)
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error()
  } catch {
    return res.status(400).json({ error: 'Enter a valid meeting link.' })
  }

  await ensureInstituteIds()
  let assignments = []
  if (requestedInstituteId) {
    const institute = await findInstituteByIdentifier(requestedInstituteId)
    if (!institute) return res.status(404).json({ error: 'Institute not found.' })

    assignments = [
      {
        instituteId: String(institute.instituteId || institute._id),
        instituteName: String(institute.instituteName || ''),
        role,
      },
    ]
  }

  const result = await onlineSessionsModel.insertOne({
    title,
    banner,
    description,
    date,
    time,
    meetingLink,
    instituteId: assignments[0]?.instituteId || '',
    instituteName: assignments[0]?.instituteName || '',
    role: assignments[0]?.role || '',
    assignments,
    createdAt: new Date(),
  })

  const session = await onlineSessionsModel.findOne({ _id: result.insertedId })
  res.json({ ok: true, session: publicOnlineSession(session) })
})

export const listOnlineSessions = asyncHandler(async (req, res) => {
  const sessions = await onlineSessionsModel.find({}).sort({ createdAt: -1 }).toArray()
  res.json({ sessions: sessions.map(publicOnlineSession) })
})

export const assignOnlineSession = asyncHandler(async (req, res) => {
  const id = normalizeText(req.params?.id)
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid session id.' })
  }

  const requestedAssignments = normalizeAssignmentRows(
    req.body?.assignments,
    normalizeRole(req.body?.role),
  )
  if (!requestedAssignments.length) {
    return res.status(400).json({ error: 'Select at least one institute and target role.' })
  }

  await ensureInstituteIds()
  const resolvedAssignments = []
  for (const assignment of requestedAssignments) {
    const institute = await findInstituteByIdentifier(assignment.instituteId)
    if (!institute) {
      return res.status(404).json({ error: 'One of the selected institutes was not found.' })
    }

    resolvedAssignments.push({
      ...assignment,
      instituteId: String(institute.instituteId || institute._id),
      instituteName: String(institute.instituteName || ''),
    })
  }

  const session = await onlineSessionsModel.findOne({ _id: new ObjectId(id) })
  if (!session) {
    return res.status(404).json({ error: 'Online session not found.' })
  }

  const assignments = uniqueAssignments([
    ...publicOnlineSession(session).assignments,
    ...resolvedAssignments,
  ])
  await onlineSessionsModel.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        assignments,
        instituteId: assignments[0]?.instituteId || '',
        instituteName: assignments[0]?.instituteName || '',
        role: assignments[0]?.role || '',
      },
    },
  )

  const updatedSession = await onlineSessionsModel.findOne({ _id: new ObjectId(id) })
  res.json({ ok: true, session: publicOnlineSession(updatedSession) })
})

export const listMyOnlineSessions = asyncHandler(async (req, res) => {
  const context = await getApprovedInstituteContext(req, normalizeRole(req.query?.role))
  if (context.reason) {
    return res.json({ sessions: [], reason: context.reason })
  }

  const instituteIds = instituteIdValues(context.instituteId)
  const legacyMatch = {
    instituteId: { $in: instituteIds },
    role: context.role,
  }
  const sessions = await onlineSessionsModel
    .find({
      $or: [
        {
          assignments: {
            $elemMatch: {
              instituteId: { $in: instituteIds },
              role: context.role,
            },
          },
        },
        { $and: [{ assignments: { $exists: false } }, legacyMatch] },
        { $and: [{ assignments: { $size: 0 } }, legacyMatch] },
      ],
    })
    .sort({ date: 1, time: 1 })
    .toArray()

  res.json({
    sessions: sessions.map(publicOnlineSession),
    role: context.role,
    instituteId: context.instituteId,
  })
})

export const deleteOnlineSession = asyncHandler(async (req, res) => {
  const id = normalizeText(req.params?.id)
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid session id.' })
  }

  const result = await onlineSessionsModel.deleteOne({ _id: new ObjectId(id) })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Online session not found.' })
  }

  res.json({ ok: true })
})
