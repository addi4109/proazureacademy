import { database } from '../database.js'

export const registrationApprovalModel = database.collection('registrationApprovals')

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
  const key = role.toLowerCase()
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') return role
  if (Object.prototype.hasOwnProperty.call(roleAliases, key)) return roleAliases[key]
  return role
}

export function publicRegistration(registration) {
  return {
    id: registration._id.toString(),
    name: registration.name || '',
    email: registration.email || '',
    role: normalizeRole(registration.role),
    instituteId: registration.instituteId || '',
    instituteName: registration.instituteName || '',
    status: String(registration.status || 'pending').trim().toLowerCase(),
    active: registration.active !== false,
    firebaseUid: registration.firebaseUid || '',
    createdAt: registration.createdAt ? new Date(registration.createdAt).toISOString() : '',
    reviewedAt: registration.reviewedAt ? new Date(registration.reviewedAt).toISOString() : null,
    reviewedBy: registration.reviewedBy || '',
  }
}
