import { database } from '../mongo.js'

export const instituteProfilesModel = database.collection('instituteProfiles')

export function publicInstituteProfile(profile) {
  const accountInstituteId = String(profile.accountInstituteId || '')
  const instituteId = accountInstituteId || String(profile.instituteId || '')

  return {
    id: profile._id.toString(),
    instituteId,
    accountInstituteId,
    accountEmail: String(profile.accountEmail || ''),
    accountName: String(profile.accountName || ''),
    profileCompleted: Boolean(profile.profileCompletedAt),
    instituteName: String(profile.instituteName || ''),
    instituteType: String(profile.instituteType || ''),
    registrationNumber: String(profile.registrationNumber || ''),
    establishedYear: String(profile.establishedYear || ''),
    affiliatedUniversityBoard: String(profile.affiliatedUniversityBoard || ''),
    location: String(profile.location || ''),
    departments: String(profile.departments || ''),
    coursesOffered: String(profile.coursesOffered || ''),
    logoUrl: String(profile.logoUrl || ''),
    createdAt: profile.createdAt || null,
  }
}
