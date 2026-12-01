export const ROLES = Object.freeze({
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  INSTITUTION: 'Institutions and Educators',
})

export const APPROVAL_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  DEACTIVATED: 'deactivated',
})

export const APPROVAL_ROLES = Object.freeze([ROLES.STUDENT, ROLES.FACULTY, ROLES.INSTITUTION])

export const ROLE_ALIASES = Object.freeze({
  learner: ROLES.STUDENT,
  learners: ROLES.STUDENT,
  student: ROLES.STUDENT,
  collaborator: ROLES.FACULTY,
  collaborators: ROLES.FACULTY,
  faculty: ROLES.FACULTY,
  institution: ROLES.INSTITUTION,
  institutions: ROLES.INSTITUTION,
  institute: ROLES.INSTITUTION,
  educator: ROLES.INSTITUTION,
  educators: ROLES.INSTITUTION,
  'institutions and educators': ROLES.INSTITUTION,
})

export const DASHBOARD_PATHS = Object.freeze({
  [ROLES.STUDENT]: '/dashboard',
  [ROLES.FACULTY]: '/dashboard/faculty',
  [ROLES.INSTITUTION]: '/dashboard/institutions-educators',
})

export const APP_PATHS = Object.freeze({
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  PENDING_APPROVAL: '/pending-approval',
  COURSES: '/courses',
  MY_LEARNINGS: '/my-learnings',
  CERTIFICATES: '/my-certificates',
})

export const STORAGE_KEYS = Object.freeze({
  ADMIN_TOKEN: 'proazure-admin-token',
  ENROLLED_COURSES: 'proazure-enrolled-courses',
  COURSE_PROGRESS: 'proazure-course-progress',
  QUIZ_PROGRESS: 'proazure-quiz-progress',
  QUIZ_RESULTS: 'proazure-quiz-results',
  CERTIFICATES: 'proazure-certificates',
  USER_PROFILE: 'proazure-user-profile',
  USER_ROLE: 'proazure-user-role',
})

export const QUIZ_PASS_PERCENTAGE = 50

export function normalizeRole(value) {
  const role = String(value || '').trim()
  return ROLE_ALIASES[role.toLowerCase()] || role
}

export function isApprovalRole(role) {
  return APPROVAL_ROLES.includes(normalizeRole(role))
}

export function getDashboardPathForRole(role) {
  return DASHBOARD_PATHS[normalizeRole(role)] || APP_PATHS.HOME
}
