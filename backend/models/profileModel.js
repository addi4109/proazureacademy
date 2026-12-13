import { database } from '../database.js'

export const profilesModel = database.collection('user-profiles')

export function publicProfile(profile) {
  const role = String(profile.role || 'Student')
  const normalizedRole =
    role === 'Learner' || role === 'Learners'
      ? 'Student'
      : role === 'Collaborators'
        ? 'Faculty'
        : role

  return {
    name: String(profile.name || ''),
    phone: String(profile.phone || ''),
    location: String(profile.location || ''),
    course: String(profile.course || ''),
    class: String(profile.class || ''),
    department: String(profile.department || ''),
    bio: String(profile.bio || ''),
    options: Array.isArray(profile.options) ? profile.options : [],
    image: String(profile.image || ''),
    email: String(profile.email || ''),
    instituteId: String(profile.instituteId || ''),
    instituteName: String(profile.instituteName || ''),
    role: normalizedRole,
    active: profile.active !== false,
    accountExpiryAt: profile.accountExpiryAt ? new Date(profile.accountExpiryAt).toISOString() : null,
    updatedAt: profile.updatedAt || null,
  }
}
