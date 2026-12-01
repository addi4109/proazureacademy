import { ObjectId } from 'mongodb'
import { institutesModel, publicInstitute } from '../models/instituteModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { ensureInstituteIds, generateNextInstituteId } from '../services/instituteIdService.js'

const text = (value) => String(value || '').trim()
const escapeRegExp = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const profileDetailFields = [
  'instituteType',
  'registrationNumber',
  'establishedYear',
  'affiliatedUniversityBoard',
  'location',
  'departments',
  'coursesOffered',
]

function isLegacyNameOnlyProfile(profile) {
  return (
    !profile.source &&
    profile.instituteName &&
    !profile.logoUrl &&
    profileDetailFields.every((field) => !profile[field])
  )
}

export async function migrateLegacyNameOnlyProfiles() {
  const profiles = await instituteProfilesModel.find({ hiddenFromProfiles: { $ne: true } }).toArray()
  const legacyProfiles = profiles.filter(isLegacyNameOnlyProfile)

  for (const profile of legacyProfiles) {
    const existing = await institutesModel.findOne({ instituteName: profile.instituteName })
    if (!existing) {
      await institutesModel.insertOne({
        instituteName: profile.instituteName,
        createdAt: profile.createdAt || new Date(),
        legacyProfileId: profile._id,
      })
    }
    await instituteProfilesModel.updateOne(
      { _id: profile._id },
      { $set: { hiddenFromProfiles: true } },
    )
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

  const result = await institutesModel.updateOne(
    { _id: new ObjectId(id) },
    { $set: { instituteName } },
  )
  if (!result.matchedCount) {
    return res.status(404).json({ error: 'Institute not found.' })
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
