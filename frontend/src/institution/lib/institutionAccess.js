import { fetchRegistrationStatus } from './executiveTeam.js'
import { normalizeRole } from './dashboardRoutes.js'

export const INSTITUTE_PORTAL_ROLE = 'Institutions and Educators'

export const APPROVAL_STATES = {
  approved: 'approved',
  pending: 'pending',
  rejected: 'rejected',
  deactivated: 'deactivated',
  notInstitute: 'not-institute',
  error: 'error',
}

export async function checkInstituteAccess() {
  try {
    const scoped = await fetchRegistrationStatus({ role: INSTITUTE_PORTAL_ROLE })
    const approval = scoped?.approval || null

    if (approval && approval.active === false) {
      return { state: APPROVAL_STATES.deactivated, approval }
    }

    const status = String(scoped?.status || '').toLowerCase()
    if (status === 'approved') return { state: APPROVAL_STATES.approved, approval }
    if (status === 'rejected') return { state: APPROVAL_STATES.rejected, approval }
    if (status === 'deactivated') return { state: APPROVAL_STATES.deactivated, approval }

    if (!approval) {
      // The account may exist with a different role (for example a student
      // account signing in from the institute portal).
      const unscoped = await fetchRegistrationStatus({})
      const otherApproval = unscoped?.approval || null
      if (
        otherApproval &&
        normalizeRole(otherApproval.role) !== normalizeRole(INSTITUTE_PORTAL_ROLE)
      ) {
        return { state: APPROVAL_STATES.notInstitute, approval: otherApproval }
      }
    }

    return { state: APPROVAL_STATES.pending, approval }
  } catch (error) {
    return { state: APPROVAL_STATES.error, error }
  }
}
