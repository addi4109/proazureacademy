import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const instituteProfilesModel = database.collection('instituteProfiles')

export function publicInstituteProfile(profile) {
  const accountInstituteId = String(profile.accountInstituteId || '')
  const instituteId = accountInstituteId || String(profile.instituteId || '')

  return {
    id: profile._id.toString(),
    instituteId,
    accountInstituteId,
    profileCompleted: Boolean(profile.profileCompletedAt),
    instituteName: String(profile.instituteName || ''),
    instituteType: String(profile.instituteType || ''),
    instituteCode: String(profile.instituteCode || ''),
    establishedYear: String(profile.establishedYear || ''),
    affiliatedUniversityBoard: String(profile.affiliatedUniversityBoard || ''),
    location: String(profile.location || ''),
    departments: String(profile.departments || ''),
    coursesOffered: String(profile.coursesOffered || ''),
    logoUrl: imageUrlForKey(profile.publicId) || String(profile.logoUrl || ''),
    createdAt: profile.createdAt || null,
  }
}
