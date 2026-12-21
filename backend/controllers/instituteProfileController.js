import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { instituteProfilesModel, publicInstituteProfile } from '../models/instituteProfileModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'
import { getAuthorizedInstituteApproval } from './registrationApprovalController.js'
import {
  generateNextInstituteId,
  isProfileInstituteIdTaken,
  normalizeInstituteId,
} from '../services/instituteIdService.js'

const text = (value) => String(value || '').trim()
const MAX_LOGO_BYTES = 200 * 1024
const ALLOWED_LOGO_MIME_TYPES = new Set(['image/jpeg', 'image/png'])
const LOGO_RULES_ERROR =
  'Please add the logo in JPG, JPEG or PNG format only. The image must be below 200 KB.'

function validateLogoFile(file) {
  if (!file) return ''
  const type = String(file.mimetype || '').toLowerCase()
  if (!ALLOWED_LOGO_MIME_TYPES.has(type) || Number(file.size) > MAX_LOGO_BYTES) {
    return LOGO_RULES_ERROR
  }
  return ''
}

const profileFields = [
  'accountInstituteId',
  'accountEmail',
  'instituteName',
  'instituteType',
  'instituteCode',
  'establishedYear',
  'affiliatedUniversityBoard',
  'location',
  'departments',
  'coursesOffered',
]

function readFields(body, { requireInstituteName = true } = {}) {
  const fields = {}
  profileFields.forEach((field) => {
    fields[field] = text(body?.[field])
  })

  if (requireInstituteName && !fields.instituteName) {
    return { error: 'Institute name is required.' }
  }

  return { fields }
}

async function findProfile(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: 'Invalid institute profile id.' })
    return null
  }

  const profile = await instituteProfilesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!profile) {
    res.status(404).json({ error: 'Institute profile not found.' })
    return null
  }

  return profile
}

export const listInstituteProfiles = asyncHandler(async (req, res) => {
  const profiles = await instituteProfilesModel
    .find({ hiddenFromProfiles: { $ne: true } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ profiles: profiles.map(publicInstituteProfile) })
})

export const listMyInstituteProfile = asyncHandler(async (req, res) => {
  const approval = await getAuthorizedInstituteApproval(req)
  if (!approval) {
    return res.status(403).json({ error: 'Your institute account is not approved.' })
  }

  const baseFilter = { hiddenFromProfiles: { $ne: true } }
  const approvalInstituteId = String(approval.instituteId || '')
  let profile = null

  if (approvalInstituteId) {
    profile = await instituteProfilesModel.findOne({
      ...baseFilter,
      accountInstituteId: approvalInstituteId,
    })
  }

  const email = text(req.firebaseUser?.email).toLowerCase()
  if (!profile && email) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, accountEmail: email })
  }

  if (!profile && approval.instituteName) {
    profile = await instituteProfilesModel.findOne({
      ...baseFilter,
      instituteName: text(approval.instituteName),
    })
  }

  if (profile && approvalInstituteId && String(profile.accountInstituteId || '') !== approvalInstituteId) {
    await instituteProfilesModel.updateOne(
      { _id: profile._id },
      { $set: { accountInstituteId: approvalInstituteId } },
    )
    profile = { ...profile, accountInstituteId: approvalInstituteId }
  }

  res.json({
    profile: profile
      ? {
          ...publicInstituteProfile(profile),
          accountEmail: String(profile.accountEmail || ''),
          accountName: String(profile.accountName || ''),
        }
      : null,
  })
})

const areProfileFieldsComplete = (fields) => {
  const requiredFields = ['instituteName', 'instituteType', 'instituteCode', 'establishedYear', 'location', 'departments']
  return requiredFields.every((field) => text(fields[field]))
}

