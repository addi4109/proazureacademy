import { ObjectId } from '../lib/objectId.js'
import { institutesModel, publicInstitute } from '../models/instituteModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { profilesModel } from '../models/profileModel.js'
import { documentsModel } from '../models/documentModel.js'
import { courseAssignmentsModel } from '../models/courseAssignmentModel.js'
import { onlineSessionsModel } from '../models/onlineSessionsModel.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { ensureInstituteIds, generateNextInstituteId } from '../services/instituteIdService.js'
import { logServerError } from '../lib/redactedLogger.js'

const text = (value) => String(value || '').trim()
const escapeRegExp = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const exactNamePattern = (value) => ({ $regex: `^${escapeRegExp(value)}$`, $options: 'i' })

async function propagateInstituteName(institute, oldName, newName) {
  const ids = [...new Set([institute?.instituteId, institute?._id].map((value) => String(value || '').trim()).filter(Boolean))]
  const normalizedOldName = oldName.toLowerCase()
  const matchesOldName = (value) => Boolean(normalizedOldName) && text(value).toLowerCase() === normalizedOldName

  const clauses = []
  ids.forEach((id) => {
    clauses.push({ instituteId: id }, { accountInstituteId: id })
  })
  if (oldName) clauses.push({ instituteName: exactNamePattern(oldName) })
  if (!clauses.length) return
  const filter = { $or: clauses }

  const renameAll = async (model) => {
    const docs = await model.find(filter).toArray()
    for (const doc of docs) {
      await model.updateOne({ _id: doc._id }, { $set: { instituteName: newName } })
    }
  }

  await renameAll(instituteProfilesModel)
  await renameAll(registrationApprovalModel)
  await renameAll(profilesModel)
  await renameAll(documentsModel)
  await renameAll(courseAssignmentsModel)

  // Online sessions keep the institute name on the session and on each assignment entry.
  const sessions = await onlineSessionsModel.find({}).toArray()
  for (const session of sessions) {
    const assignments = Array.isArray(session.assignments) ? session.assignments : []
    const touchesSession =
      ids.includes(text(session.instituteId)) || matchesOldName(session.instituteName)
    let assignmentsChanged = false
    const nextAssignments = assignments.map((assignment) => {
      const touchesAssignment =
        ids.includes(text(assignment?.instituteId)) || matchesOldName(assignment?.instituteName)
      if (!touchesAssignment) return assignment
      assignmentsChanged = true
      return { ...assignment, instituteName: newName }
    })
    if (!touchesSession && !assignmentsChanged) continue
    const updates = {}
    if (touchesSession) updates.instituteName = newName
    if (assignmentsChanged) updates.assignments = nextAssignments
    await onlineSessionsModel.updateOne({ _id: session._id }, { $set: updates })
  }
}
export const listInstitutes = asyncHandler(async (req, res) => {
  const institutes = await institutesModel.find({}).sort({ createdAt: 1 }).toArray()
  res.json({ institutes: institutes.map(publicInstitute) })
})

export const createInstitute = asyncHandler(async (req, res) => {
  const instituteName = text(req.body?.instituteName)

  if (!instituteName) {
    return res.status(400).json({ error: 'Institute name is required.' })
  }

  const existing = await institutesModel.findOne({
    instituteName: { $regex: `^${escapeRegExp(instituteName)}$`, $options: 'i' },
  })
  if (existing) {
    return res.status(409).json({ error: 'This institute is already added.' })
  }

  await ensureInstituteIds()
  const document = {
    instituteId: await generateNextInstituteId(),
    instituteName,
    createdAt: new Date(),
  }
  const result = await institutesModel.insertOne(document)
  res.status(201).json({ institute: publicInstitute({ ...document, _id: result.insertedId }) })
})

export const updateInstitute = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid institute id.' })
  }

  const instituteName = text(req.body?.instituteName)
  if (!instituteName) {
    return res.status(400).json({ error: 'Institute name is required.' })
  }

  const duplicate = await institutesModel.findOne({
    instituteName: { $regex: `^${escapeRegExp(instituteName)}$`, $options: 'i' },
    _id: { $ne: new ObjectId(id) },
  })
  if (duplicate) {
    return res.status(409).json({ error: 'This institute is already added.' })
  }

  const existing = await institutesModel.findOne({ _id: new ObjectId(id) })
  if (!existing) {
    return res.status(404).json({ error: 'Institute not found.' })
  }

  const oldName = text(existing.instituteName)
  const result = await institutesModel.updateOne(
    { _id: new ObjectId(id) },
    { $set: { instituteName } },
  )
  if (!result.matchedCount) {
    return res.status(404).json({ error: 'Institute not found.' })
  }

  try {
    await propagateInstituteName(existing, oldName, instituteName)
  } catch (error) {
    logServerError('institute_name_propagation_failed', error, req)
  }

  const institute = await institutesModel.findOne({ _id: new ObjectId(id) })
  res.json({ institute: publicInstitute(institute) })
})

export const deleteInstitute = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid institute id.' })
  }

  const result = await institutesModel.deleteOne({ _id: new ObjectId(id) })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Institute not found.' })
  }

  res.json({ ok: true })
})
