import { institutesModel } from '../models/instituteModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'

const FIRST_ID = 202600000001
const LAST_ID = 202699999999

const escapeRegExp = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function normalizeInstituteId(value) {
  const id = String(value || '').trim()
  return /^\d{12}$/.test(id) ? id : ''
}

export async function isProfileInstituteIdTaken(id, currentId = null) {
  const normalizedId = normalizeInstituteId(id)
  if (!normalizedId) return false

  const filter = { instituteId: normalizedId }
  if (currentId) filter._id = { $ne: currentId }
  return Boolean(await instituteProfilesModel.findOne(filter))
}

export async function generateNextInstituteId() {
  const [profiles, institutes] = await Promise.all([
    instituteProfilesModel.find({}, { projection: { instituteId: 1 } }).toArray(),
    institutesModel.find({}, { projection: { instituteId: 1 } }).toArray(),
  ])

  const usedIds = new Set([
    ...profiles.map((profile) => normalizeInstituteId(profile.instituteId)).filter(Boolean),
    ...institutes.map((institute) => normalizeInstituteId(institute.instituteId)).filter(Boolean),
  ])

  for (let next = FIRST_ID; next <= LAST_ID; next += 1) {
    const candidate = String(next).padStart(12, '0')
    if (!usedIds.has(candidate)) return candidate
  }

  throw new Error('No institute ids available.')
}

export async function ensureInstituteIds() {
  const institutes = await institutesModel.find({}).toArray()

  for (const institute of institutes) {
    if (normalizeInstituteId(institute.instituteId)) continue
    const instituteId = await generateNextInstituteId()
    await institutesModel.updateOne({ _id: institute._id }, { $set: { instituteId } })
  }

  const approvals = await registrationApprovalModel.find({}).toArray()

  for (const approval of approvals) {
    if (normalizeInstituteId(approval.instituteId)) continue

    const institute =
      (await findInstituteByIdentifier(approval.instituteId)) ||
      (String(approval.instituteName || '').trim()
        ? await institutesModel.findOne({
            instituteName: {
              $regex: `^${escapeRegExp(String(approval.instituteName).trim())}$`,
              $options: 'i',
            },
          })
        : null)

    if (!institute) continue

    await registrationApprovalModel.updateOne(
      { _id: approval._id },
      {
        $set: {
          instituteId: String(institute.instituteId || institute._id),
          instituteName: String(institute.instituteName || approval.instituteName || ''),
        },
      },
    )
  }
}

export async function findInstituteByIdentifier(identifier) {
  const value = String(identifier || '').trim()
  if (!value) return null

  const byCode = await institutesModel.findOne({ instituteId: value })
  if (byCode) return byCode

  const { ObjectId } = await import('mongodb')
  if (ObjectId.isValid(value)) {
    return institutesModel.findOne({ _id: new ObjectId(value) })
  }

  return null
}