export const saveMyInstituteProfile = asyncHandler(async (req, res) => {
  const approval = await getAuthorizedInstituteApproval(req)
  if (!approval) {
    return res.status(403).json({ error: 'Your institute account is not approved.' })
  }

  const currentYear = new Date().getFullYear()
  const rawYear = text(req.body?.establishedYear)
  const year = Number.parseInt(rawYear, 10)
  if (!/^\d{4}$/.test(rawYear) || year < 1800 || year > currentYear) {
    return res.status(400).json({
      error: `Please enter a valid established year between 1800 and ${currentYear}.`,
    })
  }

  const accountInstituteId =
    normalizeInstituteId(approval.instituteId) || text(approval.instituteId)
  const accountEmail = text(req.firebaseUser?.email).toLowerCase()
  const instituteName = text(approval.instituteName)
  const accountName = text(approval.name)
  const baseFilter = { hiddenFromProfiles: { $ne: true } }

  let profile = null
  if (accountInstituteId) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, accountInstituteId })
    if (!profile) {
      profile = await instituteProfilesModel.findOne({ ...baseFilter, instituteId: accountInstituteId })
    }
  }
  if (!profile && accountEmail) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, accountEmail })
  }
  if (!profile && instituteName) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, instituteName })
  }

  const fields = readFields(req.body, { requireInstituteName: false })
  if (fields.error) return res.status(400).json({ error: fields.error })

  // Only fields present in the request are overwritten; missing ones keep the
  // stored value so partial saves (like a logo-only update) stay safe.
  const submitted = fields.fields
  const pick = (field) =>
    Object.prototype.hasOwnProperty.call(req.body || {}, field)
      ? submitted[field]
      : text(profile?.[field])

  const resolvedInstituteName =
    pick('instituteName') || instituteName || text(profile?.instituteName)
  if (!resolvedInstituteName) {
    return res.status(400).json({ error: 'Institute name is required.' })
  }

  let logoUrl = profile?.logoUrl || ''
  let publicId = profile?.publicId || ''

  if (req.file) {
    const logoError = validateLogoFile(req.file)
    if (logoError) return res.status(400).json({ error: logoError })
    const newPublicId = `institute-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    logoUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  const profileFieldsToSave = {
    instituteName: resolvedInstituteName,
    instituteType: pick('instituteType'),
    instituteCode: pick('instituteCode'),
    establishedYear: String(year),
    affiliatedUniversityBoard: pick('affiliatedUniversityBoard'),
    location: pick('location'),
    departments: pick('departments'),
    coursesOffered: pick('coursesOffered'),
  }
  const profileCompleted = areProfileFieldsComplete(profileFieldsToSave)

  const updates = {
    accountInstituteId,
    accountEmail,
    accountName,
    ...profileFieldsToSave,
    logoUrl,
    publicId,
  }

  if (profileCompleted) {
    updates.profileCompletedAt = new Date()
  } else if (profile?.profileCompletedAt) {
    updates.profileCompletedAt = profile.profileCompletedAt
  }

  if (profile) {
    await instituteProfilesModel.updateOne({ _id: profile._id }, { $set: updates })

    if (req.file && profile.publicId) {
      try {
        await deleteImage(profile.publicId)
      } catch (imageError) {
        logServerError('storage_delete_failed', imageError, req)
      }
    }

    res.json({
      profile: {
        ...publicInstituteProfile({ ...profile, ...updates }),
        accountEmail: String(updates.accountEmail || profile.accountEmail || ''),
        accountName: String(updates.accountName || profile.accountName || ''),
      },
    })
    return
  }

  const document = {
    instituteId: accountInstituteId || (await generateNextInstituteId()),
    ...updates,
    source: 'institute-profile',
    createdAt: new Date(),
  }
  const result = await instituteProfilesModel.insertOne(document)

  res.status(201).json({
    profile: {
      ...publicInstituteProfile({ ...document, _id: result.insertedId }),
      accountEmail: String(document.accountEmail || ''),
      accountName: String(document.accountName || ''),
    },
  })
})

export const createInstituteProfile = asyncHandler(async (req, res) => {
  const { error, fields } = readFields(req.body)
  if (error) return res.status(400).json({ error })

  const preferredInstituteId = normalizeInstituteId(
    fields.accountInstituteId || req.body?.instituteId,
  )
  const instituteId =
    preferredInstituteId && !(await isProfileInstituteIdTaken(preferredInstituteId))
      ? preferredInstituteId
      : await generateNextInstituteId()

  let logoUrl = ''
  let publicId = ''

  if (req.file) {
    const logoError = validateLogoFile(req.file)
    if (logoError) return res.status(400).json({ error: logoError })
    const newPublicId = `institute-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    logoUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  const document = {
    instituteId,
    ...fields,
    logoUrl,
    publicId,
    source: 'institute-profile',
    createdAt: new Date(),
  }
  const result = await instituteProfilesModel.insertOne(document)

  res.status(201).json({
    profile: publicInstituteProfile({ ...document, _id: result.insertedId }),
  })
})

export const updateInstituteProfile = asyncHandler(async (req, res) => {
  const profile = await findProfile(req, res)
  if (!profile) return undefined

  const { error, fields } = readFields(req.body)
  if (error) return res.status(400).json({ error })

  const accountInstituteId = normalizeInstituteId(fields.accountInstituteId)
  const currentInstituteId = normalizeInstituteId(profile.instituteId)
  const preferredInstituteId = normalizeInstituteId(accountInstituteId || currentInstituteId)
  const instituteId =
    preferredInstituteId && !(await isProfileInstituteIdTaken(preferredInstituteId, profile._id))
      ? preferredInstituteId
      : await generateNextInstituteId()

  let logoUrl = profile.logoUrl || ''
  let publicId = profile.publicId || ''

  if (req.file) {
    const logoError = validateLogoFile(req.file)
    if (logoError) return res.status(400).json({ error: logoError })
    const newPublicId = `institute-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    logoUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  const updated = { ...fields, instituteId, logoUrl, publicId }
  await instituteProfilesModel.updateOne(
    { _id: profile._id },
    { $set: updated },
  )

  if (req.file && profile.publicId) {
    try {
      await deleteImage(profile.publicId)
    } catch (imageError) {
      logServerError('storage_delete_failed', imageError, req)
    }
  }

  res.json({
    profile: publicInstituteProfile({ ...profile, ...updated }),
  })
})

export const deleteInstituteProfileLogo = asyncHandler(async (req, res) => {
  const profile = await findProfile(req, res)
  if (!profile) return undefined

  await instituteProfilesModel.updateOne(
    { _id: profile._id },
    { $set: { logoUrl: '', publicId: '' } },
  )

  if (profile.publicId) {
    try {
      await deleteImage(profile.publicId)
    } catch (imageError) {
      logServerError('storage_delete_failed', imageError, req)
    }
  }

  res.json({ profile: publicInstituteProfile({ ...profile, logoUrl: '', publicId: '' }) })
})

export const deleteInstituteProfile = asyncHandler(async (req, res) => {
  const profile = await findProfile(req, res)
  if (!profile) return undefined

  await instituteProfilesModel.deleteOne({ _id: profile._id })

  if (profile.publicId) {
    try {
      await deleteImage(profile.publicId)
    } catch (imageError) {
      logServerError('storage_delete_failed', imageError, req)
    }
  }

  res.json({ ok: true })
})
