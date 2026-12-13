import { updateProfile } from 'firebase/auth'
import { createRegistrationApproval } from './executiveTeam.js'
import { sendInstitutionRegistrationEmail } from '../../lib/emailjs.js'
import { isApprovalRole, saveUserRole } from '../../lib/dashboardRoutes.js'
import { clearPendingRegistration, loadPendingRegistration } from '../../lib/pendingRegistration.js'

const INSTITUTION_ROLE = 'Institutions and Educators'

// Writes the registration to the database and the Firebase profile only after the
// email is verified. Details stay on the device until this runs successfully.
export async function completePendingRegistration(
  user,
  pending = loadPendingRegistration(user),
) {
  if (!user || !pending) return true

  try {
    if (pending.name) {
      await updateProfile(user, { displayName: pending.name })
    }

    if (isApprovalRole(pending.role)) {
      await createRegistrationApproval({
        name: pending.name,
        role: pending.role,
        instituteId: pending.instituteId,
        instituteName: pending.instituteName,
      })
    }

    saveUserRole(pending.email || user.email, pending.role, user.uid)

    if (pending.role === INSTITUTION_ROLE) {
      await sendInstitutionRegistrationEmail({
        name: pending.name,
        email: pending.email || user.email,
        role: pending.role,
        instituteName: pending.instituteName,
      }).catch(() => undefined)
    }

    clearPendingRegistration(user)
    return true
  } catch {
    return false
  }
}

export function pendingRegistrationRole(user) {
  return loadPendingRegistration(user)?.role || ''
}
